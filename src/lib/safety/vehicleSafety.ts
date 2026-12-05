import type { GpsFix } from "./location";
import { MAX_RELIABLE_SPEED_ACCURACY_METERS, mpsToKmh } from "./speedMonitor";

export type VehicleMotionState = "PARKED" | "MOVING" | "UNKNOWN";

export const PARKED_SPEED_LIMIT_KMH = 3;
export const MAX_SAFETY_FIX_AGE_MS = 120_000;

export interface VehicleSafetyAssessment {
  motionState: VehicleMotionState;
  speedKmh: number | null;
  accuracyMeters: number | null;
  reason: string;
}

export interface ParkFirstDecision {
  allowed: boolean;
  motionState: VehicleMotionState;
  reason: string | null;
}

export function assessVehicleMotion(
  fix: GpsFix | null,
  options?: { isLive?: boolean; now?: number },
): VehicleSafetyAssessment {
  const now = options?.now ?? Date.now();
  const isLive = options?.isLive ?? true;

  if (!fix || !isLive) {
    return {
      motionState: "UNKNOWN",
      speedKmh: null,
      accuracyMeters: fix?.accuracy ?? null,
      reason: "Live browser GPS tracking is not active; vehicle motion cannot be confirmed as parked.",
    };
  }

  if (now - fix.timestamp > MAX_SAFETY_FIX_AGE_MS) {
    return {
      motionState: "UNKNOWN",
      speedKmh: null,
      accuracyMeters: fix.accuracy,
      reason: "Latest GPS reading is older than 2 minutes; motion state is UNKNOWN.",
    };
  }

  if (fix.accuracy > MAX_RELIABLE_SPEED_ACCURACY_METERS) {
    return {
      motionState: "UNKNOWN",
      speedKmh: null,
      accuracyMeters: fix.accuracy,
      reason: `GPS accuracy (±${Math.round(fix.accuracy)} m) is too coarse to confirm parked status.`,
    };
  }

  if (fix.speedMps === null || !Number.isFinite(fix.speedMps)) {
    return {
      motionState: "UNKNOWN",
      speedKmh: null,
      accuracyMeters: fix.accuracy,
      reason:
        "Browser GPS did not supply a speed reading; UNKNOWN is never assumed to be PARKED.",
    };
  }

  const speedKmh = mpsToKmh(fix.speedMps);
  if (speedKmh <= PARKED_SPEED_LIMIT_KMH) {
    return {
      motionState: "PARKED",
      speedKmh,
      accuracyMeters: fix.accuracy,
      reason: `Confirmed parked via live GPS speed (${speedKmh} km/h ≤ ${PARKED_SPEED_LIMIT_KMH} km/h, ±${Math.round(fix.accuracy)} m).`,
    };
  }

  return {
    motionState: "MOVING",
    speedKmh,
    accuracyMeters: fix.accuracy,
    reason: `Vehicle appears moving via browser GPS (${speedKmh} km/h). Sensitive configuration changes are locked until parked.`,
  };
}

/**
 * Park-first software guard: selected sensitive controls are permitted ONLY when
 * motionState === "PARKED". UNKNOWN is never treated as PARKED.
 */
export function canPerformParkFirstAction(
  assessment: VehicleSafetyAssessment,
  actionName: string,
): ParkFirstDecision {
  if (assessment.motionState === "PARKED") {
    return {
      allowed: true,
      motionState: "PARKED",
      reason: null,
    };
  }

  if (assessment.motionState === "MOVING") {
    return {
      allowed: false,
      motionState: "MOVING",
      reason: `${actionName} is blocked while moving (${assessment.speedKmh ?? "?"} km/h). Stop and park before making changes.`,
    };
  }

  return {
    allowed: false,
    motionState: "UNKNOWN",
    reason: `${actionName} is blocked because vehicle speed state is UNKNOWN. Start live GPS with a reliable speed reading (≤ ${PARKED_SPEED_LIMIT_KMH} km/h) to confirm parked status.`,
  };
}

/** Emergency SOS and 112 access remain unlocked in ALL motion states (PARKED, MOVING, UNKNOWN). */
export function canAccessEmergencySos(_assessment?: VehicleSafetyAssessment): {
  allowed: true;
  reason: null;
} {
  return { allowed: true, reason: null };
}
