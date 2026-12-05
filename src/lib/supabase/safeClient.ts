import { supabase } from "@/integrations/supabase/client";
import { isSupabaseClientConfigured } from "./config";

export type SafeSupabaseClient = typeof supabase;

export function getSafeSupabaseClient(): SafeSupabaseClient | null {
  if (!isSupabaseClientConfigured()) {
    return null;
  }
  try {
    // Trigger proxy validation inside try/catch by reading .auth lazily.
    void supabase.auth;
    return supabase;
  } catch {
    return null;
  }
}
