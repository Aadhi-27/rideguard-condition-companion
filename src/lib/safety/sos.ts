import { z } from "zod";
import {
  demoCondition,
  problems,
  readScooterCondition,
  summarizeCondition,
  type Condition,
  type Urgency,
} from "@/lib/scooter/parts";
import {
  buildOpenStreetMapUrl,
  formatCoordinates,
  formatTimestamp,
  gpsFixSchema,
  type GpsFix,
  type LocationPermissionState,
} from "./location";
import {
  createSosFamilyAlert,
  safetyHealthSummarySchema,
  SAFETY_UPDATED_EVENT,
  type SafetyHealthSummary,
  type SafetyLocationStatus,
} from "./familyAlerts";

export type SosWorkflowState = "idle" | "countdown" | "locating" | "active" | "cancelled";

export const sosRecordSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["active", "resolved"]),
  activatedAt: z.number().finite().positive(),
  resolvedAt: z.number().finite().positive().nullable().default(null),
  locationStatus: z.enum(["live", "last-known", "unavailable"]),
  location: gpsFixSchema.nullable(),
  locationError: z.string().max(400).nullable(),
  permissionStatus: z.enum(["prompt", "granted", "denied", "unavailable", "unknown"]),
  healthSummary: safetyHealthSummarySchema,
  familyAlertId: z.string().min(1).nullable(),
});

export type SosRecord = z.infer<typeof sosRecordSchema>;

export const SOS_RECORDS_STORAGE_KEY = "rideguard.safety.sosRecords";
const MAX_SOS_RECORDS = 20;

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

export function buildScooterHealthSnapshot(overrideCondition?: Condition): SafetyHealthSummary {
  const condition = overrideCondition ?? readScooterCondition();
  const summary = summarizeCondition(condition);
  const activeProblems = problems(condition, "en");
  const topUrgency: Urgency = activeProblems[0]?.urgency ?? "ride";

  return {
    faults: summary.faults,
    warnings: summary.warnings,
    overallUrgency: topUrgency,
    topIssues: activeProblems.slice(0, 5).map((item) => ({
      id: item.id,
      name: item.name,
      status: item.status,
      issue: item.issue,
      action: item.action,
      urgency: item.urgency,
    })),
  };
}

export function readSosRecords(): SosRecord[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(SOS_RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const records: SosRecord[] = [];
    for (const item of parsed) {
      const result = sosRecordSchema.safeParse(item);
      if (result.success) {
        records.push(result.data);
      }
    }
    return records;
  } catch {
    return [];
  }
}

export function getLatestSosRecord(): SosRecord | null {
  const records = readSosRecords();
  return records[0] ?? null;
}

function writeSosRecords(records: SosRecord[]): SosRecord[] {
  const trimmed = records.slice(0, MAX_SOS_RECORDS);
  if (!hasWindow()) return trimmed;
  try {
    window.localStorage.setItem(SOS_RECORDS_STORAGE_KEY, JSON.stringify(trimmed));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return trimmed;
}

export interface ActivateSosParams {
  locationStatus: SafetyLocationStatus;
  location: GpsFix | null;
  locationError: string | null;
  permissionStatus: LocationPermissionState;
  activatedAt?: number;
  createFamilyAlert?: boolean;
}

export function activateSosEmergency(params: ActivateSosParams): SosRecord {
  const activatedAt = params.activatedAt ?? Date.now();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const id = `SOS-${activatedAt}-${rand}`;
  const healthSummary = buildScooterHealthSnapshot();

  let familyAlertId: string | null = null;
  if (params.createFamilyAlert !== false) {
    const alert = createSosFamilyAlert({
      sosRecordId: id,
      activatedAt,
      locationStatus: params.locationStatus,
      location: params.location,
      locationError: params.locationError,
      healthSummary,
    });
    familyAlertId = alert.id;
  }

  const record: SosRecord = {
    id,
    status: "active",
    activatedAt,
    resolvedAt: null,
    locationStatus: params.locationStatus,
    location: params.location,
    locationError: params.locationError,
    permissionStatus: params.permissionStatus,
    healthSummary,
    familyAlertId,
  };

  // Resolve any previously active SOS record so there is a single clear latest active state
  const existing = readSosRecords().map((r) =>
    r.status === "active" ? { ...r, status: "resolved" as const, resolvedAt: activatedAt } : r,
  );
  writeSosRecords([record, ...existing]);
  return record;
}

export function updateSosRecordLocation(
  recordId: string,
  update: {
    locationStatus: SafetyLocationStatus;
    location: GpsFix | null;
    locationError: string | null;
    permissionStatus: LocationPermissionState;
  },
): SosRecord | null {
  const records = readSosRecords();
  let updated: SosRecord | null = null;
  const next = records.map((r) => {
    if (r.id !== recordId) return r;
    updated = {
      ...r,
      locationStatus: update.locationStatus,
      location: update.location,
      locationError: update.locationError,
      permissionStatus: update.permissionStatus,
    };
    return updated;
  });
  if (!updated) return null;
  writeSosRecords(next);
  return updated;
}

export function resolveSosRecord(recordId: string): SosRecord[] {
  const now = Date.now();
  const next = readSosRecords().map((r) =>
    r.id === recordId ? { ...r, status: "resolved" as const, resolvedAt: now } : r,
  );
  return writeSosRecords(next);
}

export function clearSosRecords(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(SOS_RECORDS_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore
  }
}

export function formatEmergencyShareMessage(record: SosRecord): string {
  const timeText = new Date(record.activatedAt).toLocaleString();
  const lines = [
    `RIDEGUARD EMERGENCY SOS (${record.id})`,
    `Status: ${record.status === "active" ? "ACTIVE EMERGENCY" : "RESOLVED"}`,
    `Time: ${timeText}`,
  ];

  if (record.location) {
    lines.push(
      `Location (${record.locationStatus.toUpperCase()} browser GPS): ${formatCoordinates(
        record.location.latitude,
        record.location.longitude,
      )} (±${Math.round(record.location.accuracy)} m)`,
    );
    lines.push(`Location updated: ${formatTimestamp(record.location.timestamp)}`);
    lines.push(
      `Map: ${buildOpenStreetMapUrl(record.location.latitude, record.location.longitude)}`,
    );
  } else {
    lines.push(
      `Location: UNAVAILABLE (${record.locationError ?? `permission: ${record.permissionStatus}`})`,
    );
  }

  if (record.healthSummary.faults > 0 || record.healthSummary.warnings > 0) {
    const issueSummary = record.healthSummary.topIssues
      .slice(0, 3)
      .map((i) => `${i.name}: ${i.issue}`)
      .join("; ");
    lines.push(
      `Scooter Health: ${record.healthSummary.faults} fault(s), ${record.healthSummary.warnings} warning(s) — ${issueSummary}`,
    );
  } else {
    lines.push("Scooter Health: All 17 monitored components OK.");
  }

  lines.push("Emergency India Helpline: 112 (manual call required).");
  return lines.join("\n");
}
