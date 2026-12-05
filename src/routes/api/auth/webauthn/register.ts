import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkOrigin, json, limited, readJson } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import { extractSpkiFromAttestationObject } from "@/lib/auth/cbor.server";
import {
  consumeChallengeToken,
  saveWebAuthnCredential,
  verifyClientDataJson,
  verifyRpIdHash,
} from "@/lib/auth/webauthn.server";

const registerSchema = z.object({
  challengeToken: z.string().min(10).max(2000),
  credentialId: z.string().min(8).max(512),
  clientDataJSON: z.string().min(8).max(4096),
  attestationObject: z.string().min(16).max(16384),
  transports: z.array(z.string().max(40)).max(8).optional(),
  deviceName: z.string().trim().min(1).max(80).optional(),
});

export const Route = createFileRoute("/api/auth/webauthn/register")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;
        if (limited(request, 20, "webauthn-register")) {
          return json(429, { error: "Too many biometric registration attempts. Wait a minute." });
        }

        const auth = await verifyBearerUser(request);
        if (!auth) {
          return json(401, { error: "Authentication required to register biometrics." });
        }

        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(503, { error: "Supabase admin configuration missing." });
        }

        const parsed = registerSchema.safeParse(await readJson(request, 64_000));
        if (!parsed.success) {
          return json(400, { error: "Invalid WebAuthn registration payload." });
        }

        try {
          const challengeData = consumeChallengeToken(parsed.data.challengeToken, "register");
          if (challengeData.userId !== auth.user.id) {
            return json(403, { error: "Biometric challenge does not match the signed-in rider." });
          }

          verifyClientDataJson({
            clientDataJSONB64Url: parsed.data.clientDataJSON,
            expectedType: "webauthn.create",
            expectedChallenge: challengeData.challenge,
            expectedOrigin: challengeData.origin,
          });

          const extracted = extractSpkiFromAttestationObject(parsed.data.attestationObject);
          verifyRpIdHash(extracted.authData.rpIdHash, challengeData.rpId);

          if (!extracted.authData.userPresent || !extracted.authData.userVerified) {
            return json(400, {
              error: "Device did not confirm user verification (biometric/PIN). Registration rejected.",
            });
          }

          if (extracted.credentialIdB64Url !== parsed.data.credentialId) {
            return json(400, { error: "WebAuthn credential ID mismatch." });
          }

          const saveRes = await saveWebAuthnCredential(admin, {
            userId: auth.user.id,
            email: auth.user.email ?? "",
            credentialId: extracted.credentialIdB64Url,
            publicKeySpki: extracted.spkiPem,
            algorithm: extracted.algorithm,
            counter: extracted.authData.signCount,
            transports: parsed.data.transports ?? ["internal"],
            deviceName: parsed.data.deviceName || "Platform Biometrics",
          });

          if (saveRes.error) {
            return json(503, { error: saveRes.error });
          }

          return json(200, {
            ok: true,
            credentialId: extracted.credentialIdB64Url,
            algorithm: extracted.algorithm,
          });
        } catch (err) {
          return json(400, {
            error: err instanceof Error ? err.message : "Failed to verify biometric registration.",
          });
        }
      },
    },
  },
});
