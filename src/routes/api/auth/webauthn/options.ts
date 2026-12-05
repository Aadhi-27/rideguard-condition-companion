import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkOrigin, json, limited, readJson } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import {
  issueChallengeToken,
  listCredentialsForEmail,
  listCredentialsForUser,
  resolveRequestOriginAndRpId,
} from "@/lib/auth/webauthn.server";

const optionsBodySchema = z.object({
  action: z.enum(["register", "authenticate"]),
  email: z.string().trim().email().max(180).optional(),
});

export const Route = createFileRoute("/api/auth/webauthn/options")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;
        if (limited(request, 25, "webauthn-options")) {
          return json(429, { error: "Too many biometric requests. Please wait a minute." });
        }

        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(503, {
            error:
              "Supabase server credentials (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not configured for WebAuthn persistence.",
          });
        }

        const parsed = optionsBodySchema.safeParse(await readJson(request));
        if (!parsed.success) {
          return json(400, { error: "Invalid WebAuthn options request." });
        }

        const { origin, rpId } = resolveRequestOriginAndRpId(request);
        const { action, email } = parsed.data;

        if (action === "register") {
          const auth = await verifyBearerUser(request);
          if (!auth) {
            return json(401, { error: "Sign in before registering device fingerprint authentication." });
          }

          const existing = await listCredentialsForUser(admin, auth.user.id);
          if (existing.error) {
            return json(503, { error: existing.error });
          }

          const { challenge, challengeToken } = issueChallengeToken({
            action: "register",
            userId: auth.user.id,
            email: auth.user.email ?? null,
            rpId,
            origin,
          });

          const displayName =
            typeof auth.user.user_metadata?.["full_name"] === "string" &&
            auth.user.user_metadata["full_name"].trim()
              ? auth.user.user_metadata["full_name"].trim()
              : auth.user.email || "RideGuard Rider";

          return json(200, {
            challengeToken,
            publicKey: {
              challenge,
              rp: {
                name: "RideGuard Condition Companion",
                id: rpId,
              },
              user: {
                id: Buffer.from(auth.user.id, "utf8").toString("base64url"),
                name: auth.user.email || auth.user.id,
                displayName,
              },
              pubKeyCredParams: [
                { type: "public-key", alg: -7 },
                { type: "public-key", alg: -257 },
              ],
              timeout: 60_000,
              attestation: "none",
              authenticatorSelection: {
                authenticatorAttachment: "platform",
                residentKey: "preferred",
                userVerification: "required",
              },
              excludeCredentials: existing.credentials.map((c) => ({
                id: c.credential_id,
                type: "public-key",
                transports: c.transports.length ? c.transports : ["internal"],
              })),
            },
          });
        }

        // action === "authenticate"
        const bearerAuth = await verifyBearerUser(request);
        let credentialsResult: {
          credentials: Array<{ credential_id: string; transports: string[] }>;
          error: string | null;
        };
        let targetUserId: string | null = null;
        let targetEmail: string | null = null;

        if (bearerAuth) {
          targetUserId = bearerAuth.user.id;
          targetEmail = bearerAuth.user.email ?? null;
          credentialsResult = await listCredentialsForUser(admin, bearerAuth.user.id);
        } else if (email) {
          targetEmail = email.toLowerCase();
          credentialsResult = await listCredentialsForEmail(admin, targetEmail);
        } else {
          return json(400, {
            error: "Enter your account email first to unlock with your registered device fingerprint.",
          });
        }

        if (credentialsResult.error) {
          return json(503, { error: credentialsResult.error });
        }

        if (credentialsResult.credentials.length === 0) {
          return json(404, {
            error:
              "No registered device fingerprint found for this account. Sign in with password first and enable Fingerprint Auth on your profile.",
          });
        }

        const { challenge, challengeToken } = issueChallengeToken({
          action: "authenticate",
          userId: targetUserId,
          email: targetEmail,
          rpId,
          origin,
        });

        return json(200, {
          challengeToken,
          publicKey: {
            challenge,
            timeout: 60_000,
            rpId,
            userVerification: "required",
            allowCredentials: credentialsResult.credentials.map((c) => ({
              id: c.credential_id,
              type: "public-key",
              transports: c.transports.length ? c.transports : ["internal"],
            })),
          },
        });
      },
    },
  },
});
