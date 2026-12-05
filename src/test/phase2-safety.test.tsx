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
import {
  acknowledgeFamilyAlert,
  clearSafetyFamilyAlerts,
  createSosFamilyAlert,
  dismissFamilyAlert,
  readSafetyFamilyAlerts,
} from "@/lib/safety/familyAlerts";
import {
  requestCurrentPosition,
  startLocationWatch,
  type GeolocationErrorLike,
  type GeolocationLike,
  type GeolocationPositionLike,
} from "@/lib/safety/location";
import {
  activateSosEmergency,
  clearSosRecords,
  getLatestSosRecord,
  readSosRecords,
} from "@/lib/safety/sos";
import { SCOOTER_CONDITION_STORAGE_KEY } from "@/lib/scooter/parts";
import { Route as FamilyRoute } from "@/routes/family";
import { Route as SosRoute } from "@/routes/sos";
import { Route as TrackingRoute } from "@/routes/tracking";

function renderSafetyRoute(path: "/tracking" | "/sos" | "/family") {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Home</div> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/tracking",
      component: TrackingRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/sos",
      component: SosRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/family",
      component: FamilyRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/cameras",
      component: () => <div>Cameras</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/nearby",
      component: () => <div>Nearby</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/security",
      component: () => <div>Security</div>,
    }),
  ];

  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient() },
  });

  const rendered = render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { router, ...rendered };
}

function createMockGeolocation() {
  let nextWatchId = 101;
  const watchers = new Map<
    number,
    {
      success: (pos: GeolocationPositionLike) => void;
      error?: (err: GeolocationErrorLike) => void;
    }
  >();

  const clearWatch = vi.fn((id: number) => {
    watchers.delete(id);
  });

  const getCurrentPosition = vi.fn(
    (
      success: (pos: GeolocationPositionLike) => void,
      error?: (err: GeolocationErrorLike) => void,
    ) => {
      void error;
      success({
        coords: {
          latitude: 13.08268,
          longitude: 80.270718,
          accuracy: 14,
          speed: 6.5,
          heading: 90,
        },
        timestamp: 1700000000000,
      });
    },
  );

  const watchPosition = vi.fn(
    (
      success: (pos: GeolocationPositionLike) => void,
      error?: (err: GeolocationErrorLike) => void,
    ) => {
      const id = nextWatchId++;
      if (error) {
        watchers.set(id, { success, error });
      } else {
        watchers.set(id, { success });
      }
      return id;
    },
  );

  const geo: GeolocationLike = {
    getCurrentPosition,
    watchPosition,
    clearWatch,
  };

  return {
    geo,
    getCurrentPosition,
    watchPosition,
    clearWatch,
    emitWatchFix(lat: number, lon: number, accuracy = 12, speed: number | null = 5) {
      for (const w of watchers.values()) {
        w.success({
          coords: { latitude: lat, longitude: lon, accuracy, speed, heading: 0 },
          timestamp: Date.now(),
        });
      }
    },
    emitWatchError(code: number, message = "Watch error") {
      for (const w of watchers.values()) {
        w.error?.({ code, message });
      }
    },
    activeWatchCount: () => watchers.size,
  };
}

function installNavigatorGeolocation(geo: GeolocationLike | undefined) {
  Object.defineProperty(window.navigator, "geolocation", {
    configurable: true,
    writable: true,
    value: geo,
  });
}

function createMockPermissions(initialState: PermissionState = "prompt") {
  let state: PermissionState = initialState;
  const listeners = new Set<() => void>();
  const statusObj = {
    get state() {
      return state;
    },
    onchange: null as ((this: PermissionStatus, ev: Event) => unknown) | null,
    addEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === "change") listeners.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === "change") listeners.delete(cb);
    }),
  };

  const permissions = {
    query: vi.fn().mockResolvedValue(statusObj),
  };

  Object.defineProperty(window.navigator, "permissions", {
    configurable: true,
    writable: true,
    value: permissions,
  });

  return {
    setState(next: PermissionState) {
      state = next;
      for (const cb of listeners) cb();
      if (typeof statusObj.onchange === "function") {
        statusObj.onchange.call(statusObj as unknown as PermissionStatus, new Event("change"));
      }
    },
  };
}

describe("Phase 2: GPS tracking, SOS emergency intelligence, and Family safety integration", () => {
  const originalGeo = window.navigator.geolocation;
  const originalPermissions = window.navigator.permissions;

  beforeEach(() => {
    window.localStorage.clear();
    clearSafetyFamilyAlerts();
    clearSosRecords();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    window.localStorage.clear();
    installNavigatorGeolocation(originalGeo);
    Object.defineProperty(window.navigator, "permissions", {
      configurable: true,
      writable: true,
      value: originalPermissions,
    });
    vi.unstubAllGlobals();
  });

  describe("GPS service & /tracking page", () => {
    it("handles permission granted, denied, location unavailable, and timeout errors in location service", async () => {
      const grantedGeo = createMockGeolocation();
      const okRes = await requestCurrentPosition({ geolocation: grantedGeo.geo });
      expect(okRes.permission).toBe("granted");
      expect(okRes.error).toBeNull();
      expect(okRes.fix).toMatchObject({
        latitude: 13.08268,
        longitude: 80.270718,
        accuracy: 14,
        speedKmh: 23.4,
        source: "browser-gps",
      });

      const deniedGeo: GeolocationLike = {
        getCurrentPosition: (_s, err) => err?.({ code: 1, message: "Denied" }),
        watchPosition: () => 1,
        clearWatch: () => {},
      };
      const deniedRes = await requestCurrentPosition({ geolocation: deniedGeo });
      expect(deniedRes.fix).toBeNull();
      expect(deniedRes.permission).toBe("denied");
      expect(deniedRes.error?.code).toBe("permission-denied");

      const unavailableGeo: GeolocationLike = {
        getCurrentPosition: (_s, err) => err?.({ code: 2, message: "Unavailable" }),
        watchPosition: () => 1,
        clearWatch: () => {},
      };
      const unavailableRes = await requestCurrentPosition({ geolocation: unavailableGeo });
      expect(unavailableRes.fix).toBeNull();
      expect(unavailableRes.error?.code).toBe("position-unavailable");

      const timeoutGeo: GeolocationLike = {
        getCurrentPosition: (_s, err) => err?.({ code: 3, message: "Timed out" }),
        watchPosition: () => 1,
        clearWatch: () => {},
      };
      const timeoutRes = await requestCurrentPosition({ geolocation: timeoutGeo });
      expect(timeoutRes.fix).toBeNull();
      expect(timeoutRes.error?.code).toBe("timeout");

      const unsupportedRes = await requestCurrentPosition({ geolocation: null });
      expect(unsupportedRes.fix).toBeNull();
      expect(unsupportedRes.permission).toBe("unavailable");
      expect(unsupportedRes.error?.code).toBe("unsupported");
    });

    it("starts and stops live tracking on /tracking and clears watchPosition on stop and unmount", async () => {
      const mock = createMockGeolocation();
      installNavigatorGeolocation(mock.geo);

      const { unmount } = renderSafetyRoute("/tracking");

      expect(await screen.findByTestId("gps-connection-status")).toHaveTextContent("INACTIVE");
      expect(screen.getByTestId("gps-map-empty")).toBeInTheDocument();
      // Must NOT auto-request GPS without user click
      expect(mock.watchPosition).not.toHaveBeenCalled();
      expect(mock.getCurrentPosition).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: /Start Tracking/i }));
      expect(mock.watchPosition).toHaveBeenCalledTimes(1);
      expect(mock.activeWatchCount()).toBe(1);

      act(() => {
        mock.emitWatchFix(13.08268, 80.270718, 11, 8.2);
      });

      await waitFor(() => {
        expect(screen.getByTestId("gps-connection-status")).toHaveTextContent("ACTIVE");
      });
      expect(screen.getByTestId("gps-latitude")).toHaveTextContent("13.082680");
      expect(screen.getByTestId("gps-longitude")).toHaveTextContent("80.270718");
      expect(screen.getByTestId("gps-accuracy")).toHaveTextContent("11 m");
      expect(screen.getByTestId("gps-speed")).toHaveTextContent("30 km/h");
      expect(screen.getByTestId("gps-map-active")).toBeInTheDocument();

      // New GPS reading updates marker and coordinates
      act(() => {
        mock.emitWatchFix(13.0901, 80.2799, 8, 10);
      });
      expect(screen.getByTestId("gps-latitude")).toHaveTextContent("13.090100");
      expect(screen.getByTestId("gps-longitude")).toHaveTextContent("80.279900");

      // Stop tracking calls clearWatch and switches to INACTIVE
      fireEvent.click(screen.getByRole("button", { name: /Stop Tracking/i }));
      expect(mock.clearWatch).toHaveBeenCalledTimes(1);
      expect(mock.activeWatchCount()).toBe(0);
      expect(screen.getByTestId("gps-connection-status")).toHaveTextContent("INACTIVE");

      // Restart and unmount -> watcher MUST be cleaned up on unmount
      fireEvent.click(screen.getByRole("button", { name: /Start Tracking/i }));
      expect(mock.activeWatchCount()).toBe(1);
      unmount();
      expect(mock.clearWatch).toHaveBeenCalledTimes(2);
      expect(mock.activeWatchCount()).toBe(0);
    });

    it("renders UNAVAILABLE state cleanly when navigator.geolocation is missing", async () => {
      installNavigatorGeolocation(undefined);

      renderSafetyRoute("/tracking");

      expect(await screen.findByTestId("gps-connection-status")).toHaveTextContent("UNAVAILABLE");
      expect(screen.getByText(/Browser GPS unavailable/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Start Tracking/i })).toBeDisabled();
    });

    it("cleans up watch handle idempotently via startLocationWatch", () => {
      const mock = createMockGeolocation();
      const handle = startLocationWatch(
        { onFix: vi.fn(), onError: vi.fn() },
        { geolocation: mock.geo },
      );
      expect(handle.watchId).toBe(101);
      handle.stop();
      handle.stop();
      expect(mock.clearWatch).toHaveBeenCalledTimes(1);
      expect(mock.clearWatch).toHaveBeenCalledWith(101);
    });

    it("clears stale permission-denied error when Permissions API changes to granted without temporary diagnostics footer", async () => {
      const mockPerms = createMockPermissions("denied");
      const mockGeo = createMockGeolocation();
      mockGeo.getCurrentPosition.mockImplementationOnce((_s, err) =>
        err?.({ code: 1, message: "User denied Geolocation" }),
      );
      installNavigatorGeolocation(mockGeo.geo);

      renderSafetyRoute("/tracking");

      expect(await screen.findByTestId("gps-connection-status")).toBeInTheDocument();
      expect(screen.queryByTestId("gps-diagnostics-panel")).toBeNull();
      expect(screen.queryByTestId("gps-updated-at")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: /Check GPS/i }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("permission-denied · getCurrentPosition");
      expect(alert).toHaveTextContent("Native code 1: User denied Geolocation");

      // User grants location permission in browser settings -> PermissionStatus emits change
      act(() => {
        mockPerms.setState("granted");
      });

      await waitFor(() => {
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      });
      expect(screen.getByTestId("gps-permission")).toHaveTextContent("Granted");
      expect(screen.getByTestId("gps-connection-status")).toHaveTextContent("INACTIVE");

      // Subsequent GPS check succeeds with real coordinates
      fireEvent.click(screen.getByRole("button", { name: /Check GPS/i }));
      await waitFor(() => {
        expect(screen.getByTestId("gps-connection-status")).toHaveTextContent("ACTIVE");
      });
      expect(screen.getByTestId("gps-latitude")).toHaveTextContent("13.082680");
    });

    it("identifies Permissions-Policy block and preserves watchPosition native error details even when Permissions API says granted", async () => {
      createMockPermissions("granted");
      const mockGeo = createMockGeolocation();
      installNavigatorGeolocation(mockGeo.geo);

      renderSafetyRoute("/tracking");
      await screen.findByTestId("gps-connection-status");

      fireEvent.click(screen.getByRole("button", { name: /Start Tracking/i }));

      act(() => {
        mockGeo.emitWatchError(
          1,
          "Geolocation has been disabled in this document by permissions policy.",
        );
      });

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("policy-blocked · watchPosition");
      expect(alert).toHaveTextContent(
        "Native code 1: Geolocation has been disabled in this document by permissions policy.",
      );
      expect(screen.getByTestId("gps-permission")).toHaveTextContent("Granted");
    });
  });

  describe("Smart SOS Emergency workflow (/sos)", () => {
    it("supports 5-second countdown and cancellation without creating an SOS record", async () => {
      vi.useFakeTimers();
      renderSafetyRoute("/sos");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      const sosBtn = screen.getByRole("button", { name: /SOS/i });
      fireEvent.click(sosBtn);

      expect(screen.getByTestId("sos-status-badge")).toHaveTextContent("COUNTDOWN");
      expect(screen.getByTestId("sos-countdown-value")).toHaveTextContent("5");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(screen.getByTestId("sos-countdown-value")).toHaveTextContent("3");

      // Cancel before reaching 0
      fireEvent.click(screen.getByRole("button", { name: "Cancel SOS" }));
      expect(screen.getByTestId("sos-status-badge")).toHaveTextContent("CANCELLED");
      expect(readSosRecords()).toHaveLength(0);
      expect(readSafetyFamilyAlerts()).toHaveLength(0);
    });

    it("activates SOS after countdown with GPS and 17-part health summary without auto-calling 112", async () => {
      vi.useFakeTimers();
      window.localStorage.setItem(
        SCOOTER_CONDITION_STORAGE_KEY,
        JSON.stringify({ brakeFront: "fault" }),
      );

      const mock = createMockGeolocation();
      installNavigatorGeolocation(mock.geo);

      renderSafetyRoute("/sos");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      fireEvent.click(screen.getByRole("button", { name: /SOS/i }));

      for (let i = 0; i < 5; i++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }

      expect(screen.getByTestId("sos-status-badge")).toHaveTextContent("ACTIVE");
      expect(screen.getByTestId("sos-active-banner")).toBeInTheDocument();
      expect(screen.getByTestId("sos-location-status")).toHaveTextContent("Live");
      expect(screen.getByTestId("sos-coords")).toHaveTextContent("13.082680, 80.270718");

      // Manual tel:112 link exists
      const callLinks = screen.getAllByRole("link", { name: /Call 112 now/i });
      expect(callLinks[0]).toHaveAttribute("href", "tel:112");

      // Consistent SOS record + Family alert created
      const latestSos = getLatestSosRecord();
      expect(latestSos).not.toBeNull();
      expect(latestSos?.status).toBe("active");
      expect(latestSos?.locationStatus).toBe("live");
      expect(latestSos?.healthSummary.faults).toBeGreaterThanOrEqual(1);

      const familyAlerts = readSafetyFamilyAlerts();
      expect(familyAlerts).toHaveLength(1);
      expect(familyAlerts[0]?.kind).toBe("sos");
      expect(familyAlerts[0]?.sosRecordId).toBe(latestSos?.id);

      // Prepare family message opens formatted message preview
      fireEvent.click(screen.getByRole("button", { name: /Prepare family message/i }));
      expect(screen.getByTestId("sos-family-message-preview")).toHaveTextContent(
        "13.082680, 80.270718",
      );
    });

    it("activates SOS gracefully when GPS location is missing or denied", async () => {
      vi.useFakeTimers();
      installNavigatorGeolocation({
        getCurrentPosition: (_s, err) => err?.({ code: 1, message: "User denied GPS" }),
        watchPosition: () => 1,
        clearWatch: () => {},
      });

      renderSafetyRoute("/sos");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      fireEvent.click(screen.getByRole("button", { name: /SOS/i }));
      for (let i = 0; i < 5; i++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }

      expect(screen.getByTestId("sos-status-badge")).toHaveTextContent("ACTIVE");
      expect(screen.getByTestId("sos-location-status")).toHaveTextContent("Unavailable");
      expect(screen.getByTestId("sos-coords")).toHaveTextContent("Unavailable");

      const latest = getLatestSosRecord();
      expect(latest?.location).toBeNull();
      expect(latest?.locationStatus).toBe("unavailable");
      expect(latest?.permissionStatus).toBe("denied");
    });
  });

  describe("Family Safety Integration & Cross-Page Consistency (/family <-> /sos)", () => {
    it("creates, lists, acknowledges, and dismisses alerts while keeping /sos and /family consistent", async () => {
      const sosRecord = activateSosEmergency({
        locationStatus: "live",
        location: {
          latitude: 13.0418,
          longitude: 80.2341,
          accuracy: 15,
          speedMps: null,
          speedKmh: null,
          heading: null,
          timestamp: Date.now(),
          source: "browser-gps",
        },
        locationError: null,
        permissionStatus: "granted",
      });

      // Second standalone alert test via service
      const extraAlert = createSosFamilyAlert({
        sosRecordId: "SOS-EXTRA",
        activatedAt: Date.now(),
        locationStatus: "unavailable",
        location: null,
        locationError: "GPS timeout",
        healthSummary: sosRecord.healthSummary,
      });

      renderSafetyRoute("/family");

      await waitFor(() => {
        expect(screen.getByTestId("family-sos-status")).toHaveTextContent("SOS ACTIVE");
      });
      expect(screen.getByTestId("family-location-status")).toHaveTextContent("LIVE");
      expect(screen.getByTestId("family-gps-coords")).toHaveTextContent("13.041800, 80.234100");
      expect(screen.getByText(/Safety & health alerts \(2\)/i)).toBeInTheDocument();

      // Acknowledge first alert in UI
      const ackButtons = screen.getAllByRole("button", { name: /^Acknowledge$/i });
      fireEvent.click(ackButtons[0]!);
      await waitFor(() => {
        expect(screen.getByText(/Acknowledged at/i)).toBeInTheDocument();
      });
      expect(readSafetyFamilyAlerts()[0]?.acknowledgedAt).not.toBeNull();

      // Dismiss alert in UI
      const dismissButtons = screen.getAllByRole("button", { name: /Dismiss Emergency SOS alert/i });
      fireEvent.click(dismissButtons[0]!);
      await waitFor(() => {
        expect(screen.getByText(/Safety & health alerts \(1\)/i)).toBeInTheDocument();
      });

      // Resolving SOS from /family updates underlying SosRecord read by /sos
      fireEvent.click(screen.getByRole("button", { name: /Mark SOS resolved/i }));
      expect(await screen.findByTestId("family-sos-status")).toHaveTextContent("SOS RESOLVED");
      expect(getLatestSosRecord()?.status).toBe("resolved");

      // Direct service acknowledge & dismiss verification
      const remaining = readSafetyFamilyAlerts();
      const targetId = remaining[0]?.id ?? extraAlert.id;
      act(() => {
        const afterAck = acknowledgeFamilyAlert(targetId);
        expect(afterAck[0]?.acknowledgedAt).not.toBeNull();
      });
      act(() => {
        const afterDismiss = dismissFamilyAlert(targetId);
        expect(afterDismiss).toHaveLength(0);
      });
    });
  });
});
