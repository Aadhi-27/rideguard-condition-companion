import type { User } from "@supabase/supabase-js";
import type { SafeSupabaseClient } from "./safeClient";

export interface RiderProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  vehicle_model: string;
  vehicle_number: string;
  emergency_contact: string;
  biometric_enabled: boolean;
  face_enrolled: boolean;
  face_verified_at: string | null;
  nearby_sharing_enabled: boolean;
  updated_at: string | null;
}

export interface ProfileUpdateInput {
  full_name?: string;
  phone?: string;
  vehicle_model?: string;
  vehicle_number?: string;
  emergency_contact?: string;
  biometric_enabled?: boolean;
  nearby_sharing_enabled?: boolean;
}

export interface ProfileResult {
  profile: RiderProfile | null;
  error: string | null;
  schemaMissing: boolean;
}

export function isMissingProfileTableError(message: string | undefined): boolean {
  if (!message) return false;
  return /relation .*profiles.* does not exist|could not find the table 'public\.profiles'|PGRST205|42P01/i.test(
    message,
  );
}

export function isProfileEmpty(profile: RiderProfile | null): boolean {
  if (!profile) return true;
  return (
    !profile.full_name.trim() &&
    !profile.phone.trim() &&
    !profile.vehicle_model.trim() &&
    !profile.vehicle_number.trim() &&
    !profile.emergency_contact.trim() &&
    !profile.nearby_sharing_enabled
  );
}

export function buildDefaultProfile(user: User): RiderProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: user.id,
    email: user.email ?? "",
    full_name: typeof meta["full_name"] === "string" ? meta["full_name"].trim() : "",
    phone: typeof meta["phone"] === "string" ? meta["phone"].trim() : "",
    vehicle_model: typeof meta["vehicle_model"] === "string" ? meta["vehicle_model"].trim() : "",
    vehicle_number:
      typeof meta["vehicle_number"] === "string"
        ? meta["vehicle_number"].trim().toUpperCase()
        : "",
    emergency_contact:
      typeof meta["emergency_contact"] === "string" ? meta["emergency_contact"].trim() : "",
    biometric_enabled: false,
    face_enrolled: false,
    face_verified_at: null,
    nearby_sharing_enabled: false,
    updated_at: null,
  };
}

interface RawProfileRow {
  id: string;
  email?: string | null;
  full_name?: string | null;
  phone?: string | null;
  vehicle_model?: string | null;
  vehicle_number?: string | null;
  emergency_contact?: string | null;
  biometric_enabled?: boolean | null;
  face_reference_image?: string | null;
  face_verified_at?: string | null;
  nearby_sharing_enabled?: boolean | null;
  updated_at?: string | null;
}

function mapProfileRow(row: RawProfileRow, user: User): RiderProfile {
  return {
    id: row.id,
    email: row.email ?? user.email ?? "",
    full_name: row.full_name ?? "",
    phone: row.phone ?? "",
    vehicle_model: row.vehicle_model ?? "",
    vehicle_number: row.vehicle_number ?? "",
    emergency_contact: row.emergency_contact ?? "",
    biometric_enabled: Boolean(row.biometric_enabled),
    face_enrolled: Boolean(row.face_reference_image),
    face_verified_at: row.face_verified_at ?? null,
    nearby_sharing_enabled: Boolean(row.nearby_sharing_enabled),
    updated_at: row.updated_at ?? null,
  };
}

function sanitizeProfilePatch(patch: ProfileUpdateInput): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  if (patch.full_name !== undefined) {
    clean["full_name"] = patch.full_name.trim();
  }
  if (patch.phone !== undefined) {
    clean["phone"] = patch.phone.trim();
  }
  if (patch.vehicle_model !== undefined) {
    clean["vehicle_model"] = patch.vehicle_model.trim();
  }
  if (patch.vehicle_number !== undefined) {
    clean["vehicle_number"] = patch.vehicle_number.trim().toUpperCase();
  }
  if (patch.emergency_contact !== undefined) {
    clean["emergency_contact"] = patch.emergency_contact.trim();
  }
  if (patch.biometric_enabled !== undefined) {
    clean["biometric_enabled"] = Boolean(patch.biometric_enabled);
  }
  if (patch.nearby_sharing_enabled !== undefined) {
    clean["nearby_sharing_enabled"] = Boolean(patch.nearby_sharing_enabled);
  }
  return clean;
}

// Dynamic table queries keep compatibility even before Supabase types.ts is regenerated.
interface DynamicProfilesQuery {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        maybeSingle: () => Promise<{ data: RawProfileRow | null; error: { message?: string } | null }>;
      };
    };
    update?: (payload: Record<string, unknown>) => {
      eq: (col: string, val: string) => {
        select: (cols: string) => {
          maybeSingle: () => Promise<{ data: RawProfileRow | null; error: { message?: string } | null }>;
        };
      };
    };
    upsert: (
      payload: Record<string, unknown>,
      opts?: { onConflict?: string },
    ) => {
      select: (cols: string) => {
        single: () => Promise<{ data: RawProfileRow | null; error: { message?: string } | null }>;
      };
    };
  };
}

const PROFILE_COLUMNS =
  "id,email,full_name,phone,vehicle_model,vehicle_number,emergency_contact,biometric_enabled,face_reference_image,face_verified_at,nearby_sharing_enabled,updated_at";

export async function fetchRiderProfile(
  client: SafeSupabaseClient,
  user: User,
): Promise<ProfileResult> {
  if (!user?.id) {
    return {
      profile: null,
      error: "Authenticated user ID is required to load profile.",
      schemaMissing: false,
    };
  }

  const db = client as unknown as DynamicProfilesQuery;
  const { data: existing, error: selectErr } = await db
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  if (selectErr) {
    const schemaMissing = isMissingProfileTableError(selectErr.message);
    return {
      profile: null,
      error: schemaMissing
        ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : selectErr.message || "Failed to load rider profile.",
      schemaMissing,
    };
  }

  return {
    profile: existing ? mapProfileRow(existing, user) : null,
    error: null,
    schemaMissing: false,
  };
}

export async function fetchOrCreateRiderProfile(
  client: SafeSupabaseClient,
  user: User,
): Promise<ProfileResult> {
  if (!user?.id) {
    return {
      profile: null,
      error: "Authenticated user ID is required to load profile.",
      schemaMissing: false,
    };
  }

  const existingResult = await fetchRiderProfile(client, user);
  if (existingResult.error || existingResult.profile) {
    return existingResult;
  }

  const db = client as unknown as DynamicProfilesQuery;
  const seed = buildDefaultProfile(user);
  const { data: created, error: insertErr } = await db
    .from("profiles")
    .upsert(
      {
        id: seed.id,
        email: seed.email,
        full_name: seed.full_name,
        phone: seed.phone,
        vehicle_model: seed.vehicle_model,
        vehicle_number: seed.vehicle_number,
        emergency_contact: seed.emergency_contact,
        biometric_enabled: false,
        nearby_sharing_enabled: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select(PROFILE_COLUMNS)
    .single();

  if (insertErr || !created) {
    const schemaMissing = isMissingProfileTableError(insertErr?.message);
    return {
      profile: null,
      error: schemaMissing
        ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : insertErr?.message || "Failed to initialize rider profile.",
      schemaMissing,
    };
  }

  return {
    profile: mapProfileRow(created, user),
    error: null,
    schemaMissing: false,
  };
}

export async function updateRiderProfile(
  client: SafeSupabaseClient,
  user: User,
  patch: ProfileUpdateInput,
): Promise<ProfileResult> {
  if (!user?.id) {
    return {
      profile: null,
      error: "Authenticated user ID is required to save profile.",
      schemaMissing: false,
    };
  }

  const db = client as unknown as DynamicProfilesQuery;
  const profilesTable = db.from("profiles");
  const cleanPatch = sanitizeProfilePatch(patch);
  const updatedAt = new Date().toISOString();

  if (typeof profilesTable.update === "function") {
    const { data: updated, error: updateErr } = await profilesTable
      .update({
        ...(user.email ? { email: user.email } : {}),
        ...cleanPatch,
        updated_at: updatedAt,
      })
      .eq("id", user.id)
      .select(PROFILE_COLUMNS)
      .maybeSingle();

    if (updateErr) {
      const schemaMissing = isMissingProfileTableError(updateErr.message);
      return {
        profile: null,
        error: schemaMissing
          ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
          : updateErr.message || "Failed to save rider profile.",
        schemaMissing,
      };
    }

    if (updated) {
      return {
        profile: mapProfileRow(updated, user),
        error: null,
        schemaMissing: false,
      };
    }
  }

  const seed = buildDefaultProfile(user);
  const { data, error } = await profilesTable
    .upsert(
      {
        id: user.id,
        email: seed.email,
        full_name: seed.full_name,
        phone: seed.phone,
        vehicle_model: seed.vehicle_model,
        vehicle_number: seed.vehicle_number,
        emergency_contact: seed.emergency_contact,
        biometric_enabled: false,
        nearby_sharing_enabled: false,
        ...cleanPatch,
        updated_at: updatedAt,
      },
      { onConflict: "id" },
    )
    .select(PROFILE_COLUMNS)
    .single();

  if (error || !data) {
    const schemaMissing = isMissingProfileTableError(error?.message);
    return {
      profile: null,
      error: schemaMissing
        ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
        : error?.message || "Failed to save rider profile.",
      schemaMissing,
    };
  }

  return {
    profile: mapProfileRow(data, user),
    error: null,
    schemaMissing: false,
  };
}
