import { z } from "zod";
import { createSecurityFamilyAlert, SAFETY_UPDATED_EVENT } from "./familyAlerts";
import { calculateDistanceMeters, gpsFixSchema, type GpsFix } from "./location";

export type AntiTheftState = "DISARMED" | "ARMED" | "WARNING" | "ALERT";

export type SecurityEventType =
  | "parking-armed"
  | "parking-disarmed"
  | "suspicious-movement"
  | "geofence-exit"
  | "geofence-enter"
  | "speed-warning";

export type SecurityEventStatus = "active" | "acknowledged" | "resolved" | "info";

export const PARKING_THRESHOLD_OPTIONS = [25, 50, 100, 200] as const;

export const parkingModeStateSchema = z.object({
  enabled: z.boolean(),
  securityState: z.enum(["DISARMED", "ARMED", "WARNING", "ALERT"]),
  armedAt: z.number().finite().positive().nullable(),
  referenceLocation: gpsFixSchema.nullable(),
  movementThresholdMeters: z.number().finite().min(10).max(2000),
  lastDistanceMeters: z.number().finite().nonnegative().nullable(),
  lastEvaluatedAt: z.number().finite().positive().nullable(),
  lastEvaluatedAccuracy: z.number().finite().nonnegative().nullable(),
  incidentActive: z.boolean(),
  activeIncidentId: z.string().min(1).nullable(),
  accuracyWarning: z.string().max(400).nullable(),
});

export type ParkingModeState = z.infer<typeof parkingModeStateSchema>;

export const securityEventSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "parking-armed",
    "parking-disarmed",
    "suspicious-movement",
    "geofence-exit",
    "geofence-enter",
    "speed-warning",
  ]),
  status: z.enum(["active", "acknowledged", "resolved", "info"]),
  timestamp: z.number().finite().positive(),
  location: gpsFixSchema.nullable(),
  distanceMeters: z.number().finite().nonnegative().nullable(),
  accuracyMeters: z.number().finite().nonnegative().nullable(),
  message: z.string().max(500),
  acknowledgedAt: z.number().finite().positive().nullable(),
  resolvedAt: z.number().finite().positive().nullable(),
  familyAlertId: z.string().min(1).nullable(),
});

export type SecurityEvent = z.infer<typeof securityEventSchema>;

export const PARKING_MODE_STORAGE_KEY = "rideguard.safety.parkingMode";
export const SECURITY_EVENTS_STORAGE_KEY = "rideguard.safety.securityEvents";
const MAX_SECURITY_EVENTS = 50;

export function defaultParkingModeState(): ParkingModeState {
  return {
    enabled: false,
    securityState: "DISARMED",
    armedAt: null,
    referenceLocation: null,
    movementThresholdMeters: 50,
    lastDistanceMeters: null,
    lastEvaluatedAt: null,
    lastEvaluatedAccuracy: null,
    incidentActive: false,
    activeIncidentId: null,
    accuracyWarning: null,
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

export function readParkingModeState(): ParkingModeState {
  if (!hasWindow()) return defaultParkingModeState();
  try {
    const raw = window.localStorage.getItem(PARKING_MODE_STORAGE_KEY);
    if (!raw) return defaultParkingModeState();
    const parsed = parkingModeStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultParkingModeState();
  } catch {
    return defaultParkingModeState();
  }
}

function writeParkingModeState(state: ParkingModeState): ParkingModeState {
  const validated = parkingModeStateSchema.safeParse(state);
  const next = validated.success ? validated.data : defaultParkingModeState();
  if (!hasWindow()) return next;
  try {
    window.localStorage.setItem(PARKING_MODE_STORAGE_KEY, JSON.stringify(next));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return next;
}

export function readSecurityEvents(): SecurityEvent[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(SECURITY_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const events: SecurityEvent[] = [];
    for (const item of parsed) {
      const check = securityEventSchema.safeParse(item);
      if (check.success) events.push(check.data);
    }
    return events;
  } catch {
    return [];
  }
}

function writeSecurityEvents(events: SecurityEvent[]): SecurityEvent[] {
  const trimmed = events.slice(0, MAX_SECURITY_EVENTS);
  if (!hasWindow()) return trimmed;
  try {
    window.localStorage.setItem(SECURITY_EVENTS_STORAGE_KEY, JSON.stringify(trimmed));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return trimmed;
}

export function recordSecurityEvent(input: {
  type: SecurityEventType;
  status: SecurityEventStatus;
  location: GpsFix | null;
  distanceMeters: number | null;
  accuracyMeters: number | null;
  message: string;
  timestamp?: number;
  notifyFamily?: boolean;
}): SecurityEvent {
  const timestamp = input.timestamp ?? Date.now();
  const id = `SEC-${timestamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  let familyAlertId: string | null = null;
  if (
    input.notifyFamily &&
    (input.type === "suspicious-movement" || input.type === "geofence-exit")
  ) {
    const alert = createSecurityFamilyAlert({
      securityEventId: id,
      eventType: input.type,
      timestamp,
      location: input.location,
      distanceMeters: input.distanceMeters,
      accuracyMeters: input.accuracyMeters,
      summary: input.message,
    });
    familyAlertId = alert.id;
  }

  const event: SecurityEvent = {
    id,
    type: input.type,
    status: input.status,
    timestamp,
    location: input.location,
    distanceMeters: input.distanceMeters,
    accuracyMeters: input.accuracyMeters,
    message: input.message,
    acknowledgedAt: null,
    resolvedAt: null,
    familyAlertId,
  };

  writeSecurityEvents([event, ...readSecurityEvents()]);
  return event;
}

export function enableParkingMode(
  referenceFix: GpsFix,
  thresholdMeters?: number,
): ParkingModeState {
  const prev = readParkingModeState();
  const threshold =
    typeof thresholdMeters === "number" && Number.isFinite(thresholdMeters) && thresholdMeters >= 10
      ? Math.round(thresholdMeters)
      : prev.movementThresholdMeters;
  const now = Date.now();

  const maxAcceptable = Math.max(50, threshold);
  const accuracyWarning =
    referenceFix.accuracy > maxAcceptable
      ? `Initial parking reference accuracy (±${Math.round(referenceFix.accuracy)} m) is coarse compared to ${threshold} m threshold; GPS drift may delay or affect detection.`
      : null;

  const next: ParkingModeState = {
    enabled: true,
    securityState: "ARMED",
    armedAt: now,
    referenceLocation: referenceFix,
    movementThresholdMeters: threshold,
    lastDistanceMeters: 0,
    lastEvaluatedAt: referenceFix.timestamp,
    lastEvaluatedAccuracy: referenceFix.accuracy,
    incidentActive: false,
    activeIncidentId: null,
    accuracyWarning,
  };

  writeParkingModeState(next);
  recordSecurityEvent({
    type: "parking-armed",
    status: "info",
    location: referenceFix,
    distanceMeters: 0,
    accuracyMeters: referenceFix.accuracy,
    message: `Smart Parking Mode armed (±${threshold} m movement threshold).`,
    timestamp: now,
  });

  return next;
}

export function disableParkingMode(): ParkingModeState {
  const prev = readParkingModeState();
  const now = Date.now();

  if (prev.activeIncidentId) {
    resolveSecurityEvent(prev.activeIncidentId);
  }

  const next: ParkingModeState = {
    ...defaultParkingModeState(),
    movementThresholdMeters: prev.movementThresholdMeters,
  };

  writeParkingModeState(next);
  if (prev.enabled) {
    recordSecurityEvent({
      type: "parking-disarmed",
      status: "info",
      location: prev.referenceLocation,
      distanceMeters: prev.lastDistanceMeters,
      accuracyMeters: prev.lastEvaluatedAccuracy,
      message: "Smart Parking Mode disarmed by rider.",
      timestamp: now,
    });
  }
  return next;
}

export function updateMovementThreshold(thresholdMeters: number): ParkingModeState {
  const prev = readParkingModeState();
  const clamped = Math.min(2000, Math.max(10, Math.round(thresholdMeters)));
  return writeParkingModeState({
    ...prev,
    movementThresholdMeters: clamped,
  });
}

export function isParkingGpsAccuracyReliable(accuracyMeters: number, thresholdMeters: number): boolean {
  return accuracyMeters <= Math.max(50, thresholdMeters);
}

export function evaluateParkingMovement(fix: GpsFix): {
  state: ParkingModeState;
  triggeredEvent: SecurityEvent | null;
} {
  const prev = readParkingModeState();
  if (!prev.enabled || !prev.referenceLocation) {
    return { state: prev, triggeredEvent: null };
  }

  const distanceMeters = calculateDistanceMeters(
    prev.referenceLocation.latitude,
    prev.referenceLocation.longitude,
    fix.latitude,
    fix.longitude,
  );
  const roundedDist = Math.round(distanceMeters * 10) / 10;
  const threshold = prev.movementThresholdMeters;
  const reliable =
    isParkingGpsAccuracyReliable(fix.accuracy, threshold) &&
    distanceMeters > fix.accuracy;

  // Coarse GPS accuracy: never emit a false security alert
  if (!isParkingGpsAccuracyReliable(fix.accuracy, threshold)) {
    const next = writeParkingModeState({
      ...prev,
      securityState: prev.incidentActive ? "ALERT" : "WARNING",
      lastDistanceMeters: roundedDist,
      lastEvaluatedAt: fix.timestamp,
      lastEvaluatedAccuracy: fix.accuracy,
      accuracyWarning: `GPS accuracy (±${Math.round(fix.accuracy)} m) is too coarse for reliable ${threshold} m detection; waiting for a clearer fix.`,
    });
    return { state: next, triggeredEvent: null };
  }

  // Movement exceeds threshold with reliable GPS accuracy
  if (distanceMeters > threshold && reliable) {
    if (prev.incidentActive) {
      // Prevent duplicate alert for the same movement incident
      const next = writeParkingModeState({
        ...prev,
        securityState: "ALERT",
        lastDistanceMeters: roundedDist,
        lastEvaluatedAt: fix.timestamp,
        lastEvaluatedAccuracy: fix.accuracy,
        accuracyWarning: null,
      });
      return { state: next, triggeredEvent: null };
    }

    const triggeredEvent = recordSecurityEvent({
      type: "suspicious-movement",
      status: "active",
      location: fix,
      distanceMeters: roundedDist,
      accuracyMeters: fix.accuracy,
      message: `Vehicle moved ${Math.round(distanceMeters)} m from parking reference (limit ${threshold} m).`,
      timestamp: fix.timestamp,
      notifyFamily: true,
    });

    const next = writeParkingModeState({
      ...prev,
      securityState: "ALERT",
      lastDistanceMeters: roundedDist,
      lastEvaluatedAt: fix.timestamp,
      lastEvaluatedAccuracy: fix.accuracy,
      incidentActive: true,
      activeIncidentId: triggeredEvent.id,
      accuracyWarning: null,
    });

    return { state: next, triggeredEvent };
  }

  // Near threshold warning (75%..100%) when not already alerting
  if (distanceMeters > threshold * 0.75 && !prev.incidentActive) {
    const next = writeParkingModeState({
      ...prev,
      securityState: "WARNING",
      lastDistanceMeters: roundedDist,
      lastEvaluatedAt: fix.timestamp,
      lastEvaluatedAccuracy: fix.accuracy,
      accuracyWarning: `Drift/movement detected (${Math.round(distanceMeters)} m of ${threshold} m limit).`,
    });
    return { state: next, triggeredEvent: null };
  }

  const next = writeParkingModeState({
    ...prev,
    securityState: prev.incidentActive ? "ALERT" : "ARMED",
    lastDistanceMeters: roundedDist,
    lastEvaluatedAt: fix.timestamp,
    lastEvaluatedAccuracy: fix.accuracy,
    accuracyWarning: null,
  });
  return { state: next, triggeredEvent: null };
}

export function acknowledgeSecurityEvent(eventId: string): SecurityEvent[] {
  const now = Date.now();
  const next = readSecurityEvents().map((ev) => {
    if (ev.id !== eventId) return ev;
    if (ev.status === "resolved") return ev;
    return {
      ...ev,
      status: "acknowledged" as const,
      acknowledgedAt: ev.acknowledgedAt ?? now,
    };
  });
  return writeSecurityEvents(next);
}

export function resolveSecurityEvent(eventId: string): SecurityEvent[] {
  const now = Date.now();
  const next = readSecurityEvents().map((ev) => {
    if (ev.id !== eventId) return ev;
    return {
      ...ev,
      status: "resolved" as const,
      acknowledgedAt: ev.acknowledgedAt ?? now,
      resolvedAt: now,
    };
  });
  writeSecurityEvents(next);

  const parking = readParkingModeState();
  if (parking.activeIncidentId === eventId) {
    writeParkingModeState({
      ...parking,
      incidentActive: false,
      activeIncidentId: null,
      securityState: parking.enabled ? "ARMED" : "DISARMED",
      accuracyWarning: null,
    });
  }

  return next;
}

export function clearSecurityEvents(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(SECURITY_EVENTS_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore
  }
}

export function resetParkingModeForTests(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(PARKING_MODE_STORAGE_KEY);
    window.localStorage.removeItem(SECURITY_EVENTS_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore
  }
}
