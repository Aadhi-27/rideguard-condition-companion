import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkOrigin, json, readJson } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import { deleteWebAuthnCredential, listCredentialsForUser } from "@/lib/auth/webauthn.server";

const deleteSchema = z.object({
  credentialId: z.string().min(8).max(512),
});

export const Route = createFileRoute("/api/auth/webauthn/credentials")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await verifyBearerUser(request);
        if (!auth) {
          return json(401, { error: "Sign in required." });
        }
        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(503, { error: "Supabase admin configuration missing." });
        }
        const { credentials, error } = await listCredentialsForUser(admin, auth.user.id);
        if (error) {
          return json(503, { error });
        }
        return json(200, {
          credentials: credentials.map((c) => ({
            credentialId: c.credential_id,
            deviceName: c.device_name,
            algorithm: c.algorithm,
            createdAt: c.created_at,
            lastUsedAt: c.last_used_at,
          })),
        });
      },
      DELETE: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;

        const auth = await verifyBearerUser(request);
        if (!auth) {
          return json(401, { error: "Sign in required." });
        }
        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(503, { error: "Supabase admin configuration missing." });
        }
        const parsed = deleteSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          return json(400, { error: "Invalid credential removal request." });
        }
        const res = await deleteWebAuthnCredential(admin, auth.user.id, parsed.data.credentialId);
        if (res.error) {
          return json(503, { error: res.error });
        }
        return json(200, { ok: true });
      },
    },
  },
});
