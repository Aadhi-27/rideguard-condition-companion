import { z } from "zod";
import { recordSecurityEvent } from "./antiTheft";
import { SAFETY_UPDATED_EVENT } from "./familyAlerts";
import { calculateDistanceMeters, gpsFixSchema, type GpsFix } from "./location";

export const GEOFENCE_RADII_METERS = [50, 100, 250, 500] as const;
export type GeofenceRadiusOption = (typeof GEOFENCE_RADII_METERS)[number];

export type GeofenceInsideState = "inside" | "outside" | "uncertain" | "unconfigured";
export type GeofenceTransition = "enter" | "exit" | "uncertain" | "none";

export const geofenceConfigSchema = z.object({
  enabled: z.boolean(),
  center: z
    .object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
      accuracy: z.number().finite().nonnegative(),
      setAt: z.number().finite().positive(),
    })
    .nullable(),
  radiusMeters: z.number().finite().min(25).max(5000),
  lastState: z.enum(["inside", "outside", "uncertain", "unconfigured"]),
  lastDistanceMeters: z.number().finite().nonnegative().nullable(),
  lastCheckedAt: z.number().finite().positive().nullable(),
  lastAlertAt: z.number().finite().positive().nullable(),
  alertActiveForCurrentExit: z.boolean(),
});

export type GeofenceConfig = z.infer<typeof geofenceConfigSchema>;

export const GEOFENCE_STORAGE_KEY = "rideguard.safety.geofence";

export function defaultGeofenceConfig(): GeofenceConfig {
  return {
    enabled: false,
    center: null,
    radiusMeters: 100,
    lastState: "unconfigured",
    lastDistanceMeters: null,
    lastCheckedAt: null,
    lastAlertAt: null,
    alertActiveForCurrentExit: false,
  };
}

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function emitSafetyUpdated() {
  if (!hasWindow()) return;
  try {
    window.dispatchEvent(new CustomEvent(SAFETY_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function readGeofenceConfig(): GeofenceConfig {
  if (!hasWindow()) return defaultGeofenceConfig();
  try {
    const raw = window.localStorage.getItem(GEOFENCE_STORAGE_KEY);
    if (!raw) return defaultGeofenceConfig();
    const parsed = geofenceConfigSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultGeofenceConfig();
  } catch {
    return defaultGeofenceConfig();
  }
}

function writeGeofenceConfig(config: GeofenceConfig): GeofenceConfig {
  const checked = geofenceConfigSchema.safeParse(config);
  const next = checked.success ? checked.data : defaultGeofenceConfig();
  if (!hasWindow()) return next;
  try {
    window.localStorage.setItem(GEOFENCE_STORAGE_KEY, JSON.stringify(next));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return next;
}

export function isGeofenceAccuracyReliable(accuracyMeters: number, radiusMeters: number): boolean {
  const maxAllowed = Math.min(250, Math.max(50, radiusMeters * 0.8));
  return accuracyMeters <= maxAllowed;
}

export function enableGeofence(centerFix: GpsFix, radiusMeters?: number): GeofenceConfig {
  const validatedFix = gpsFixSchema.safeParse(centerFix);
  if (!validatedFix.success) {
    return readGeofenceConfig();
  }
  const prev = readGeofenceConfig();
  const radius =
    typeof radiusMeters === "number" && Number.isFinite(radiusMeters) && radiusMeters >= 25
      ? Math.round(radiusMeters)
      : prev.radiusMeters;

  const reliable = isGeofenceAccuracyReliable(centerFix.accuracy, radius);
  const next: GeofenceConfig = {
    enabled: true,
    center: {
      latitude: centerFix.latitude,
      longitude: centerFix.longitude,
      accuracy: centerFix.accuracy,
      setAt: Date.now(),
    },
    radiusMeters: radius,
    lastState: reliable ? "inside" : "uncertain",
    lastDistanceMeters: 0,
    lastCheckedAt: centerFix.timestamp,
    lastAlertAt: null,
    alertActiveForCurrentExit: false,
  };
  return writeGeofenceConfig(next);
}

export function updateGeofenceRadius(radiusMeters: number): GeofenceConfig {
  const prev = readGeofenceConfig();
  const clamped = Math.min(5000, Math.max(25, Math.round(radiusMeters)));
  return writeGeofenceConfig({
    ...prev,
    radiusMeters: clamped,
  });
}

export function disableGeofence(): GeofenceConfig {
  const prev = readGeofenceConfig();
  return writeGeofenceConfig({
    ...defaultGeofenceConfig(),
    radiusMeters: prev.radiusMeters,
  });
}

export function evaluateGeofence(fix: GpsFix): {
  config: GeofenceConfig;
  insideState: GeofenceInsideState;
  transition: GeofenceTransition;
  distanceMeters: number | null;
  alertCreated: boolean;
} {
  const prev = readGeofenceConfig();
  if (!prev.enabled || !prev.center) {
    return {
      config: prev,
      insideState: "unconfigured",
      transition: "none",
      distanceMeters: null,
      alertCreated: false,
    };
  }

  const distanceMeters =
    Math.round(
      calculateDistanceMeters(
        prev.center.latitude,
        prev.center.longitude,
        fix.latitude,
        fix.longitude,
      ) * 10,
    ) / 10;

  if (!isGeofenceAccuracyReliable(fix.accuracy, prev.radiusMeters)) {
    const next = writeGeofenceConfig({
      ...prev,
      lastState: "uncertain",
      lastDistanceMeters: distanceMeters,
      lastCheckedAt: fix.timestamp,
    });
    return {
      config: next,
      insideState: "uncertain",
      transition: "uncertain",
      distanceMeters,
      alertCreated: false,
    };
  }

  const isInside = distanceMeters <= prev.radiusMeters;
  const nextInsideState: GeofenceInsideState = isInside ? "inside" : "outside";

  let transition: GeofenceTransition = "none";
  let alertCreated = false;
  let alertActive = prev.alertActiveForCurrentExit;
  let lastAlertAt = prev.lastAlertAt;

  if (!isInside) {
    if (!prev.alertActiveForCurrentExit) {
      transition = "exit";
      alertCreated = true;
      alertActive = true;
      lastAlertAt = fix.timestamp;

      recordSecurityEvent({
        type: "geofence-exit",
        status: "active",
        location: fix,
        distanceMeters,
        accuracyMeters: fix.accuracy,
        message: `Exited ${prev.radiusMeters} m geofence (${Math.round(distanceMeters)} m from anchor).`,
        timestamp: fix.timestamp,
        notifyFamily: true,
      });
    }
  } else if (prev.lastState === "outside" || prev.alertActiveForCurrentExit) {
    transition = "enter";
    alertActive = false;

    recordSecurityEvent({
      type: "geofence-enter",
      status: "info",
      location: fix,
      distanceMeters,
      accuracyMeters: fix.accuracy,
      message: `Returned inside ${prev.radiusMeters} m geofence (${Math.round(distanceMeters)} m from anchor).`,
      timestamp: fix.timestamp,
    });
  }

  const next = writeGeofenceConfig({
    ...prev,
    lastState: nextInsideState,
    lastDistanceMeters: distanceMeters,
    lastCheckedAt: fix.timestamp,
    lastAlertAt,
    alertActiveForCurrentExit: alertActive,
  });

  return {
    config: next,
    insideState: nextInsideState,
    transition,
    distanceMeters,
    alertCreated,
  };
}

export function clearGeofenceForTests(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(GEOFENCE_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore
  }
}
