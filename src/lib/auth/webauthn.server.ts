import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { readServerEnv } from "@/lib/supabase/serverAuth.server";

export interface WebAuthnCredentialRecord {
  id: string;
  user_id: string;
  email: string;
  credential_id: string;
  public_key_spki: string;
  algorithm: number;
  counter: number;
  transports: string[];
  device_name: string;
  created_at: string;
  last_used_at: string | null;
}

interface ChallengePayload {
  challenge: string;
  action: "register" | "authenticate";
  userId: string | null;
  email: string | null;
  rpId: string;
  origin: string;
  exp: number;
}

const EPHEMERAL_SECRET = crypto.randomBytes(32);
const USED_CHALLENGES = new Map<string, number>();

function getChallengeHmacKey(): Buffer {
  const configured =
    readServerEnv("WEBAUTHN_CHALLENGE_SECRET") ||
    readServerEnv("SUPABASE_SERVICE_ROLE_KEY") ||
    readServerEnv("SUPABASE_SECRET_KEY");
  if (configured) {
    return crypto.createHash("sha256").update(configured).digest();
  }
  return EPHEMERAL_SECRET;
}

function pruneUsedChallenges(now: number) {
  if (USED_CHALLENGES.size < 500) return;
  for (const [k, exp] of USED_CHALLENGES.entries()) {
    if (exp <= now) USED_CHALLENGES.delete(k);
  }
}

export function resolveRequestOriginAndRpId(request: Request): {
  origin: string;
  rpId: string;
} {
  const reqUrl = new URL(request.url);
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (originUrl.protocol === "http:" || originUrl.protocol === "https:") {
        return {
          origin: originUrl.origin,
          rpId: originUrl.hostname,
        };
      }
    } catch {
      // fall back to host / request URL
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host") || reqUrl.host;
  const proto =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : reqUrl.protocol.replace(":", "");
  const parsed = new URL(`${proto}://${host}`);
  return {
    origin: parsed.origin,
    rpId: parsed.hostname,
  };
}

export function issueChallengeToken(params: {
  action: "register" | "authenticate";
  userId: string | null;
  email: string | null;
  rpId: string;
  origin: string;
}): { challenge: string; challengeToken: string } {
  const challenge = crypto.randomBytes(32).toString("base64url");
  const payload: ChallengePayload = {
    challenge,
    action: params.action,
    userId: params.userId,
    email: params.email,
    rpId: params.rpId,
    origin: params.origin,
    exp: Date.now() + 5 * 60_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getChallengeHmacKey())
    .update(encoded)
    .digest("base64url");

  return {
    challenge,
    challengeToken: `${encoded}.${sig}`,
  };
}

export function consumeChallengeToken(
  token: string,
  expectedAction: "register" | "authenticate",
): ChallengePayload {
  const parts = String(token || "").split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("Invalid WebAuthn challenge token");
  }
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getChallengeHmacKey())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("WebAuthn challenge signature mismatch");
  }

  let payload: ChallengePayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as ChallengePayload;
  } catch {
    throw new Error("Malformed WebAuthn challenge payload");
  }

  const now = Date.now();
  if (!payload.challenge || payload.action !== expectedAction || payload.exp < now) {
    throw new Error("WebAuthn challenge expired or invalid");
  }

  if (USED_CHALLENGES.has(payload.challenge)) {
    throw new Error("WebAuthn challenge already used");
  }
  USED_CHALLENGES.set(payload.challenge, payload.exp);
  pruneUsedChallenges(now);

  return payload;
}

export function verifyClientDataJson(params: {
  clientDataJSONB64Url: string;
  expectedType: "webauthn.create" | "webauthn.get";
  expectedChallenge: string;
  expectedOrigin: string;
}): Buffer {
  const rawBytes = Buffer.from(params.clientDataJSONB64Url, "base64url");
  let parsed: { type?: unknown; challenge?: unknown; origin?: unknown };
  try {
    parsed = JSON.parse(rawBytes.toString("utf8")) as {
      type?: unknown;
      challenge?: unknown;
      origin?: unknown;
    };
  } catch {
    throw new Error("Invalid clientDataJSON");
  }

  if (parsed.type !== params.expectedType) {
    throw new Error(`Unexpected WebAuthn ceremony type: ${String(parsed.type)}`);
  }

  const chA = Buffer.from(String(parsed.challenge || ""), "utf8");
  const chB = Buffer.from(params.expectedChallenge, "utf8");
  if (chA.length !== chB.length || !crypto.timingSafeEqual(chA, chB)) {
    throw new Error("WebAuthn challenge mismatch");
  }

  if (parsed.origin !== params.expectedOrigin) {
    throw new Error(`WebAuthn origin mismatch (${String(parsed.origin)})`);
  }

  return rawBytes;
}

export function verifyRpIdHash(rpIdHash: Buffer, expectedRpId: string): void {
  const expectedHash = crypto.createHash("sha256").update(expectedRpId).digest();
  if (rpIdHash.length !== expectedHash.length || !crypto.timingSafeEqual(rpIdHash, expectedHash)) {
    throw new Error("WebAuthn RP ID hash mismatch");
  }
}

interface DynamicWebAuthnDb {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        order?: (col: string, opts: { ascending: boolean }) => Promise<{
          data: WebAuthnCredentialRecord[] | null;
          error: { message?: string } | null;
        }>;
        maybeSingle?: () => Promise<{
          data: WebAuthnCredentialRecord | null;
          error: { message?: string } | null;
        }>;
      } & PromiseLike<{
        data: WebAuthnCredentialRecord[] | null;
        error: { message?: string } | null;
      }>;
      ilike: (col: string, val: string) => Promise<{
        data: WebAuthnCredentialRecord[] | null;
        error: { message?: string } | null;
      }>;
    };
    insert: (payload: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>;
    update: (payload: Record<string, unknown>) => {
      eq: (col: string, val: string) => Promise<{ error: { message?: string } | null }>;
    };
    delete: () => {
      eq: (col: string, val: string) => {
        eq: (col2: string, val2: string) => Promise<{ error: { message?: string } | null }>;
      };
    };
  };
}

export function isMissingWebAuthnTableError(message: string | undefined): boolean {
  if (!message) return false;
  return /relation .*webauthn_credentials.* does not exist|could not find the table 'public\.webauthn_credentials'|PGRST205|42P01/i.test(
    message,
  );
}

export async function listCredentialsForUser(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<{ credentials: WebAuthnCredentialRecord[]; error: string | null }> {
  const db = admin as unknown as DynamicWebAuthnDb;
  const query = db.from("webauthn_credentials").select("*").eq("user_id", userId);
  const { data, error } = query.order
    ? await query.order("created_at", { ascending: false })
    : await query;

  if (error) {
    return {
      credentials: [],
      error: isMissingWebAuthnTableError(error.message)
        ? "WebAuthn biometric table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : error.message || "Failed to query biometric credentials.",
    };
  }
  return { credentials: data ?? [], error: null };
}

export async function listCredentialsForEmail(
  admin: SupabaseClient<Database>,
  email: string,
): Promise<{ credentials: WebAuthnCredentialRecord[]; error: string | null }> {
  const db = admin as unknown as DynamicWebAuthnDb;
  const { data, error } = await db
    .from("webauthn_credentials")
    .select("*")
    .ilike("email", email.trim().toLowerCase());

  if (error) {
    return {
      credentials: [],
      error: isMissingWebAuthnTableError(error.message)
        ? "WebAuthn biometric table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : error.message || "Failed to look up biometric credentials.",
    };
  }
  return { credentials: data ?? [], error: null };
}

export async function findCredentialById(
  admin: SupabaseClient<Database>,
  credentialId: string,
): Promise<{ credential: WebAuthnCredentialRecord | null; error: string | null }> {
  const db = admin as unknown as DynamicWebAuthnDb;
  const query = db.from("webauthn_credentials").select("*").eq("credential_id", credentialId);
  const res = query.maybeSingle ? await query.maybeSingle() : await query;
  if (res.error) {
    return { credential: null, error: res.error.message || "Credential lookup failed" };
  }
  const row = Array.isArray(res.data) ? (res.data[0] ?? null) : (res.data ?? null);
  return { credential: row, error: null };
}

export async function saveWebAuthnCredential(
  admin: SupabaseClient<Database>,
  record: {
    userId: string;
    email: string;
    credentialId: string;
    publicKeySpki: string;
    algorithm: number;
    counter: number;
    transports: string[];
    deviceName: string;
  },
): Promise<{ error: string | null }> {
  const db = admin as unknown as DynamicWebAuthnDb;
  const { error } = await db.from("webauthn_credentials").insert({
    user_id: record.userId,
    email: record.email.toLowerCase(),
    credential_id: record.credentialId,
    public_key_spki: record.publicKeySpki,
    algorithm: record.algorithm,
    counter: record.counter,
    transports: record.transports,
    device_name: record.deviceName.slice(0, 80),
  });

  if (error) {
    return {
      error: isMissingWebAuthnTableError(error.message)
        ? "WebAuthn biometric table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : error.message || "Failed to store biometric credential.",
    };
  }

  await db
    .from("profiles")
    .update({
      biometric_enabled: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", record.userId);

  return { error: null };
}

export async function updateCredentialCounter(
  admin: SupabaseClient<Database>,
  credentialId: string,
  nextCounter: number,
): Promise<void> {
  const db = admin as unknown as DynamicWebAuthnDb;
  await db
    .from("webauthn_credentials")
    .update({
      counter: nextCounter,
      last_used_at: new Date().toISOString(),
    })
    .eq("credential_id", credentialId);
}

export async function deleteWebAuthnCredential(
  admin: SupabaseClient<Database>,
  userId: string,
  credentialId: string,
): Promise<{ error: string | null }> {
  const db = admin as unknown as DynamicWebAuthnDb;
  const { error } = await db
    .from("webauthn_credentials")
    .delete()
    .eq("user_id", userId)
    .eq("credential_id", credentialId);

  if (error) {
    return { error: error.message || "Failed to remove biometric credential." };
  }

  const remaining = await listCredentialsForUser(admin, userId);
  if (!remaining.error && remaining.credentials.length === 0) {
    await db
      .from("profiles")
      .update({
        biometric_enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
  }

  return { error: null };
}
