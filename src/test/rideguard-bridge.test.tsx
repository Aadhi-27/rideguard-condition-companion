import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as useAuthModule from "@/hooks/useAuth";
import { clearFamilyAlerts, readFamilyAlerts } from "@/lib/scooter/familyAlerts";
import {
  createRideguardMessageHandler,
  isTrustedOrigin,
  parseRideguardMessage,
} from "@/lib/scooter/rideguardBridge";
import {
  cancelServiceBooking,
  createServiceBooking,
  readServiceBookings,
} from "@/lib/scooter/serviceBookings";
import { Route as IndexRoute } from "@/routes/index";

function createTestRouter() {
  const IndexComponent = IndexRoute.options.component!;
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: IndexComponent,
  });
  const stubRoute = (path: string) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => <div>{path}</div>,
    });
  const routeTree = rootRoute.addChildren([
    indexRoute,
    stubRoute("/tracking"),
    stubRoute("/cameras"),
    stubRoute("/family"),
    stubRoute("/nearby"),
    stubRoute("/sos"),
  ]);

  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    context: { queryClient: new QueryClient() },
  });
}

describe("WonderSnap <-> RideGuard postMessage bridge", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearFamilyAlerts();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("validates origin strictly and rejects untrusted or null origins", () => {
    expect(isTrustedOrigin("http://localhost:3000", "http://localhost:3000")).toBe(true);
    expect(isTrustedOrigin("https://evil.example", "http://localhost:3000")).toBe(false);
    expect(isTrustedOrigin("null", "http://localhost:3000")).toBe(false);
    expect(isTrustedOrigin("", "http://localhost:3000")).toBe(false);
    expect(isTrustedOrigin(null, "http://localhost:3000")).toBe(false);
  });

  it("parses valid bridge messages and rejects malformed payloads safely", () => {
    expect(parseRideguardMessage(null)).toBeNull();
    expect(parseRideguardMessage("rideguard:family")).toBeNull();
    expect(parseRideguardMessage([])).toBeNull();
    expect(
      parseRideguardMessage({ type: "other:event", part: "tyre", urgency: "soon" }),
    ).toBeNull();
    expect(
      parseRideguardMessage({ type: "rideguard:family", part: "", urgency: "soon" }),
    ).toBeNull();
    expect(
      parseRideguardMessage({ type: "rideguard:book", part: "tyre", urgency: "invalid" }),
    ).toBeNull();

    const valid = parseRideguardMessage({
      type: "rideguard:family",
      part: "front_brake",
      name: "Front Brake",
      status: "fault",
      issue: "Brake pad worn thin",
      action: "Replace pads before riding",
      urgency: "stop",
    });
    expect(valid).toEqual({
      type: "rideguard:family",
      part: "front_brake",
      name: "Front Brake",
      status: "fault",
      issue: "Brake pad worn thin",
      action: "Replace pads before riding",
      urgency: "stop",
    });
  });

  it("rejects cross-origin and foreign-source events without mutating alerts", () => {
    const onFamily = vi.fn();
    const onBook = vi.fn();
    const iframeWin = {} as Window;
    const foreignWin = {} as Window;

    const handler = createRideguardMessageHandler({
      expectedOrigin: "http://localhost:3000",
      getIframeWindow: () => iframeWin,
      getCurrentWindow: () => window,
      onFamily,
      onBook,
    });

    const crossOriginEvent = new MessageEvent("message", {
      origin: "https://attacker.example",
      data: { type: "rideguard:family", part: "battery", name: "Battery", urgency: "stop" },
    });
    expect(handler(crossOriginEvent)).toBe(false);

    const foreignSourceEvent = new MessageEvent("message", {
      origin: "http://localhost:3000",
      source: foreignWin,
      data: { type: "rideguard:book", part: "battery", name: "Battery", urgency: "soon" },
    });
    expect(handler(foreignSourceEvent)).toBe(false);

    const malformedEvent = new MessageEvent("message", {
      origin: "http://localhost:3000",
      source: iframeWin,
      data: { bad: true },
    });
    expect(handler(malformedEvent)).toBe(false);

    expect(onFamily).not.toHaveBeenCalled();
    expect(onBook).not.toHaveBeenCalled();
    expect(readFamilyAlerts()).toEqual([]);
  });

  it("creates and cancels persistent service bookings", () => {
    const created = createServiceBooking({
      partId: "rear_tyre",
      partName: "Rear Tyre",
      status: "warn",
      issue: "Low tread depth",
      action: "Inspect and replace tyre",
      urgency: "soon",
      serviceType: "authorized",
      slot: "Today · 4:00 PM – 6:00 PM",
      doorstepPickup: false,
      notes: "Call near gate",
    });
    expect(created.id).toMatch(/^RG-/);
    expect(readServiceBookings()).toHaveLength(1);

    const remaining = cancelServiceBooking(created.id);
    expect(remaining).toHaveLength(0);
    expect(readServiceBookings()).toHaveLength(0);
  });

  it("handles rideguard:family and rideguard:book events in Index and cleans up listeners", async () => {
    vi.spyOn(useAuthModule, "useAuth").mockReturnValue({
      status: "authenticated",
      configured: true,
      missingVars: [],
      session: null,
      user: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        app_metadata: {},
        user_metadata: { full_name: "Karthik" },
        aud: "authenticated",
        created_at: new Date().toISOString(),
      },
      accessToken: "header.payload.sig",
      profile: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        full_name: "Karthik",
        phone: "+91 98765 43210",
        vehicle_model: "Activa 125",
        vehicle_number: "TN09AB1234",
        emergency_contact: "",
        nearby_sharing_enabled: false,
        biometric_enabled: false,
        face_enrolled: false,
        face_verified_at: null,
        updated_at: new Date().toISOString(),
      },
      profileLoading: false,
      profileError: null,
      schemaMissing: false,
      signInWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      signUpWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      completeOtpTokenHash: vi.fn().mockResolvedValue({ ok: true }),
      signOut: vi.fn().mockResolvedValue(undefined),
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      updateProfile: vi.fn().mockResolvedValue({ ok: true }),
    });

    const queryClient = new QueryClient();
    const router = createTestRouter();
    await router.load();

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const kavi3dBtn = await screen.findByRole("button", { name: /3D Kavi/i });
    fireEvent.click(kavi3dBtn);

    const iframe = await screen.findByTitle("RideGuard Ask Kavi");
    expect(iframe).toHaveAttribute("src", "/rideguard/index.html");

    // 1. Untrusted origin must be ignored
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://untrusted.example",
          data: {
            type: "rideguard:family",
            part: "battery",
            name: "Battery",
            status: "fault",
            issue: "Should be ignored",
            action: "Ignore",
            urgency: "stop",
          },
        }),
      );
    });
    expect(readFamilyAlerts()).toHaveLength(0);

    // 2. Trusted rideguard:family persists via shareWithFamily() and renders status notice
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: window,
          data: {
            type: "rideguard:family",
            part: "battery",
            name: "Battery",
            status: "warn",
            issue: "Charge drops fast",
            action: "Check battery cells this week",
            urgency: "soon",
          },
        }),
      );
    });

    const alerts = readFamilyAlerts();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      part: "Battery",
      issue: "Charge drops fast",
      action: "Check battery cells this week",
      urgency: "soon",
    });

    const statusBanner = await screen.findByRole("status");
    expect(statusBanner).toHaveTextContent("Shared Battery health note with Family.");
    expect(screen.getByRole("link", { name: "View Family" })).toHaveAttribute("href", "/family");

    // 3. Trusted rideguard:book opens ServiceBookingDialog and saves booking
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: window,
          data: {
            type: "rideguard:book",
            part: "front_brake",
            name: "Front Brake",
            status: "fault",
            issue: "Brake caliper sticking",
            action: "Service front brake before riding",
            urgency: "stop",
          },
        }),
      );
    });

    expect(
      await screen.findByRole("heading", { name: "Book scooter service" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Front Brake")).toBeInTheDocument();
    expect(screen.getByText("Do not ride")).toBeInTheDocument();
    expect(screen.getByText("Brake caliper sticking")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Contact number or location note (optional)"), {
      target: { value: "Near Adyar signal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm service request" }));

    await waitFor(() => {
      expect(screen.getByText(/Service request confirmed \(RG-/)).toBeInTheDocument();
    });
    const savedBookings = readServiceBookings();
    expect(savedBookings).toHaveLength(1);
    expect(savedBookings[0]).toMatchObject({
      partId: "front_brake",
      partName: "Front Brake",
      urgency: "stop",
      serviceType: "doorstep",
      doorstepPickup: true,
      notes: "Near Adyar signal",
    });

    // 4. Unmounting removes the window listener cleanly (no leaked handler)
    unmount();
    clearFamilyAlerts();
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: window.location.origin,
          source: window,
          data: {
            type: "rideguard:family",
            part: "headlight",
            name: "Headlight",
            status: "warn",
            issue: "Flickering beam",
            action: "Check wiring",
            urgency: "soon",
          },
        }),
      );
    });
    expect(readFamilyAlerts()).toHaveLength(0);
  });
});
