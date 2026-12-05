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
  acknowledgeSecurityEvent,
  disableParkingMode,
  enableParkingMode,
  evaluateParkingMovement,
  readParkingModeState,
  readSecurityEvents,
  resetParkingModeForTests,
  resolveSecurityEvent,
  updateMovementThreshold,
} from "@/lib/safety/antiTheft";
import {
  acknowledgeFamilyAlert,
  clearSafetyFamilyAlerts,
  dismissFamilyAlert,
  readSafetyFamilyAlerts,
} from "@/lib/safety/familyAlerts";
import {
  clearGeofenceForTests,
  enableGeofence,
  evaluateGeofence,
  readGeofenceConfig,
  updateGeofenceRadius,
} from "@/lib/safety/geofence";
import type { GeolocationLike, GeolocationPositionLike, GpsFix } from "@/lib/safety/location";
import {
  evaluateSpeedSample,
  mpsToKmh,
  readSpeedMonitorState,
  resetSpeedMonitorForTests,
  updateSpeedThreshold,
} from "@/lib/safety/speedMonitor";
import {
  assessVehicleMotion,
  canAccessEmergencySos,
  canPerformParkFirstAction,
} from "@/lib/safety/vehicleSafety";
import { Route as FamilyRoute } from "@/routes/family";
import { Route as SecurityRoute } from "@/routes/security";
import { Route as SosRoute } from "@/routes/sos";
import { Route as TrackingRoute } from "@/routes/tracking";

function makeFix(overrides: Partial<GpsFix> = {}): GpsFix {
  const now = overrides.timestamp ?? Date.now();
  const speedMps = overrides.speedMps !== undefined ? overrides.speedMps : 0;
  return {
    latitude: 13.08268,
    longitude: 80.270718,
    accuracy: 10,
    speedMps,
    speedKmh: speedMps !== null ? mpsToKmh(speedMps) : null,
    heading: 0,
    timestamp: now,
    source: "browser-gps",
    ...overrides,
  };
}

function renderPhase3Route(path: "/security" | "/tracking" | "/family" | "/sos") {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Home</div> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/security",
      component: SecurityRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/tracking",
      component: TrackingRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/family",
      component: FamilyRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/sos",
      component: SosRoute.options.component!,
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
  ];

  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient() },
  });

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function createMockGeo(initialLat = 13.08268, initialLon = 80.270718, initialSpeed = 0) {
  let nextId = 1;
  const watchers = new Map<number, (pos: GeolocationPositionLike) => void>();

  const geo: GeolocationLike = {
    getCurrentPosition: vi.fn((success) => {
      success({
        coords: {
          latitude: initialLat,
          longitude: initialLon,
          accuracy: 8,
          speed: initialSpeed,
          heading: 0,
        },
        timestamp: Date.now(),
      });
    }),
    watchPosition: vi.fn((success) => {
      const id = nextId++;
      watchers.set(id, success);
      return id;
    }),
    clearWatch: vi.fn((id) => {
      watchers.delete(id);
    }),
  };

  Object.defineProperty(window.navigator, "geolocation", {
    configurable: true,
    writable: true,
    value: geo,
  });

  return {
    geo,
    emit(lat: number, lon: number, accuracy = 8, speed: number | null = 0) {
      for (const cb of watchers.values()) {
        cb({
          coords: { latitude: lat, longitude: lon, accuracy, speed, heading: 0 },
          timestamp: Date.now(),
        });
      }
    },
  };
}

describe("Phase 3: Anti-Theft Intelligence & Smart Riding Safety", () => {
  const originalGeo = window.navigator.geolocation;

  beforeEach(() => {
    window.localStorage.clear();
    resetParkingModeForTests();
    clearGeofenceForTests();
    resetSpeedMonitorForTests();
    clearSafetyFamilyAlerts();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      writable: true,
      value: originalGeo,
    });
  });

  it("activates and deactivates Smart Parking Mode and persists across reloads", () => {
    const parkFix = makeFix({ latitude: 13.08268, longitude: 80.270718, accuracy: 9 });
    const armed = enableParkingMode(parkFix, 50);

    expect(armed.enabled).toBe(true);
    expect(armed.securityState).toBe("ARMED");
    expect(armed.referenceLocation?.latitude).toBeCloseTo(13.08268, 5);
    expect(armed.movementThresholdMeters).toBe(50);

    // Simulates full page reload reading localStorage
    const persisted = readParkingModeState();
    expect(persisted.enabled).toBe(true);
    expect(persisted.securityState).toBe("ARMED");
    expect(persisted.referenceLocation).toEqual(parkFix);

    updateMovementThreshold(100);
    expect(readParkingModeState().movementThresholdMeters).toBe(100);

    const disarmed = disableParkingMode();
    expect(disarmed.enabled).toBe(false);
    expect(disarmed.securityState).toBe("DISARMED");
    expect(readParkingModeState().enabled).toBe(false);
  });

  it("filters coarse GPS accuracy to prevent false movement alerts and suppresses duplicate alerts", () => {
    const ref = makeFix({ latitude: 13.08268, longitude: 80.270718, accuracy: 10 });
    enableParkingMode(ref, 50);

    // ~150 m away, but accuracy is ±140 m -> coarse GPS must NOT trigger an alert
    const coarseFar = makeFix({
      latitude: 13.08405,
      longitude: 80.270718,
      accuracy: 140,
      timestamp: ref.timestamp + 5_000,
    });
    const coarseEval = evaluateParkingMovement(coarseFar);
    expect(coarseEval.triggeredEvent).toBeNull();
    expect(coarseEval.state.securityState).toBe("WARNING");
    expect(coarseEval.state.accuracyWarning).toMatch(/too coarse/i);
    expect(readSecurityEvents().some((e) => e.type === "suspicious-movement")).toBe(false);

    // ~180 m away with sharp ±8 m GPS accuracy -> triggers ONE suspicious-movement event + Family alert
    const movedSharp1 = makeFix({
      latitude: 13.0843,
      longitude: 80.270718,
      accuracy: 8,
      timestamp: ref.timestamp + 10_000,
    });
    const eval1 = evaluateParkingMovement(movedSharp1);
    expect(eval1.triggeredEvent?.type).toBe("suspicious-movement");
    expect(eval1.state.securityState).toBe("ALERT");
    expect(eval1.state.incidentActive).toBe(true);

    // Subsequent moved readings during the SAME incident do NOT duplicate alerts
    const movedSharp2 = makeFix({
      latitude: 13.0846,
      longitude: 80.270718,
      accuracy: 8,
      timestamp: ref.timestamp + 15_000,
    });
    const eval2 = evaluateParkingMovement(movedSharp2);
    expect(eval2.triggeredEvent).toBeNull();

    const movEvents = readSecurityEvents().filter((e) => e.type === "suspicious-movement");
    expect(movEvents).toHaveLength(1);

    // Family local demo alert created cleanly and linked
    const familyAlerts = readSafetyFamilyAlerts().filter((a) => a.kind === "security");
    expect(familyAlerts).toHaveLength(1);
    expect(familyAlerts[0]?.isLocalDemo).toBe(true);
    expect(familyAlerts[0]?.securityEventId).toBe(movEvents[0]?.id);

    // Acknowledge and resolve event resets ARMED state
    acknowledgeSecurityEvent(movEvents[0]!.id);
    expect(readSecurityEvents().find((e) => e.id === movEvents[0]!.id)?.status).toBe(
      "acknowledged",
    );
    resolveSecurityEvent(movEvents[0]!.id);
    expect(readParkingModeState().securityState).toBe("ARMED");
    expect(readParkingModeState().incidentActive).toBe(false);
  });

  it("monitors configurable geofence radii, entry/exit transitions, uncertain GPS, and persistence", () => {
    const center = makeFix({ latitude: 13.08268, longitude: 80.270718, accuracy: 10 });
    enableGeofence(center, 100);
    updateGeofenceRadius(250);
    expect(readGeofenceConfig().radiusMeters).toBe(250);

    // Coarse GPS fix -> insideState = uncertain, zero exit alert
    const uncertainFix = makeFix({
      latitude: 13.086,
      longitude: 80.270718,
      accuracy: 350,
      timestamp: center.timestamp + 3_000,
    });
    const uncertainEval = evaluateGeofence(uncertainFix);
    expect(uncertainEval.insideState).toBe("uncertain");
    expect(uncertainEval.alertCreated).toBe(false);

    // ~400 m away with ±10 m accuracy -> OUTSIDE & exit transition alert
    const outside1 = makeFix({
      latitude: 13.0863,
      longitude: 80.270718,
      accuracy: 10,
      timestamp: center.timestamp + 8_000,
    });
    const exitEval = evaluateGeofence(outside1);
    expect(exitEval.insideState).toBe("outside");
    expect(exitEval.transition).toBe("exit");
    expect(exitEval.alertCreated).toBe(true);

    // Staying outside suppresses duplicate exit alert
    const outside2 = makeFix({
      latitude: 13.0865,
      longitude: 80.270718,
      accuracy: 10,
      timestamp: center.timestamp + 12_000,
    });
    const stillOutsideEval = evaluateGeofence(outside2);
    expect(stillOutsideEval.insideState).toBe("outside");
    expect(stillOutsideEval.alertCreated).toBe(false);

    // Returning inside logs enter and resets alertActiveForCurrentExit
    const backInside = makeFix({
      latitude: 13.0828,
      longitude: 80.270718,
      accuracy: 10,
      timestamp: center.timestamp + 20_000,
    });
    const enterEval = evaluateGeofence(backInside);
    expect(enterEval.insideState).toBe("inside");
    expect(enterEval.transition).toBe("enter");
    expect(readGeofenceConfig().lastState).toBe("inside");
  });

  it("converts GPS speed, warns once per speeding episode, resets below limit, and keeps null speed as UNKNOWN", () => {
    expect(mpsToKmh(10)).toBe(36);
    updateSpeedThreshold(30);

    // Null speed -> UNKNOWN (never fabricated or assumed parked/0)
    const noSpeedFix = makeFix({ speedMps: null, speedKmh: null });
    const unknownEval = evaluateSpeedSample(noSpeedFix);
    expect(unknownEval.state.status).toBe("UNKNOWN");
    expect(unknownEval.state.currentSpeedKmh).toBeNull();
    expect(unknownEval.warningTriggered).toBe(false);

    // Exceeds 30 km/h (10 m/s = 36 km/h) -> triggers warning once
    const fast1 = makeFix({ speedMps: 10, accuracy: 8 });
    const warn1 = evaluateSpeedSample(fast1);
    expect(warn1.state.status).toBe("WARNING");
    expect(warn1.state.currentSpeedKmh).toBe(36);
    expect(warn1.warningTriggered).toBe(true);

    // Still speeding -> suppressed duplicate warning event
    const fast2 = makeFix({ speedMps: 11, accuracy: 8, timestamp: fast1.timestamp + 2_000 });
    const warn2 = evaluateSpeedSample(fast2);
    expect(warn2.state.status).toBe("WARNING");
    expect(warn2.warningTriggered).toBe(false);

    // Back below threshold -> NORMAL & warningActive reset
    const slow = makeFix({ speedMps: 5, accuracy: 8, timestamp: fast1.timestamp + 5_000 });
    const normalEval = evaluateSpeedSample(slow);
    expect(normalEval.state.status).toBe("NORMAL");
    expect(normalEval.state.currentSpeedKmh).toBe(18);
    expect(readSpeedMonitorState().warningActive).toBe(false);
  });

  it("enforces Park-First safety restrictions (PARKED allowed, MOVING & UNKNOWN blocked) while keeping SOS always accessible", () => {
    const parkedFix = makeFix({ speedMps: 0.2, accuracy: 8 });
    const parkedAssess = assessVehicleMotion(parkedFix, { isLive: true, now: parkedFix.timestamp });
    expect(parkedAssess.motionState).toBe("PARKED");
    expect(canPerformParkFirstAction(parkedAssess, "Reset thresholds").allowed).toBe(true);

    const movingFix = makeFix({ speedMps: 4.5, accuracy: 8 }); // 16.2 km/h
    const movingAssess = assessVehicleMotion(movingFix, { isLive: true, now: movingFix.timestamp });
    expect(movingAssess.motionState).toBe("MOVING");
    const movingDecision = canPerformParkFirstAction(movingAssess, "Reset thresholds");
    expect(movingDecision.allowed).toBe(false);
    expect(movingDecision.reason).toMatch(/moving/i);
    expect(canAccessEmergencySos(movingAssess).allowed).toBe(true);

    const unknownFix = makeFix({ speedMps: null, speedKmh: null, accuracy: 8 });
    const unknownAssess = assessVehicleMotion(unknownFix, { isLive: true, now: unknownFix.timestamp });
    expect(unknownAssess.motionState).toBe("UNKNOWN");
    const unknownDecision = canPerformParkFirstAction(unknownAssess, "Reset thresholds");
    expect(unknownDecision.allowed).toBe(false);
    expect(unknownDecision.reason).toMatch(/UNKNOWN/i);
    expect(canAccessEmergencySos(unknownAssess).allowed).toBe(true);
  });

  it("renders /security dashboard, /family local demo security alerts, acknowledgement and dismissal", async () => {
    const mockGeo = createMockGeo(13.08268, 80.270718, 0);
    renderPhase3Route("/security");

    expect(await screen.findByTestId("security-antitheft-state")).toHaveTextContent("DISARMED");
    // Initially speed is UNKNOWN -> Park-First controls must be locked
    expect(screen.getByTestId("vehicle-motion-state")).toHaveTextContent("UNKNOWN");
    expect(screen.getByTestId("park-first-block-reason")).toBeInTheDocument();
    expect(screen.getByTestId("security-sos-link")).toHaveAttribute("href", "/sos");

    // Start live GPS with speed = 0 (confirmed PARKED) -> unlocks Park-First threshold buttons
    fireEvent.click(screen.getByRole("button", { name: /Start Live GPS Monitor/i }));
    act(() => {
      mockGeo.emit(13.08268, 80.270718, 8, 0);
    });
    await waitFor(() => {
      expect(screen.getByTestId("vehicle-motion-state")).toHaveTextContent("PARKED");
    });

    // Enable Parking Mode
    fireEvent.click(screen.getByRole("button", { name: /Enable Parking Mode/i }));
    await waitFor(() => {
      expect(screen.getByTestId("parking-mode-status")).toHaveTextContent("Enabled");
      expect(screen.getByTestId("security-antitheft-state")).toHaveTextContent("ARMED");
    });

    // Simulate suspicious movement ~180 m away while armed
    act(() => {
      mockGeo.emit(13.0843, 80.270718, 8, 4);
    });
    await waitFor(() => {
      expect(screen.getByTestId("security-antitheft-state")).toHaveTextContent("ALERT");
      expect(screen.getByTestId("security-alert-banner")).toBeInTheDocument();
    });

    // Check /family dashboard displays the Local Demo security alert with acknowledge + dismiss
    cleanup();
    renderPhase3Route("/family");
    expect((await screen.findAllByText(/Local Demo/i)).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Security Alert/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Acknowledge/i }));
    await waitFor(() => {
      expect(screen.getByText(/Acknowledged at/i)).toBeInTheDocument();
    });

    const secAlert = readSafetyFamilyAlerts()[0]!;
    dismissFamilyAlert(secAlert.id);
    expect(readSafetyFamilyAlerts()).toHaveLength(0);
    void acknowledgeFamilyAlert;
  });
});
