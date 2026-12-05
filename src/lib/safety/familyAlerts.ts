import { z } from "zod";
import { gpsFixSchema, type GpsFix } from "./location";

export type FamilyAlertKind = "health" | "sos" | "security";
export type FamilyAlertUrgency = "ride" | "soon" | "stop";
export type SafetyLocationStatus = "live" | "last-known" | "unavailable";

export const safetyHealthIssueSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  status: z.enum(["ok", "warn", "fault"]),
  issue: z.string(),
  action: z.string(),
  urgency: z.enum(["ride", "soon", "stop"]),
});

export type SafetyHealthIssue = z.infer<typeof safetyHealthIssueSchema>;

export const safetyHealthSummarySchema = z.object({
  faults: z.number().int().nonnegative(),
  warnings: z.number().int().nonnegative(),
  overallUrgency: z.enum(["ride", "soon", "stop"]),
  topIssues: z.array(safetyHealthIssueSchema),
});

export type SafetyHealthSummary = z.infer<typeof safetyHealthSummarySchema>;

const rawFamilyAlertSchema = z.object({
  id: z.string().min(1).optional(),
  kind: z.enum(["health", "sos", "security"]).optional(),
  part: z.string().min(1).max(120),
  issue: z.string().max(1000).default(""),
  action: z.string().max(1000).default(""),
  urgency: z.enum(["ride", "soon", "stop"]),
  at: z.number().finite().positive(),
  acknowledgedAt: z.number().finite().positive().nullable().optional(),
  sosRecordId: z.string().min(1).nullable().optional(),
  securityEventId: z.string().min(1).nullable().optional(),
  securityEventType: z.string().min(1).max(60).nullable().optional(),
  distanceMeters: z.number().finite().nonnegative().nullable().optional(),
  accuracyMeters: z.number().finite().nonnegative().nullable().optional(),
  isLocalDemo: z.boolean().optional(),
  locationStatus: z.enum(["live", "last-known", "unavailable"]).nullable().optional(),
  location: gpsFixSchema.nullable().optional(),
  locationError: z.string().max(400).nullable().optional(),
  healthSummary: safetyHealthSummarySchema.nullable().optional(),
});

export interface SafetyFamilyAlert {
  id: string;
  kind: FamilyAlertKind;
  part: string;
  issue: string;
  action: string;
  urgency: FamilyAlertUrgency;
  at: number;
  acknowledgedAt: number | null;
  sosRecordId: string | null;
  securityEventId: string | null;
  securityEventType: string | null;
  distanceMeters: number | null;
  accuracyMeters: number | null;
  isLocalDemo: boolean;
  locationStatus: SafetyLocationStatus | null;
  location: GpsFix | null;
  locationError: string | null;
  healthSummary: SafetyHealthSummary | null;
}

export const FAMILY_ALERTS_STORAGE_KEY = "rideguard.familyAlerts";
export const SAFETY_UPDATED_EVENT = "rideguard:safety-updated";
const MAX_ALERTS = 20;

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function emitSafetyUpdated() {
  if (!hasWindow()) return;
  try {
    window.dispatchEvent(new CustomEvent(SAFETY_UPDATED_EVENT));
  } catch {
    // ignore event dispatch errors
  }
}

function generateAlertId(prefix: FamilyAlertKind): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

function normalizeAlert(raw: z.infer<typeof rawFamilyAlertSchema>, index: number): SafetyFamilyAlert {
  const kind: FamilyAlertKind = raw.kind ?? "health";
  const safePartSlug = raw.part.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || "item";
  return {
    id: raw.id ?? `${kind}-${safePartSlug}-${raw.at}-${index}`,
    kind,
    part: raw.part,
    issue: raw.issue,
    action: raw.action,
    urgency: raw.urgency,
    at: raw.at,
    acknowledgedAt: raw.acknowledgedAt ?? null,
    sosRecordId: raw.sosRecordId ?? null,
    securityEventId: raw.securityEventId ?? null,
    securityEventType: raw.securityEventType ?? null,
    distanceMeters: raw.distanceMeters ?? null,
    accuracyMeters: raw.accuracyMeters ?? null,
    isLocalDemo: raw.isLocalDemo ?? kind === "security",
    locationStatus: raw.locationStatus ?? null,
    location: raw.location ?? null,
    locationError: raw.locationError ?? null,
    healthSummary: raw.healthSummary ?? null,
  };
}

export function readSafetyFamilyAlerts(): SafetyFamilyAlert[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(FAMILY_ALERTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: SafetyFamilyAlert[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const check = rawFamilyAlertSchema.safeParse(parsed[i]);
      if (check.success) {
        results.push(normalizeAlert(check.data, i));
      }
    }
    return results;
  } catch {
    return [];
  }
}

function writeSafetyFamilyAlerts(alerts: SafetyFamilyAlert[]): SafetyFamilyAlert[] {
  const trimmed = alerts.slice(0, MAX_ALERTS);
  if (!hasWindow()) return trimmed;
  try {
    window.localStorage.setItem(FAMILY_ALERTS_STORAGE_KEY, JSON.stringify(trimmed));
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
  return trimmed;
}

export function createHealthFamilyAlerts(
  alerts: Array<{
    part: string;
    issue: string;
    action: string;
    urgency: FamilyAlertUrgency;
  }>,
): SafetyFamilyAlert[] {
  const now = Date.now();
  const existing = readSafetyFamilyAlerts().filter(
    (a) => !(a.kind === "health" && alerts.some((n) => n.part === a.part)),
  );
  const created: SafetyFamilyAlert[] = alerts.map((a, idx) => ({
    id: generateAlertId("health") + `-${idx}`,
    kind: "health",
    part: a.part,
    issue: a.issue,
    action: a.action,
    urgency: a.urgency,
    at: now,
    acknowledgedAt: null,
    sosRecordId: null,
    securityEventId: null,
    securityEventType: null,
    distanceMeters: null,
    accuracyMeters: null,
    isLocalDemo: false,
    locationStatus: null,
    location: null,
    locationError: null,
    healthSummary: null,
  }));
  return writeSafetyFamilyAlerts([...created, ...existing]);
}

export interface CreateSosFamilyAlertInput {
  sosRecordId: string;
  activatedAt: number;
  locationStatus: SafetyLocationStatus;
  location: GpsFix | null;
  locationError: string | null;
  healthSummary: SafetyHealthSummary;
}

export function createSosFamilyAlert(input: CreateSosFamilyAlertInput): SafetyFamilyAlert {
  const existing = readSafetyFamilyAlerts().filter(
    (a) => a.sosRecordId !== input.sosRecordId,
  );

  const locationSummary =
    input.location !== null
      ? `GPS (${input.locationStatus}): ${input.location.latitude.toFixed(5)}, ${input.location.longitude.toFixed(5)} (±${Math.round(input.location.accuracy)}m)`
      : `GPS unavailable (${input.locationError ?? "permission denied or unavailable"})`;

  const healthLine =
    input.healthSummary.faults > 0 || input.healthSummary.warnings > 0
      ? `Scooter check: ${input.healthSummary.faults} fault(s), ${input.healthSummary.warnings} warning(s).`
      : "Scooter check: all 17 monitored parts OK.";

  const alert: SafetyFamilyAlert = {
    id: generateAlertId("sos"),
    kind: "sos",
    part: "Emergency SOS",
    issue: `SOS confirmed on device. ${locationSummary}`,
    action: `${healthLine} Saved locally — tap Call 112 or share manually with family.`,
    urgency: "stop",
    at: input.activatedAt,
    acknowledgedAt: null,
    sosRecordId: input.sosRecordId,
    securityEventId: null,
    securityEventType: null,
    distanceMeters: null,
    accuracyMeters: input.location?.accuracy ?? null,
    isLocalDemo: false,
    locationStatus: input.locationStatus,
    location: input.location,
    locationError: input.locationError,
    healthSummary: input.healthSummary,
  };

  writeSafetyFamilyAlerts([alert, ...existing]);
  return alert;
}

export interface CreateSecurityFamilyAlertInput {
  securityEventId: string;
  eventType: "suspicious-movement" | "geofence-exit";
  timestamp: number;
  location: GpsFix | null;
  distanceMeters: number | null;
  accuracyMeters: number | null;
  summary: string;
}

export function createSecurityFamilyAlert(
  input: CreateSecurityFamilyAlertInput,
): SafetyFamilyAlert {
  const existing = readSafetyFamilyAlerts().filter(
    (a) => a.securityEventId !== input.securityEventId,
  );

  const label =
    input.eventType === "suspicious-movement"
      ? "Suspicious Movement"
      : "Geofence Boundary Crossed";

  const distText =
    input.distanceMeters !== null ? `${Math.round(input.distanceMeters)} m moved` : "distance n/a";
  const accText =
    input.accuracyMeters !== null ? `±${Math.round(input.accuracyMeters)} m accuracy` : "accuracy n/a";
  const coordText = input.location
    ? `${input.location.latitude.toFixed(5)}, ${input.location.longitude.toFixed(5)}`
    : "Location unavailable";

  const alert: SafetyFamilyAlert = {
    id: generateAlertId("security"),
    kind: "security",
    part: `Security · ${label}`,
    issue: `Local demonstration alert: ${input.summary} (${distText}, ${accText}, GPS: ${coordText}).`,
    action:
      "Saved locally on this device only (no SMS, WhatsApp, or push delivery). Check your vehicle or acknowledge/dismiss here.",
    urgency: input.eventType === "suspicious-movement" ? "stop" : "soon",
    at: input.timestamp,
    acknowledgedAt: null,
    sosRecordId: null,
    securityEventId: input.securityEventId,
    securityEventType: input.eventType,
    distanceMeters: input.distanceMeters,
    accuracyMeters: input.accuracyMeters,
    isLocalDemo: true,
    locationStatus: input.location ? "live" : "unavailable",
    location: input.location,
    locationError: input.location ? null : "GPS unavailable",
    healthSummary: null,
  };

  writeSafetyFamilyAlerts([alert, ...existing]);
  return alert;
}

export function acknowledgeFamilyAlert(id: string): SafetyFamilyAlert[] {
  const now = Date.now();
  const next = readSafetyFamilyAlerts().map((a) =>
    a.id === id && a.acknowledgedAt === null ? { ...a, acknowledgedAt: now } : a,
  );
  return writeSafetyFamilyAlerts(next);
}

export function dismissFamilyAlert(id: string): SafetyFamilyAlert[] {
  const next = readSafetyFamilyAlerts().filter((a) => a.id !== id);
  return writeSafetyFamilyAlerts(next);
}

export function clearSafetyFamilyAlerts(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(FAMILY_ALERTS_STORAGE_KEY);
    emitSafetyUpdated();
  } catch {
    // ignore storage errors
  }
}
