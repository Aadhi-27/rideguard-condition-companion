import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkOrigin, json, limited, readJson } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import { parseAuthenticatorData, verifyWebAuthnSignature } from "@/lib/auth/cbor.server";
import {
  consumeChallengeToken,
  findCredentialById,
  updateCredentialCounter,
  verifyClientDataJson,
  verifyRpIdHash,
} from "@/lib/auth/webauthn.server";

const verifySchema = z.object({
  challengeToken: z.string().min(10).max(2000),
  credentialId: z.string().min(8).max(512),
  clientDataJSON: z.string().min(8).max(4096),
  authenticatorData: z.string().min(16).max(4096),
  signature: z.string().min(16).max(4096),
});

export const Route = createFileRoute("/api/auth/webauthn/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;
        if (limited(request, 25, "webauthn-verify")) {
          return json(429, { error: "Too many biometric verification attempts. Wait a minute." });
        }

        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(503, { error: "Supabase admin configuration missing." });
        }

        const parsed = verifySchema.safeParse(await readJson(request, 64_000));
        if (!parsed.success) {
          return json(400, { error: "Invalid WebAuthn assertion payload." });
        }

        try {
          const challengeData = consumeChallengeToken(parsed.data.challengeToken, "authenticate");
          const clientDataBytes = verifyClientDataJson({
            clientDataJSONB64Url: parsed.data.clientDataJSON,
            expectedType: "webauthn.get",
            expectedChallenge: challengeData.challenge,
            expectedOrigin: challengeData.origin,
          });

          const authDataBytes = Buffer.from(parsed.data.authenticatorData, "base64url");
          const parsedAuthData = parseAuthenticatorData(authDataBytes);
          verifyRpIdHash(parsedAuthData.rpIdHash, challengeData.rpId);

          if (!parsedAuthData.userPresent || !parsedAuthData.userVerified) {
            return json(401, {
              error: "Device biometric verification flag was not confirmed. Authentication failed.",
            });
          }

          const { credential, error: credErr } = await findCredentialById(
            admin,
            parsed.data.credentialId,
          );
          if (credErr) {
            return json(503, { error: credErr });
          }
          if (!credential) {
            return json(401, { error: "Biometric credential is not registered." });
          }

          if (challengeData.userId && credential.user_id !== challengeData.userId) {
            return json(403, { error: "Biometric credential does not belong to this rider." });
          }
          if (
            challengeData.email &&
            credential.email.toLowerCase() !== challengeData.email.toLowerCase()
          ) {
            return json(403, { error: "Biometric credential does not match this account email." });
          }

          if (
            credential.counter > 0 &&
            parsedAuthData.signCount > 0 &&
            parsedAuthData.signCount <= credential.counter
          ) {
            return json(401, {
              error: "Biometric signature counter did not advance. Credential rejected.",
            });
          }

          const sigBytes = Buffer.from(parsed.data.signature, "base64url");
          const validSig = verifyWebAuthnSignature({
            spkiPem: credential.public_key_spki,
            algorithm: credential.algorithm,
            authenticatorData: authDataBytes,
            clientDataJSON: clientDataBytes,
            signature: sigBytes,
          });

          if (!validSig) {
            return json(401, { error: "Cryptographic WebAuthn signature verification failed." });
          }

          await updateCredentialCounter(admin, credential.credential_id, parsedAuthData.signCount);

          // If user is already signed in (step-up check), return verification confirmation.
          const currentBearer = await verifyBearerUser(request);
          if (currentBearer && currentBearer.user.id === credential.user_id) {
            return json(200, {
              verified: true,
              mode: "step-up",
              credentialId: credential.credential_id,
              verifiedAt: new Date().toISOString(),
            });
          }

          // For passwordless biometric sign-in, mint a real Supabase magic-link OTP hash
          // so the client completes supabase.auth.verifyOtp() and gets a genuine JWT session.
          const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
            type: "magiclink",
            email: credential.email,
          });

          const hashedToken = linkData?.properties?.hashed_token;
          if (linkErr || !hashedToken) {
            return json(500, {
              error: linkErr?.message || "Verified fingerprint, but failed to issue Supabase session.",
            });
          }

          return json(200, {
            verified: true,
            mode: "sign-in",
            email: credential.email,
            tokenHash: hashedToken,
            verifiedAt: new Date().toISOString(),
          });
        } catch (err) {
          return json(401, {
            error: err instanceof Error ? err.message : "Biometric verification failed.",
          });
        }
      },
    },
  },
});
