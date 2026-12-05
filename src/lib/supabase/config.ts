export interface SupabaseConfigStatus {
  configured: boolean;
  missingClientVars: string[];
  url: string | null;
}

export function getClientSupabaseConfig(): SupabaseConfigStatus {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const procEnv = typeof process !== "undefined" ? process.env : {};

  const url = (metaEnv["VITE_SUPABASE_URL"] || procEnv["SUPABASE_URL"] || "").trim();
  const key = (
    metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["SUPABASE_PUBLISHABLE_KEY"] ||
    ""
  ).trim();

  const missingClientVars: string[] = [];
  if (!url) missingClientVars.push("VITE_SUPABASE_URL");
  if (!key) missingClientVars.push("VITE_SUPABASE_PUBLISHABLE_KEY");

  return {
    configured: Boolean(url && key),
    missingClientVars,
    url: url || null,
  };
}

export function isSupabaseClientConfigured(): boolean {
  return getClientSupabaseConfig().configured;
}
