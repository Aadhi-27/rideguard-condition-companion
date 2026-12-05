import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import { isMissingProfileTableError } from "@/lib/supabase/profiles";

interface NearbyProfileRow {
  id: string;
  full_name?: string | null;
  vehicle_model?: string | null;
  nearby_sharing_enabled?: boolean | null;
}

interface DynamicNearbyDb {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: boolean) => {
        limit: (n: number) => Promise<{
          data: NearbyProfileRow[] | null;
          error: { message?: string } | null;
        }>;
      };
    };
  };
}

export const Route = createFileRoute("/api/auth/nearby")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await verifyBearerUser(request);
        if (!auth) {
          return json(401, { error: "Sign in to view opted-in nearby RideGuard riders." });
        }

        const admin = getSafeSupabaseAdmin();
        if (!admin) {
          return json(200, {
            riders: [],
            note: "Community rider directory requires server database configuration.",
          });
        }

        const db = admin as unknown as DynamicNearbyDb;
        const { data, error } = await db
          .from("profiles")
          .select("id,full_name,vehicle_model,nearby_sharing_enabled")
          .eq("nearby_sharing_enabled", true)
          .limit(20);

        if (error) {
          return json(503, {
            error: isMissingProfileTableError(error.message)
              ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql."
              : error.message || "Could not load nearby riders.",
          });
        }

        const riders = (data ?? []).map((row) => ({
          id: row.id,
          displayName: row.full_name?.trim() || "RideGuard Rider",
          vehicleModel: row.vehicle_model?.trim() || "125cc Scooter",
          self: row.id === auth.user.id,
        }));

        return json(200, { riders });
      },
    },
  },
});
