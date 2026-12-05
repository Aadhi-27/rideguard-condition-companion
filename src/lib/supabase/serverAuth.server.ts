import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const ENV_FILES = [".env.local", ".env"];

function parseDotEnvFile(filePath: string): Record<string, string> {
  try {
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed: Record<string, string> = {};
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const normalized = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed;
      const eqIdx = normalized.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = normalized.slice(0, eqIdx).trim();
      let val = normalized.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && val) parsed[key] = val;
    }
    return parsed;
  } catch {
    return {};
  }
}

export function readServerEnv(key: string): string {
  // Check local override files (.env.local, then .env) in Node dev, then process.env (Secrets)
  for (const fileName of ENV_FILES) {
    const fileMap = parseDotEnvFile(path.resolve(process.cwd(), fileName));
    const localVal = fileMap[key]?.trim();
    if (localVal) return localVal;
  }
  return process.env[key]?.trim() || "";
}

function getServerSupabaseUrl(): string {
  return readServerEnv("SUPABASE_URL") || readServerEnv("VITE_SUPABASE_URL");
}

function getServerPublishableKey(): string {
  return (
    readServerEnv("SUPABASE_PUBLISHABLE_KEY") ||
    readServerEnv("SUPABASE_ANON_KEY") ||
    readServerEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    readServerEnv("VITE_SUPABASE_ANON_KEY")
  );
}

function getServerServiceRoleKey(): string {
  return readServerEnv("SUPABASE_SERVICE_ROLE_KEY") || readServerEnv("SUPABASE_SECRET_KEY");
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string, bearerToken?: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    if (bearerToken) {
      headers.set("Authorization", `Bearer ${bearerToken}`);
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

export interface ServerSupabaseEnvStatus {
  configured: boolean;
  adminConfigured: boolean;
  missing: string[];
}

export function getServerSupabaseEnvStatus(): ServerSupabaseEnvStatus {
  const url = getServerSupabaseUrl();
  const publishableKey = getServerPublishableKey();
  const serviceRoleKey = getServerServiceRoleKey();
  const missing: string[] = [];
  if (!url) missing.push("SUPABASE_URL");
  if (!publishableKey) missing.push("SUPABASE_PUBLISHABLE_KEY");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  return {
    configured: Boolean(url && publishableKey),
    adminConfigured: Boolean(url && serviceRoleKey),
    missing,
  };
}

export function getSafeSupabaseAdmin(): SupabaseClient<Database> | null {
  const url = getServerSupabaseUrl();
  const serviceRoleKey = getServerServiceRoleKey();
  if (!url || !serviceRoleKey) return null;

  return createClient<Database>(url, serviceRoleKey, {
    global: {
      fetch: createSupabaseFetch(serviceRoleKey),
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createUserSupabaseClient(token: string): SupabaseClient<Database> | null {
  const url = getServerSupabaseUrl();
  const publishableKey = getServerPublishableKey();
  if (!url || !publishableKey || !token) return null;

  return createClient<Database>(url, publishableKey, {
    global: {
      fetch: createSupabaseFetch(publishableKey, token),
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export interface VerifiedBearerResult {
  user: User;
  token: string;
  supabase: SupabaseClient<Database>;
}

export async function verifyBearerUser(request: Request): Promise<VerifiedBearerResult | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || token.split(".").length !== 3) return null;

  const client = createUserSupabaseClient(token);
  if (!client) return null;

  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user?.id) {
    return null;
  }

  return {
    user: data.user,
    token,
    supabase: client,
  };
}
