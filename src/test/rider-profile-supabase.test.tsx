import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Session, User } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as useAuthModule from "@/hooks/useAuth";
import { AuthProvider, type AuthContextValue } from "@/hooks/useAuth";
import * as supabaseConfigModule from "@/lib/supabase/config";
import {
  fetchOrCreateRiderProfile,
  fetchRiderProfile,
  isProfileEmpty,
  updateRiderProfile,
} from "@/lib/supabase/profiles";
import * as safeClientModule from "@/lib/supabase/safeClient";
import type { SafeSupabaseClient } from "@/lib/supabase/safeClient";
import { Route as IndexRoute } from "@/routes/index";

function createTestUser(overrides: Partial<User> = {}): User {
  return {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    email: "rider@rideguard.test",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function createHomeRouter(initialEntry = "/") {
  const IndexComponent = IndexRoute.options.component!;
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = (path: string) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => <div>{path}</div>,
    });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/", component: IndexComponent }),
      stub("/tracking"),
      stub("/security"),
      stub("/cameras"),
      stub("/family"),
      stub("/nearby"),
      stub("/sos"),
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    context: { queryClient: new QueryClient() },
  });

  return router;
}

interface StoredProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  vehicle_model: string;
  vehicle_number: string;
  emergency_contact: string;
  biometric_enabled: boolean;
  face_reference_image: string | null;
  face_verified_at: string | null;
  nearby_sharing_enabled: boolean;
  updated_at: string;
}

function createInMemorySupabaseMock(options: {
  initialRows?: Record<string, StoredProfileRow>;
  initialSignedInUser?: User | null;
  failUpdatesWith?: string | null;
  tableMissing?: boolean;
}) {
  const rows: Record<string, StoredProfileRow> = { ...(options.initialRows ?? {}) };
  let activeUser: User | null = options.initialSignedInUser ?? null;
  const authListeners = new Set<(event: string, session: Session | null) => void>();

  const makeSession = (user: User): Session => ({
    access_token: `token-${user.id}`,
    refresh_token: `refresh-${user.id}`,
    expires_in: 3600,
    token_type: "bearer",
    user,
  });

  const client = {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: activeUser ? makeSession(activeUser) : null },
        error: null,
      })),
      onAuthStateChange: vi.fn((cb: (event: string, session: Session | null) => void) => {
        authListeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(cb);
              },
            },
          },
        };
      }),
      signInWithPassword: vi.fn(async ({ email }: { email: string; password: string }) => {
        const user = createTestUser({ email });
        activeUser = user;
        const session = makeSession(user);
        for (const cb of authListeners) {
          cb("SIGNED_IN", session);
        }
        return { data: { session, user }, error: null };
      }),
      signOut: vi.fn(async () => {
        activeUser = null;
        for (const cb of authListeners) {
          cb("SIGNED_OUT", null);
        }
        return { error: null };
      }),
    },
    from: vi.fn((table: string) => {
      if (table !== "profiles") {
        throw new Error(`Unexpected table: ${table}`);
      }
      return {
        select: () => ({
          eq: (_col: string, userId: string) => ({
            maybeSingle: async () => {
              if (options.tableMissing) {
                return {
                  data: null,
                  error: { message: 'relation "public.profiles" does not exist' },
                };
              }
              if (!activeUser || activeUser.id !== userId) {
                return { data: null, error: null };
              }
              return { data: rows[userId] ?? null, error: null };
            },
          }),
        }),
        update: (payload: Record<string, unknown>) => ({
          eq: (_col: string, userId: string) => ({
            select: () => ({
              maybeSingle: async () => {
                if (options.failUpdatesWith) {
                  return { data: null, error: { message: options.failUpdatesWith } };
                }
                if (!activeUser || activeUser.id !== userId) {
                  return {
                    data: null,
                    error: { message: "new row violates row-level security policy" },
                  };
                }
                const current = rows[userId];
                if (!current) {
                  return { data: null, error: null };
                }
                const next: StoredProfileRow = {
                  ...current,
                  ...(payload as Partial<StoredProfileRow>),
                };
                rows[userId] = next;
                return { data: next, error: null };
              },
            }),
          }),
        }),
        upsert: (payload: Record<string, unknown>) => ({
          select: () => ({
            single: async () => {
              if (options.tableMissing) {
                return {
                  data: null,
                  error: { message: "could not find the table 'public.profiles'" },
                };
              }
              if (options.failUpdatesWith) {
                return { data: null, error: { message: options.failUpdatesWith } };
              }
              const userId = String(payload["id"] ?? "");
              if (!activeUser || activeUser.id !== userId) {
                return {
                  data: null,
                  error: { message: "new row violates row-level security policy" },
                };
              }
              const current = rows[userId] ?? {
                id: userId,
                email: "",
                full_name: "",
                phone: "",
                vehicle_model: "",
                vehicle_number: "",
                emergency_contact: "",
                biometric_enabled: false,
                face_reference_image: null,
                face_verified_at: null,
                nearby_sharing_enabled: false,
                updated_at: new Date().toISOString(),
              };
              const next: StoredProfileRow = {
                ...current,
                ...(payload as Partial<StoredProfileRow>),
                id: userId,
              };
              rows[userId] = next;
              return { data: next, error: null };
            },
          }),
        }),
      };
    }),
  };

  return { client: client as unknown as SafeSupabaseClient, rawClient: client, rows };
}

describe("Rider Profile Supabase integration & dashboard sync", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses authenticated user.id for profile fetch/save, avoids hardcoded scooter data, and surfaces schema or RLS errors", async () => {
    const user = createTestUser();
    const { client, rawClient } = createInMemorySupabaseMock({
      initialSignedInUser: user,
    });

    // Empty user ID is rejected before querying Supabase
    const missingUserRes = await fetchRiderProfile(client, createTestUser({ id: "" }));
    expect(missingUserRes.profile).toBeNull();
    expect(missingUserRes.error).toMatch(/user id/i);

    // Fetch or create initializes blank fields without hardcoded vehicle model
    const createdRes = await fetchOrCreateRiderProfile(client, user);
    expect(createdRes.error).toBeNull();
    expect(createdRes.profile?.id).toBe(user.id);
    expect(createdRes.profile?.vehicle_model).toBe("");
    expect(isProfileEmpty(createdRes.profile)).toBe(true);

    // Save rider profile updates the row scoped by user.id
    const updatedRes = await updateRiderProfile(client, user, {
      full_name: "Meera Nair",
      phone: "+91 98401 22334",
      vehicle_model: "Ather 450X",
      vehicle_number: "kl 07 cd 8899",
      emergency_contact: "Arjun (+91 98401 99887)",
      nearby_sharing_enabled: true,
    });
    expect(updatedRes.error).toBeNull();
    expect(updatedRes.profile).toMatchObject({
      id: user.id,
      full_name: "Meera Nair",
      phone: "+91 98401 22334",
      vehicle_model: "Ather 450X",
      vehicle_number: "KL 07 CD 8899",
      emergency_contact: "Arjun (+91 98401 99887)",
      nearby_sharing_enabled: true,
    });
    expect(isProfileEmpty(updatedRes.profile)).toBe(false);
    expect(rawClient.from).toHaveBeenCalledWith("profiles");

    // Attempting to save for a different user ID fails RLS check
    const otherUser = createTestUser({ id: "99999999-9999-9999-9999-999999999999" });
    const rlsRes = await updateRiderProfile(client, otherUser, { full_name: "Intruder" });
    expect(rlsRes.profile).toBeNull();
    expect(rlsRes.error).toMatch(/row-level security/i);

    // Missing table error sets schemaMissing flag
    const missingTableMock = createInMemorySupabaseMock({
      initialSignedInUser: user,
      tableMissing: true,
    });
    const schemaRes = await fetchOrCreateRiderProfile(missingTableMock.client, user);
    expect(schemaRes.schemaMissing).toBe(true);
    expect(schemaRes.error).toMatch(/docs\/supabase-schema\.sql/i);
  });

  it("displays loading, error, and empty profile states on the Rider Dashboard", async () => {
    const baseAuth: AuthContextValue = {
      status: "authenticated",
      configured: true,
      missingVars: [],
      session: null,
      user: createTestUser(),
      accessToken: "token",
      profile: null,
      profileLoading: true,
      profileError: null,
      schemaMissing: false,
      signInWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      signUpWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      completeOtpTokenHash: vi.fn().mockResolvedValue({ ok: true }),
      signOut: vi.fn().mockResolvedValue(undefined),
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      updateProfile: vi.fn().mockResolvedValue({ ok: true }),
    };

    const spy = vi.spyOn(useAuthModule, "useAuth").mockReturnValue(baseAuth);
    const loadingRouter = createHomeRouter("/");
    await loadingRouter.load();

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={loadingRouter} />
      </QueryClientProvider>,
    );

    // 1. Loading state
    expect(await screen.findByTestId("dashboard-profile-loading")).toBeInTheDocument();

    // 2. Database error state
    cleanup();
    spy.mockReturnValue({
      ...baseAuth,
      profileLoading: false,
      profileError: "Permission denied for table profiles",
    });
    const errorRouter = createHomeRouter("/");
    await errorRouter.load();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={errorRouter} />
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId("dashboard-profile-error")).toHaveTextContent(
      "Permission denied for table profiles",
    );

    // 3. Empty profile state (no hardcoded fake info)
    cleanup();
    spy.mockReturnValue({
      ...baseAuth,
      profileLoading: false,
      profileError: null,
      profile: {
        id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        email: "rider@rideguard.test",
        full_name: "",
        phone: "",
        vehicle_model: "",
        vehicle_number: "",
        emergency_contact: "",
        biometric_enabled: false,
        face_enrolled: false,
        face_verified_at: null,
        nearby_sharing_enabled: false,
        updated_at: null,
      },
    });
    const emptyRouter = createHomeRouter("/");
    await emptyRouter.load();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={emptyRouter} />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId("dashboard-profile-empty")).toBeInTheDocument();
    expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Not set");
    expect(screen.getByTestId("dashboard-profile-model")).toHaveTextContent("Not set");
    expect(screen.getByTestId("dashboard-profile-nearby")).toHaveTextContent("Hidden");
    expect(screen.queryByText("125cc Scooter")).toBeNull();
  });

  it("loads profile from Supabase, updates dashboard immediately on save, preserves profile on save error, and persists across refresh and sign-out/sign-in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ credentials: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const user = createTestUser();
    const mockState = createInMemorySupabaseMock({
      initialSignedInUser: user,
      initialRows: {
        [user.id]: {
          id: user.id,
          email: user.email ?? "",
          full_name: "Initial Rider",
          phone: "",
          vehicle_model: "",
          vehicle_number: "",
          emergency_contact: "",
          biometric_enabled: false,
          face_reference_image: null,
          face_verified_at: null,
          nearby_sharing_enabled: false,
          updated_at: "2026-01-01T00:00:00.000Z",
        },
      },
    });

    vi.spyOn(supabaseConfigModule, "getClientSupabaseConfig").mockReturnValue({
      configured: true,
      missingClientVars: [],
      url: "https://example.supabase.co",
    });
    vi.spyOn(safeClientModule, "getSafeSupabaseClient").mockReturnValue(mockState.client);

    const router1 = createHomeRouter("/");
    await router1.load();

    const firstRender = render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <RouterProvider router={router1} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    // Profile fetched from Supabase is rendered in the dashboard
    await waitFor(() => {
      expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Initial Rider");
    });

    // Update all 6 Rider Profile fields via the form and save
    fireEvent.change(screen.getByLabelText("Rider Name"), {
      target: { value: "Karthik Subramanian" },
    });
    fireEvent.change(screen.getByLabelText("Phone Number"), {
      target: { value: "+91 98765 43210" },
    });
    fireEvent.change(screen.getByLabelText("Scooter Model"), {
      target: { value: "TVS Jupiter 125" },
    });
    fireEvent.change(screen.getByLabelText("Registration Plate"), {
      target: { value: "tn 09 cd 4521" },
    });
    fireEvent.change(screen.getByLabelText("Emergency Family Contact"), {
      target: { value: "Priya (+91 98400 11223)" },
    });
    fireEvent.click(screen.getByLabelText(/Show on Nearby Riders/i));

    fireEvent.click(screen.getByRole("button", { name: /Save Rider Profile/i }));

    // Dashboard updates immediately without page refresh
    await waitFor(() => {
      expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Karthik Subramanian");
    });
    expect(screen.getByTestId("dashboard-profile-phone")).toHaveTextContent("+91 98765 43210");
    expect(screen.getByTestId("dashboard-profile-model")).toHaveTextContent("TVS Jupiter 125");
    expect(screen.getByTestId("dashboard-profile-plate")).toHaveTextContent("TN 09 CD 4521");
    expect(screen.getByTestId("dashboard-profile-emergency")).toHaveTextContent(
      "Priya (+91 98400 11223)",
    );
    expect(screen.getByTestId("dashboard-profile-nearby")).toHaveTextContent(
      "Visible to nearby riders",
    );

    // Simulate a failed subsequent save: existing profile remains visible in dashboard
    mockState.rawClient.from.mockImplementationOnce(() => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
      }),
      update: () => ({
        eq: () => ({
          select: () => ({
            maybeSingle: async () => ({
              data: null,
              error: { message: "Temporary database error" },
            }),
          }),
        }),
      }),
      upsert: () => ({
        select: () => ({
          single: async () => ({
            data: null,
            error: { message: "Temporary database error" },
          }),
        }),
      }),
    }));

    fireEvent.change(screen.getByLabelText("Rider Name"), {
      target: { value: "Unsaved Name" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Rider Profile/i }));
    await waitFor(() => {
      expect(screen.getByTestId("dashboard-profile-error")).toHaveTextContent(
        "Temporary database error",
      );
    });
    expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Karthik Subramanian");

    // Simulate page refresh (unmount + remount AuthProvider & Index)
    firstRender.unmount();

    const router2 = createHomeRouter("/");
    await router2.load();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <RouterProvider router={router2} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Karthik Subramanian");
    });
    expect(screen.getByTestId("dashboard-profile-plate")).toHaveTextContent("TN 09 CD 4521");
    expect(screen.getByTestId("dashboard-profile-nearby")).toHaveTextContent(
      "Visible to nearby riders",
    );

    // Sign out clears dashboard profile, signing back in restores it from Supabase
    fireEvent.click(screen.getByRole("button", { name: /Sign Out/i }));
    await waitFor(() => {
      expect(screen.getByTestId("rider-auth-card")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("dashboard-rider-profile")).toBeNull();

    const authCard = screen.getByTestId("rider-auth-card");
    fireEvent.change(within(authCard).getByLabelText("Email Address"), {
      target: { value: "rider@rideguard.test" },
    });
    fireEvent.change(within(authCard).getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    const signInSubmitBtn = within(authCard)
      .getAllByRole("button", { name: /^Sign In$/i })
      .find((btn) => btn.getAttribute("type") === "submit");
    expect(signInSubmitBtn).toBeTruthy();
    fireEvent.click(signInSubmitBtn!);

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-profile-name")).toHaveTextContent("Karthik Subramanian");
    });
    expect(screen.getByTestId("dashboard-profile-emergency")).toHaveTextContent(
      "Priya (+91 98400 11223)",
    );
  });
});
