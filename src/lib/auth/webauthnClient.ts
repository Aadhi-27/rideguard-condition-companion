export interface WebAuthnSupportInfo {
  supported: boolean;
  platformAvailable: boolean;
  inIframe: boolean;
  secureContext: boolean;
  reason: string | null;
}

export interface StoredBiometricCredential {
  credentialId: string;
  deviceName: string;
  algorithm: number;
  createdAt: string;
  lastUsedAt: string | null;
}

function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToUint8Array(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function isInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function checkWebAuthnSupport(): Promise<WebAuthnSupportInfo> {
  if (typeof window === "undefined") {
    return {
      supported: false,
      platformAvailable: false,
      inIframe: false,
      secureContext: false,
      reason: "Browser environment required.",
    };
  }

  const inIframe = isInIframe();
  const secureContext = Boolean(window.isSecureContext);
  const hasApi =
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function";

  if (!hasApi) {
    return {
      supported: false,
      platformAvailable: false,
      inIframe,
      secureContext,
      reason: secureContext
        ? "WebAuthn platform authentication is not supported in this browser."
        : "WebAuthn requires HTTPS or localhost secure context.",
    };
  }

  let platformAvailable = false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === "function") {
      platformAvailable =
        await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    platformAvailable = false;
  }

  return {
    supported: true,
    platformAvailable,
    inIframe,
    secureContext,
    reason: platformAvailable
      ? null
      : "No built-in fingerprint reader, Windows Hello, or Touch ID authenticator was reported on this device.",
  };
}

function mapWebAuthnDomError(err: unknown, inIframe: boolean): string {
  if (err instanceof Error) {
    if (err.name === "NotAllowedError") {
      return inIframe
        ? "Biometric prompt was cancelled or blocked inside this embedded preview iframe. Open RideGuard in a full browser tab or complete device verification."
        : "Fingerprint / biometric prompt was cancelled or timed out.";
    }
    if (err.name === "SecurityError") {
      return "Security policy blocked WebAuthn on this origin. Use HTTPS or localhost in a top-level tab.";
    }
    if (err.name === "InvalidStateError") {
      return "This device biometric credential is already registered for your account.";
    }
    if (err.name === "NotSupportedError") {
      return "This browser or device does not support platform biometric verification.";
    }
    return err.message;
  }
  return "Biometric verification failed.";
}

export async function registerDeviceBiometric(
  accessToken: string,
  deviceName = "Device Fingerprint / Hello",
): Promise<{ ok: boolean; credentialId?: string; error?: string }> {
  const optRes = await fetch("/api/auth/webauthn/options", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ action: "register" }),
  });

  const optJson = (await optRes.json().catch(() => null)) as {
    challengeToken?: string;
    publicKey?: {
      challenge: string;
      rp: PublicKeyCredentialRpEntity;
      user: { id: string; name: string; displayName: string };
      pubKeyCredParams: PublicKeyCredentialParameters[];
      timeout: number;
      attestation: AttestationConveyancePreference;
      authenticatorSelection: AuthenticatorSelectionCriteria;
      excludeCredentials?: Array<{ id: string; type: "public-key"; transports?: AuthenticatorTransport[] }>;
    };
    error?: string;
  } | null;

  if (!optRes.ok || !optJson?.challengeToken || !optJson.publicKey) {
    return {
      ok: false,
      error: optJson?.error || `Failed to prepare biometric registration (HTTP ${optRes.status}).`,
    };
  }

  const publicKeyOptions: PublicKeyCredentialCreationOptions = {
    challenge: base64UrlToUint8Array(optJson.publicKey.challenge),
    rp: optJson.publicKey.rp,
    user: {
      id: base64UrlToUint8Array(optJson.publicKey.user.id),
      name: optJson.publicKey.user.name,
      displayName: optJson.publicKey.user.displayName,
    },
    pubKeyCredParams: optJson.publicKey.pubKeyCredParams,
    timeout: optJson.publicKey.timeout,
    attestation: optJson.publicKey.attestation,
    authenticatorSelection: optJson.publicKey.authenticatorSelection,
    ...(optJson.publicKey.excludeCredentials
      ? {
          excludeCredentials: optJson.publicKey.excludeCredentials.map((c) => ({
            id: base64UrlToUint8Array(c.id),
            type: "public-key" as const,
            ...(c.transports ? { transports: c.transports } : {}),
          })),
        }
      : {}),
  };

  let created: Credential | null = null;
  try {
    created = await navigator.credentials.create({ publicKey: publicKeyOptions });
  } catch (err) {
    return { ok: false, error: mapWebAuthnDomError(err, isInIframe()) };
  }

  if (!(created instanceof PublicKeyCredential)) {
    return { ok: false, error: "Device did not return a valid biometric credential." };
  }

  const attResp = created.response as AuthenticatorAttestationResponse;
  const transports =
    typeof attResp.getTransports === "function" ? attResp.getTransports() : ["internal"];

  const regRes = await fetch("/api/auth/webauthn/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      challengeToken: optJson.challengeToken,
      credentialId: created.id || bufferToBase64Url(created.rawId),
      clientDataJSON: bufferToBase64Url(attResp.clientDataJSON),
      attestationObject: bufferToBase64Url(attResp.attestationObject),
      transports,
      deviceName,
    }),
  });

  const regJson = (await regRes.json().catch(() => null)) as {
    ok?: boolean;
    credentialId?: string;
    error?: string;
  } | null;

  if (!regRes.ok || !regJson?.ok) {
    return {
      ok: false,
      error: regJson?.error || `Failed to save biometric credential (HTTP ${regRes.status}).`,
    };
  }

  return {
    ok: true,
    ...(regJson.credentialId ? { credentialId: regJson.credentialId } : {}),
  };
}

export async function authenticateWithBiometric(params: {
  email?: string;
  accessToken?: string | null;
}): Promise<{
  ok: boolean;
  mode?: "sign-in" | "step-up";
  tokenHash?: string;
  verifiedAt?: string;
  error?: string;
}> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.accessToken) {
    headers["Authorization"] = `Bearer ${params.accessToken}`;
  }

  const optRes = await fetch("/api/auth/webauthn/options", {
    method: "POST",
    headers,
    body: JSON.stringify({
      action: "authenticate",
      ...(params.email?.trim() ? { email: params.email.trim() } : {}),
    }),
  });

  const optJson = (await optRes.json().catch(() => null)) as {
    challengeToken?: string;
    publicKey?: {
      challenge: string;
      timeout: number;
      rpId: string;
      userVerification: UserVerificationRequirement;
      allowCredentials: Array<{ id: string; type: "public-key"; transports?: AuthenticatorTransport[] }>;
    };
    error?: string;
  } | null;

  if (!optRes.ok || !optJson?.challengeToken || !optJson.publicKey) {
    return {
      ok: false,
      error: optJson?.error || `Unable to start biometric sign-in (HTTP ${optRes.status}).`,
    };
  }

  const requestOptions: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToUint8Array(optJson.publicKey.challenge),
    timeout: optJson.publicKey.timeout,
    rpId: optJson.publicKey.rpId,
    userVerification: optJson.publicKey.userVerification,
    allowCredentials: optJson.publicKey.allowCredentials.map((c) => ({
      id: base64UrlToUint8Array(c.id),
      type: "public-key" as const,
      ...(c.transports ? { transports: c.transports } : {}),
    })),
  };

  let assertion: Credential | null = null;
  try {
    assertion = await navigator.credentials.get({ publicKey: requestOptions });
  } catch (err) {
    return { ok: false, error: mapWebAuthnDomError(err, isInIframe()) };
  }

  if (!(assertion instanceof PublicKeyCredential)) {
    return { ok: false, error: "Device did not return a valid biometric assertion." };
  }

  const authResp = assertion.response as AuthenticatorAssertionResponse;
  const verifyRes = await fetch("/api/auth/webauthn/verify", {
    method: "POST",
    headers,
    body: JSON.stringify({
      challengeToken: optJson.challengeToken,
      credentialId: assertion.id || bufferToBase64Url(assertion.rawId),
      clientDataJSON: bufferToBase64Url(authResp.clientDataJSON),
      authenticatorData: bufferToBase64Url(authResp.authenticatorData),
      signature: bufferToBase64Url(authResp.signature),
    }),
  });

  const verifyJson = (await verifyRes.json().catch(() => null)) as {
    verified?: boolean;
    mode?: "sign-in" | "step-up";
    tokenHash?: string;
    verifiedAt?: string;
    error?: string;
  } | null;

  if (!verifyRes.ok || !verifyJson?.verified) {
    return {
      ok: false,
      error: verifyJson?.error || `Fingerprint verification failed (HTTP ${verifyRes.status}).`,
    };
  }

  return {
    ok: true,
    ...(verifyJson.mode ? { mode: verifyJson.mode } : {}),
    ...(verifyJson.tokenHash ? { tokenHash: verifyJson.tokenHash } : {}),
    ...(verifyJson.verifiedAt ? { verifiedAt: verifyJson.verifiedAt } : {}),
  };
}

export async function listDeviceBiometrics(
  accessToken: string,
): Promise<{ credentials: StoredBiometricCredential[]; error?: string }> {
  try {
    const res = await fetch("/api/auth/webauthn/credentials", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const body = (await res.json().catch(() => null)) as {
      credentials?: StoredBiometricCredential[];
      error?: string;
    } | null;
    if (!res.ok) {
      return { credentials: [], error: body?.error || `HTTP ${res.status}` };
    }
    return { credentials: body?.credentials ?? [] };
  } catch (err) {
    return {
      credentials: [],
      error: err instanceof Error ? err.message : "Unable to load biometric credentials.",
    };
  }
}

export async function removeDeviceBiometric(
  accessToken: string,
  credentialId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/auth/webauthn/credentials", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ credentialId }),
    });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok || !body?.ok) {
      return { ok: false, error: body?.error || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unable to remove biometric credential.",
    };
  }
}
