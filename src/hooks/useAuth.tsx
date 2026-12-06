import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getClientSupabaseConfig } from "@/lib/supabase/config";
import { getSafeSupabaseClient } from "@/lib/supabase/safeClient";
import {
  fetchOrCreateRiderProfile,
  updateRiderProfile,
  type ProfileUpdateInput,
  type RiderProfile,
} from "@/lib/supabase/profiles";

export type AuthStateStatus =
  | "loading"
  | "unconfigured"
  | "unauthenticated"
  | "authenticated";

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  vehicleModel?: string;
  vehicleNumber?: string;
  emergencyContact?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

export interface AuthContextValue {
  status: AuthStateStatus;
  configured: boolean;
  missingVars: string[];
  session: Session | null;
  user: User | null;
  accessToken: string | null;
  profile: RiderProfile | null;
  profileLoading: boolean;
  profileError: string | null;
  schemaMissing: boolean;
  signInWithPassword: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithPassword: (input: SignUpInput) => Promise<AuthActionResult>;
  completeOtpTokenHash: (tokenHash: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  updateProfile: (patch: ProfileUpdateInput) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
}

const DEFAULT_CONFIG = getClientSupabaseConfig();

const FALLBACK_CONTEXT: AuthContextValue = {
  status: DEFAULT_CONFIG.configured ? "unauthenticated" : "unconfigured",
  configured: DEFAULT_CONFIG.configured,
  missingVars: DEFAULT_CONFIG.missingClientVars,
  session: null,
  user: null,
  accessToken: null,
  profile: null,
  profileLoading: false,
  profileError: null,
  schemaMissing: false,
  signInWithPassword: async () => ({
    ok: false,
    error: "Authentication service is unavailable.",
  }),
  signUpWithPassword: async () => ({
    ok: false,
    error: "Authentication service is unavailable.",
  }),
  completeOtpTokenHash: async () => ({
    ok: false,
    error: "Authentication service is unavailable.",
  }),
  signOut: async () => {},
  updateProfile: async () => ({
    ok: false,
    error: "Sign in to update your rider profile.",
  }),
  refreshProfile: async () => {},
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const config = useMemo(() => getClientSupabaseConfig(), []);
  const [status, setStatus] = useState<AuthStateStatus>(
    config.configured ? "loading" : "unconfigured",
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const profileReqIdRef = useRef(0);

  const loadProfileForUser = useCallback(async (nextUser: User | null) => {
    const reqId = ++profileReqIdRef.current;
    const client = getSafeSupabaseClient();
    if (!client || !nextUser) {
      setProfile(null);
      setProfileError(null);
      setSchemaMissing(false);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);
    try {
      const res = await fetchOrCreateRiderProfile(client, nextUser);
      if (reqId !== profileReqIdRef.current) return;
      setProfile(res.profile);
      setProfileError(res.error);
      setSchemaMissing(res.schemaMissing);
    } catch (err) {
      if (reqId !== profileReqIdRef.current) return;
      setProfileError(err instanceof Error ? err.message : "Failed to load rider profile.");
      setSchemaMissing(false);
    } finally {
      if (reqId === profileReqIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const client = getSafeSupabaseClient();
    if (!client) {
      setStatus("unconfigured");
      return;
    }

    let active = true;
    let initialLoadedUserId: string | null = null;

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data.session) {
          setSession(null);
          setStatus("unauthenticated");
          void loadProfileForUser(null);
          return;
        }
        initialLoadedUserId = data.session.user.id;
        setSession(data.session);
        setStatus("authenticated");
        void loadProfileForUser(data.session.user);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setStatus("unauthenticated");
        void loadProfileForUser(null);
      });

    const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setStatus(nextSession ? "authenticated" : "unauthenticated");
      if (event === "INITIAL_SESSION" && nextSession?.user?.id && nextSession.user.id === initialLoadedUserId) {
        return;
      }
      initialLoadedUserId = nextSession?.user?.id ?? null;
      void loadProfileForUser(nextSession?.user ?? null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const client = getSafeSupabaseClient();
      if (!client) {
        return {
          ok: false,
          error: `Missing Supabase env vars: ${config.missingClientVars.join(", ")}.`,
        };
      }
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data.session) {
        setSession(data.session);
        setStatus("authenticated");
        await loadProfileForUser(data.session.user);
      }
      return { ok: true };
    },
    [config.missingClientVars, loadProfileForUser],
  );

  const signUpWithPassword = useCallback(
    async (input: SignUpInput): Promise<AuthActionResult> => {
      const client = getSafeSupabaseClient();
      if (!client) {
        return {
          ok: false,
          error: `Missing Supabase env vars: ${config.missingClientVars.join(", ")}.`,
        };
      }

      const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
      const { data, error } = await client.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
          data: {
            full_name: input.fullName.trim(),
            phone: input.phone?.trim() ?? "",
            vehicle_model: input.vehicleModel?.trim() ?? "",
            vehicle_number: input.vehicleNumber?.trim().toUpperCase() ?? "",
            emergency_contact: input.emergencyContact?.trim() ?? "",
          },
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      if (data.session && data.user) {
        const reqId = ++profileReqIdRef.current;
        setSession(data.session);
        setStatus("authenticated");
        const upRes = await updateRiderProfile(client, data.user, {
          full_name: input.fullName.trim(),
          phone: input.phone?.trim() ?? "",
          vehicle_model: input.vehicleModel?.trim() ?? "",
          vehicle_number: input.vehicleNumber?.trim().toUpperCase() ?? "",
          emergency_contact: input.emergencyContact?.trim() ?? "",
        });
        if (reqId === profileReqIdRef.current) {
          if (upRes.profile) {
            setProfile(upRes.profile);
          }
          setProfileError(upRes.error);
          setSchemaMissing(upRes.schemaMissing);
        }
        return { ok: true };
      }

      return { ok: true, needsEmailConfirmation: true };
    },
    [config.missingClientVars],
  );

  const completeOtpTokenHash = useCallback(
    async (tokenHash: string): Promise<AuthActionResult> => {
      const client = getSafeSupabaseClient();
      if (!client) {
        return {
          ok: false,
          error: `Missing Supabase env vars: ${config.missingClientVars.join(", ")}.`,
        };
      }
      const { data, error } = await client.auth.verifyOtp({
        token_hash: tokenHash,
        type: "magiclink",
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data.session) {
        setSession(data.session);
        setStatus("authenticated");
        await loadProfileForUser(data.session.user);
      }
      return { ok: true };
    },
    [config.missingClientVars, loadProfileForUser],
  );

  const signOut = useCallback(async () => {
    ++profileReqIdRef.current;
    const client = getSafeSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setProfileError(null);
    setSchemaMissing(false);
    setProfileLoading(false);
    setStatus(client ? "unauthenticated" : "unconfigured");
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfileForUser(session?.user ?? null);
  }, [loadProfileForUser, session?.user]);

  const updateProfile = useCallback(
    async (patch: ProfileUpdateInput): Promise<AuthActionResult> => {
      const client = getSafeSupabaseClient();
      const user = session?.user;
      if (!client || !user) {
        return { ok: false, error: "Sign in to save profile changes." };
      }
      const reqId = ++profileReqIdRef.current;
      setProfileLoading(true);
      try {
        const res = await updateRiderProfile(client, user, patch);
        if (reqId === profileReqIdRef.current) {
          if (res.profile) {
            setProfile(res.profile);
          }
          setProfileError(res.error);
          setSchemaMissing(res.schemaMissing);
        }
        if (res.error) {
          return { ok: false, error: res.error };
        }
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save rider profile.";
        if (reqId === profileReqIdRef.current) {
          setProfileError(message);
        }
        return { ok: false, error: message };
      } finally {
        if (reqId === profileReqIdRef.current) {
          setProfileLoading(false);
        }
      }
    },
    [session?.user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      configured: config.configured,
      missingVars: config.missingClientVars,
      session,
      user: session?.user ?? null,
      accessToken: session?.access_token ?? null,
      profile,
      profileLoading,
      profileError,
      schemaMissing,
      signInWithPassword,
      signUpWithPassword,
      completeOtpTokenHash,
      signOut,
      updateProfile,
      refreshProfile,
    }),
    [
      completeOtpTokenHash,
      config.configured,
      config.missingClientVars,
      profile,
      profileError,
      profileLoading,
      refreshProfile,
      schemaMissing,
      session,
      signInWithPassword,
      signOut,
      signUpWithPassword,
      status,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  return ctx ?? FALLBACK_CONTEXT;
}
