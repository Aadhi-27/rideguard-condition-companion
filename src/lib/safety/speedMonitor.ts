import { z } from "zod";
import { recordSecurityEvent } from "./antiTheft";
import { SAFETY_UPDATED_EVENT } from "./familyAlerts";
import type { GpsFix } from "./location";

export type SpeedWarningStatus = "NORMAL" | "WARNING" | "UNKNOWN";
export const SPEED_THRESHOLD_OPTIONS_KMH = [20, 30, 40, 50, 60] as const;
export const MAX_RELIABLE_SPEED_ACCURACY_METERS = 100;

export const speedMonitorStateSchema = z.object({
  status: z.enum(["NORMAL", "WARNING", "UNKNOWN"]),
  thresholdKmh: z.number().finite().min(5).max(150),
  currentSpeedKmh: z.number().finite().nonnegative().nullable(),
  currentAccuracyMeters: z.number().finite().nonnegative().nullable(),
  warningActive: z.boolean(),
  lastWarningAt: z.number().finite().positive().nullable(),
  lastUpdatedAt: z.number().finite().positive().nullable(),
  reason: z.string().max(300).nullable(),
});

export type SpeedMonitorState = z.infer<typeof speedMonitorStateSchema>;

export const SPEED_MONITOR_STORAGE_KEY = "rideguard.safety.speedMonitor";

export function defaultSpeedMonitorState(): SpeedMonitorState {
  return {
    status: "UNKNOWN",
    thresholdKmh: 30,
    currentSpeedKmh: null,
    currentAccuracyMeters: null,
    warningActive: false,
    lastWarningAt: null,
    lastUpdatedAt: null,
    reason: "Waiting for a browser GPS reading with speed telemetry.",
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

export function mpsToKmh(speedMps: number): number {
  return Math.round(speedMps * 3.6 * 10) / 10;
}

export function readSpeedMonitorState(): SpeedMonitorState {
  if (!hasWindow()) return defaultSpeedMonitorState();
  try {
    const raw = window.localStorage.getItem(SPEED_MONITOR_STORAGE_KEY);
    if (!raw) return defaultSpeedMonitorState();
    const parsed = speedMonitorStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultSpeedMonitorState();
  } catch {
    return defaultSpeedMonitorState();
  }
}

function writeSpeedMonitorState(state: SpeedMonitorState): SpeedMonitorState {
  const checked = speedMonitorStateSchema.safeParse(state);
  const next = checked.success ? checked.data : defaultSpeedMonitorState();
  if (!hasWindow()) return next;
  try {
    window.localStorage.setItem(SPEED_MONITOR_STORAGE_KEY, JSON.stringify(next));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return next;
}

export function updateSpeedThreshold(thresholdKmh: number): SpeedMonitorState {
  const prev = readSpeedMonitorState();
  const clamped = Math.min(150, Math.max(5, Math.round(thresholdKmh)));
  const stillOver =
    prev.currentSpeedKmh !== null && prev.status !== "UNKNOWN" && prev.currentSpeedKmh > clamped;
  return writeSpeedMonitorState({
    ...prev,
    thresholdKmh: clamped,
    status: prev.currentSpeedKmh === null ? "UNKNOWN" : stillOver ? "WARNING" : "NORMAL",
    warningActive: stillOver ? prev.warningActive : false,
  });
}

export function evaluateSpeedSample(fix: GpsFix | null): {
  state: SpeedMonitorState;
  warningTriggered: boolean;
} {
  const prev = readSpeedMonitorState();

  if (!fix) {
    const next = writeSpeedMonitorState({
      ...prev,
      status: "UNKNOWN",
      currentSpeedKmh: null,
      currentAccuracyMeters: null,
      reason: "No browser GPS reading available.",
    });
    return { state: next, warningTriggered: false };
  }

  if (fix.speedMps === null || !Number.isFinite(fix.speedMps)) {
    const next = writeSpeedMonitorState({
      ...prev,
      status: "UNKNOWN",
      currentSpeedKmh: null,
      currentAccuracyMeters: fix.accuracy,
      lastUpdatedAt: fix.timestamp,
      reason:
        "Browser GPS did not include a speed reading (common when stationary or on desktop browsers).",
    });
    return { state: next, warningTriggered: false };
  }

  if (fix.accuracy > MAX_RELIABLE_SPEED_ACCURACY_METERS) {
    const next = writeSpeedMonitorState({
      ...prev,
      status: "UNKNOWN",
      currentSpeedKmh: null,
      currentAccuracyMeters: fix.accuracy,
      lastUpdatedAt: fix.timestamp,
      reason: `GPS accuracy (±${Math.round(fix.accuracy)} m) is too coarse for reliable speed evaluation.`,
    });
    return { state: next, warningTriggered: false };
  }

  const speedKmh = mpsToKmh(fix.speedMps);
  const exceeding = speedKmh > prev.thresholdKmh;

  if (exceeding) {
    let warningTriggered = false;
    let lastWarningAt = prev.lastWarningAt;

    if (!prev.warningActive) {
      warningTriggered = true;
      lastWarningAt = fix.timestamp;
      recordSecurityEvent({
        type: "speed-warning",
        status: "active",
        location: fix,
        distanceMeters: null,
        accuracyMeters: fix.accuracy,
        message: `Browser GPS speed ${speedKmh} km/h exceeded demo threshold (${prev.thresholdKmh} km/h).`,
        timestamp: fix.timestamp,
      });
    }

    const next = writeSpeedMonitorState({
      ...prev,
      status: "WARNING",
      currentSpeedKmh: speedKmh,
      currentAccuracyMeters: fix.accuracy,
      warningActive: true,
      lastWarningAt,
      lastUpdatedAt: fix.timestamp,
      reason: `Browser GPS speed (${speedKmh} km/h) exceeds ${prev.thresholdKmh} km/h threshold.`,
    });

    return { state: next, warningTriggered };
  }

  // Returned at or below threshold: reset continuous warning flag
  const next = writeSpeedMonitorState({
    ...prev,
    status: "NORMAL",
    currentSpeedKmh: speedKmh,
    currentAccuracyMeters: fix.accuracy,
    warningActive: false,
    lastUpdatedAt: fix.timestamp,
    reason: null,
  });
  return { state: next, warningTriggered: false };
}

export function resetSpeedMonitorForTests(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(SPEED_MONITOR_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore
  }
}
