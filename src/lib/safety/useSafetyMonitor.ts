import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acknowledgeSecurityEvent,
  clearSecurityEvents,
  defaultParkingModeState,
  disableParkingMode,
  enableParkingMode,
  evaluateParkingMovement,
  readParkingModeState,
  readSecurityEvents,
  resolveSecurityEvent,
  updateMovementThreshold,
  type ParkingModeState,
  type SecurityEvent,
} from "./antiTheft";
import {
  readSafetyFamilyAlerts,
  SAFETY_UPDATED_EVENT,
  type SafetyFamilyAlert,
} from "./familyAlerts";
import {
  defaultGeofenceConfig,
  disableGeofence,
  enableGeofence,
  evaluateGeofence,
  readGeofenceConfig,
  updateGeofenceRadius,
  type GeofenceConfig,
} from "./geofence";
import type { GeolocationLike, GpsFix } from "./location";
import {
  defaultSpeedMonitorState,
  evaluateSpeedSample,
  readSpeedMonitorState,
  updateSpeedThreshold,
  type SpeedMonitorState,
} from "./speedMonitor";
import { useBrowserGps, type UseBrowserGpsResult } from "./useBrowserGps";
import { assessVehicleMotion, type VehicleSafetyAssessment } from "./vehicleSafety";

export interface UseSafetyMonitorResult {
  gps: UseBrowserGpsResult;
  hydrated: boolean;
  parking: ParkingModeState;
  geofence: GeofenceConfig;
  speed: SpeedMonitorState;
  events: SecurityEvent[];
  familyAlerts: SafetyFamilyAlert[];
  motionAssessment: VehicleSafetyAssessment;
  armParking: (thresholdMeters?: number) => Promise<{ ok: boolean; reason?: string }>;
  disarmParking: () => void;
  setMovementThreshold: (thresholdMeters: number) => void;
  armGeofence: (radiusMeters?: number) => Promise<{ ok: boolean; reason?: string }>;
  disarmGeofence: () => void;
  setGeofenceRadius: (radiusMeters: number) => void;
  setSpeedThreshold: (thresholdKmh: number) => void;
  ackEvent: (eventId: string) => void;
  resolveEvent: (eventId: string) => void;
  clearEvents: () => void;
  refreshSafety: () => void;
}

export function useSafetyMonitor(options?: {
  geolocation?: GeolocationLike | null;
  loadSavedOnMount?: boolean;
}): UseSafetyMonitorResult {
  const gps = useBrowserGps(options);

  const [hydrated, setHydrated] = useState(false);
  const [parking, setParking] = useState<ParkingModeState>(defaultParkingModeState);
  const [geofence, setGeofence] = useState<GeofenceConfig>(defaultGeofenceConfig);
  const [speed, setSpeed] = useState<SpeedMonitorState>(defaultSpeedMonitorState);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [familyAlerts, setFamilyAlerts] = useState<SafetyFamilyAlert[]>([]);

  const lastEvaluatedFixKeyRef = useRef<string | null>(null);

  const refreshSafety = useCallback(() => {
    setParking(readParkingModeState());
    setGeofence(readGeofenceConfig());
    setSpeed(readSpeedMonitorState());
    setEvents(readSecurityEvents());
    setFamilyAlerts(readSafetyFamilyAlerts());
  }, []);

  useEffect(() => {
    setHydrated(true);
    refreshSafety();

    const handleUpdated = () => refreshSafety();
    window.addEventListener(SAFETY_UPDATED_EVENT, handleUpdated);
    window.addEventListener("storage", handleUpdated);
    return () => {
      window.removeEventListener(SAFETY_UPDATED_EVENT, handleUpdated);
      window.removeEventListener("storage", handleUpdated);
    };
  }, [refreshSafety]);

  // Evaluate incoming live GPS fixes exactly once per fix sample
  useEffect(() => {
    if (!hydrated || !gps.isLive || !gps.fix) return;

    const f = gps.fix;
    const key = `${f.timestamp}:${f.latitude.toFixed(7)}:${f.longitude.toFixed(7)}:${f.accuracy}:${f.speedMps ?? "null"}`;
    if (lastEvaluatedFixKeyRef.current === key) return;
    lastEvaluatedFixKeyRef.current = key;

    evaluateParkingMovement(f);
    evaluateGeofence(f);
    evaluateSpeedSample(f);
    refreshSafety();
  }, [gps.fix, gps.isLive, hydrated, refreshSafety]);

  const motionAssessment = useMemo(
    () => assessVehicleMotion(gps.fix, { isLive: gps.isLive }),
    [gps.fix, gps.isLive],
  );

  const resolveCurrentOrFreshFix = useCallback(async (): Promise<GpsFix | null> => {
    if (gps.isLive && gps.fix) {
      return gps.fix;
    }
    return await gps.requestSingleFix();
  }, [gps]);

  const armParking = useCallback(
    async (thresholdMeters?: number): Promise<{ ok: boolean; reason?: string }> => {
      const fix = await resolveCurrentOrFreshFix();
      if (!fix) {
        return {
          ok: false,
          reason:
            gps.error?.message ??
            "Could not capture current GPS coordinates to set a parking reference.",
        };
      }
      enableParkingMode(fix, thresholdMeters);
      refreshSafety();
      return { ok: true };
    },
    [gps.error?.message, refreshSafety, resolveCurrentOrFreshFix],
  );

  const disarmParking = useCallback(() => {
    disableParkingMode();
    refreshSafety();
  }, [refreshSafety]);

  const setMovementThreshold = useCallback(
    (thresholdMeters: number) => {
      updateMovementThreshold(thresholdMeters);
      refreshSafety();
    },
    [refreshSafety],
  );

  const armGeofence = useCallback(
    async (radiusMeters?: number): Promise<{ ok: boolean; reason?: string }> => {
      const fix = await resolveCurrentOrFreshFix();
      if (!fix) {
        return {
          ok: false,
          reason:
            gps.error?.message ??
            "Could not capture a real browser GPS fix to anchor the geofence.",
        };
      }
      enableGeofence(fix, radiusMeters);
      refreshSafety();
      return { ok: true };
    },
    [gps.error?.message, refreshSafety, resolveCurrentOrFreshFix],
  );

  const disarmGeofence = useCallback(() => {
    disableGeofence();
    refreshSafety();
  }, [refreshSafety]);

  const setGeofenceRadius = useCallback(
    (radiusMeters: number) => {
      updateGeofenceRadius(radiusMeters);
      if (gps.isLive && gps.fix) {
        evaluateGeofence(gps.fix);
      }
      refreshSafety();
    },
    [gps.fix, gps.isLive, refreshSafety],
  );

  const setSpeedThreshold = useCallback(
    (thresholdKmh: number) => {
      updateSpeedThreshold(thresholdKmh);
      refreshSafety();
    },
    [refreshSafety],
  );

  const ackEvent = useCallback(
    (eventId: string) => {
      acknowledgeSecurityEvent(eventId);
      refreshSafety();
    },
    [refreshSafety],
  );

  const resolveEvent = useCallback(
    (eventId: string) => {
      resolveSecurityEvent(eventId);
      refreshSafety();
    },
    [refreshSafety],
  );

  const clearEvents = useCallback(() => {
    clearSecurityEvents();
    refreshSafety();
  }, [refreshSafety]);

  return {
    gps,
    hydrated,
    parking,
    geofence,
    speed,
    events,
    familyAlerts,
    motionAssessment,
    armParking,
    disarmParking,
    setMovementThreshold,
    armGeofence,
    disarmGeofence,
    setGeofenceRadius,
    setSpeedThreshold,
    ackEvent,
    resolveEvent,
    clearEvents,
    refreshSafety,
  };
}
