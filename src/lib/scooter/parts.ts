// Simulated vehicle data for the RideGuard 3D condition screen.
// Pure TypeScript: no React, no three.js. The scene and the assistant only read this.

export type Status = "ok" | "warn" | "fault";
export type Urgency = "ride" | "soon" | "stop";
export type Lang = "en" | "ta";
export type Group = "light" | "tyre" | "brake" | "engine" | "battery" | "other";

export type PartId =
  | "headlight"
  | "taillight"
  | "indicatorL"
  | "indicatorR"
  | "tyreFront"
  | "tyreRear"
  | "brakeFront"
  | "brakeRear"
  | "battery"
  | "engine"
  | "belt"
  | "sparkPlug"
  | "airFilter"
  | "carburettor"
  | "oil"
  | "horn"
  | "mirrors";

export interface Scenario {
  /** What is wrong (or "all fine"), in plain words. */
  issue: string;
  /** Why it happens. */
  cause: string;
  /** What the owner should do. */
  action: string;
  urgency: Urgency;
}

export interface PartInfo {
  id: PartId;
  name: Record<Lang, string>;
  group: Group;
  /** Small part shown separately in the engine close-up. */
  engineSub: boolean;
  /** Point the camera looks at, in scene units. */
  anchor: [number, number, number];
  /** Direction from the anchor towards the camera when zoomed in. */
  view: [number, number, number];
  scenarios: Record<Status, Scenario>;
}

const ok = (issue: string): Scenario => ({ issue, cause: "No problem found.", action: "Nothing to do.", urgency: "ride" });

export const PARTS: PartInfo[] = [
  {
    id: "headlight",
    name: { en: "Headlight", ta: "முன் விளக்கு" },
    group: "light",
    engineSub: false,
    anchor: [1.2, 1.55, 0],
    view: [1, 0.3, 0.6],
    scenarios: {
      ok: ok("Headlight is bright."),
      warn: { issue: "Headlight is dim.", cause: "The bulb is getting old.", action: "Change the bulb at your next service.", urgency: "soon" },
      fault: { issue: "Headlight is not working.", cause: "The bulb has burnt out.", action: "Do not ride at night. Change the bulb today.", urgency: "stop" },
    },
  },
  {
    id: "taillight",
    name: { en: "Tail light", ta: "பின் விளக்கு" },
    group: "light",
    engineSub: false,
    anchor: [-1.68, 1.22, 0],
    view: [-1, 0.3, 0.5],
    scenarios: {
      ok: ok("Tail light is working."),
      warn: { issue: "Tail light flickers.", cause: "A loose wire.", action: "Get the wire checked soon.", urgency: "soon" },
      fault: { issue: "Tail light is not working.", cause: "The bulb has failed.", action: "Vehicles behind cannot see you. Change the bulb before riding at night.", urgency: "stop" },
    },
  },
  {
    id: "indicatorL",
    name: { en: "Left indicator", ta: "இடது இண்டிகேட்டர்" },
    group: "light",
    engineSub: false,
    anchor: [1.12, 1.42, -0.34],
    view: [0.7, 0.3, -1],
    scenarios: {
      ok: ok("Left indicator is blinking fine."),
      warn: { issue: "Left indicator blinks fast.", cause: "The bulb is weak.", action: "Change the bulb soon.", urgency: "soon" },
      fault: { issue: "Left indicator is not working.", cause: "The bulb has burnt out.", action: "Use hand signals. Change the bulb today.", urgency: "stop" },
    },
  },
  {
    id: "indicatorR",
    name: { en: "Right indicator", ta: "வலது இண்டிகேட்டர்" },
    group: "light",
    engineSub: false,
    anchor: [1.12, 1.42, 0.34],
    view: [0.7, 0.3, 1],
    scenarios: {
      ok: ok("Right indicator is blinking fine."),
      warn: { issue: "Right indicator blinks fast.", cause: "The bulb is weak.", action: "Change the bulb soon.", urgency: "soon" },
      fault: { issue: "Right indicator is not working.", cause: "The bulb has burnt out.", action: "Use hand signals. Change the bulb today.", urgency: "stop" },
    },
  },
  {
    id: "tyreFront",
    name: { en: "Front tyre", ta: "முன் டயர்" },
    group: "tyre",
    engineSub: false,
    anchor: [1.35, 0.55, 0],
    view: [0.6, 0.25, 1],
    scenarios: {
      ok: ok("Front tyre air is good, 29 psi."),
      warn: { issue: "Front tyre air is low, 24 psi.", cause: "Air slowly leaks out over time.", action: "Fill air at a petrol bunk today.", urgency: "soon" },
      fault: { issue: "Front tyre is flat.", cause: "A puncture.", action: "Do not ride. Get the puncture fixed.", urgency: "stop" },
    },
  },
  {
    id: "tyreRear",
    name: { en: "Rear tyre", ta: "பின் டயர்" },
    group: "tyre",
    engineSub: false,
    anchor: [-1.25, 0.55, 0],
    view: [-0.6, 0.25, 1],
    scenarios: {
      ok: ok("Rear tyre air is good, 32 psi."),
      warn: { issue: "Rear tyre air is low, 24 psi.", cause: "Air slowly leaks out over time.", action: "Fill air to 32 psi at a petrol bunk today.", urgency: "soon" },
      fault: { issue: "Rear tyre is flat.", cause: "A puncture.", action: "Do not ride. Get the puncture fixed.", urgency: "stop" },
    },
  },
  {
    id: "brakeFront",
    name: { en: "Front brake", ta: "முன் பிரேக்" },
    group: "brake",
    engineSub: false,
    anchor: [1.35, 0.55, 0.16],
    view: [0.3, 0.2, 1],
    scenarios: {
      ok: ok("Front brake is strong, pads 72 percent."),
      warn: { issue: "Front brake pads are wearing thin.", cause: "Normal use over many kilometres.", action: "Change the brake pads at your next service.", urgency: "soon" },
      fault: { issue: "Front brake is weak.", cause: "Brake pads are finished.", action: "Do not ride. Change the brake pads now.", urgency: "stop" },
    },
  },
  {
    id: "brakeRear",
    name: { en: "Rear brake", ta: "பின் பிரேக்" },
    group: "brake",
    engineSub: false,
    anchor: [-1.25, 0.55, 0.16],
    view: [-0.3, 0.2, 1],
    scenarios: {
      ok: ok("Rear brake is strong."),
      warn: { issue: "Rear brake feels loose.", cause: "The brake shoe is wearing out.", action: "Get the brake tightened soon.", urgency: "soon" },
      fault: { issue: "Rear brake is not holding.", cause: "Brake shoes are finished.", action: "Do not ride. Get the brake fixed now.", urgency: "stop" },
    },
  },
  {
    id: "battery",
    name: { en: "Battery", ta: "பேட்டரி" },
    group: "battery",
    engineSub: false,
    anchor: [0.25, 0.62, 0],
    view: [0.2, 0.5, 1],
    scenarios: {
      ok: ok("Battery is full, 12.6 volts."),
      warn: { issue: "Battery is getting weak, 11.9 volts.", cause: "The battery is old.", action: "Get the battery tested at your next service.", urgency: "soon" },
      fault: { issue: "Battery is dead.", cause: "The battery cannot hold charge.", action: "The scooter may not start. Replace the battery.", urgency: "stop" },
    },
  },
  {
    id: "engine",
    name: { en: "Engine", ta: "இன்ஜின்" },
    group: "engine",
    engineSub: true,
    anchor: [-0.75, 0.78, 0.05],
    view: [-0.2, 0.45, 1],
    scenarios: {
      ok: ok("Engine is running well, 78 degrees."),
      warn: { issue: "Engine is running hot, 98 degrees.", cause: "Long ride in traffic or low oil.", action: "Let it cool and check the oil.", urgency: "soon" },
      fault: { issue: "Engine is overheating.", cause: "Very low oil or a cooling problem.", action: "Stop and switch off. Call a mechanic.", urgency: "stop" },
    },
  },
  {
    id: "belt",
    name: { en: "Belt / CVT", ta: "பெல்ட்" },
    group: "engine",
    engineSub: true,
    anchor: [-0.75, 0.6, -0.28],
    view: [-0.2, 0.3, -1],
    scenarios: {
      ok: ok("Drive belt is fine."),
      warn: { issue: "Drive belt is wearing.", cause: "Normal wear after many kilometres.", action: "Get the belt checked at your next service.", urgency: "soon" },
      fault: { issue: "Drive belt is about to break.", cause: "The belt is cracked.", action: "Do not ride. Replace the belt.", urgency: "stop" },
    },
  },
  {
    id: "sparkPlug",
    name: { en: "Spark plug", ta: "ஸ்பார்க் பிளக்" },
    group: "engine",
    engineSub: true,
    anchor: [-0.58, 1.08, 0.14],
    view: [0.1, 0.6, 1],
    scenarios: {
      ok: ok("Spark plug is fine."),
      warn: { issue: "Spark plug is worn.", cause: "It is old, so the spark is weak.", action: "Replace the spark plug at your next service.", urgency: "soon" },
      fault: { issue: "Spark plug is not sparking.", cause: "The plug is dirty or broken.", action: "The engine may stop. Replace the spark plug now.", urgency: "stop" },
    },
  },
  {
    id: "airFilter",
    name: { en: "Air filter", ta: "ஏர் ஃபில்டர்" },
    group: "engine",
    engineSub: true,
    anchor: [-1.0, 1.02, -0.18],
    view: [-0.3, 0.6, -1],
    scenarios: {
      ok: ok("Air filter is clean."),
      warn: { issue: "Air filter is dirty.", cause: "Dust from the road.", action: "Clean or change the air filter soon. It will save petrol.", urgency: "soon" },
      fault: { issue: "Air filter is blocked.", cause: "Too much dust.", action: "Engine power is low. Change the air filter now.", urgency: "stop" },
    },
  },
  {
    id: "carburettor",
    name: { en: "Carburettor / injector", ta: "கார்பரேட்டர்" },
    group: "engine",
    engineSub: true,
    anchor: [-0.82, 0.96, 0.02],
    view: [0, 0.6, 1],
    scenarios: {
      ok: ok("Fuel supply is fine."),
      warn: { issue: "Fuel mix is not right.", cause: "Dirt in the carburettor.", action: "Get it cleaned at your next service.", urgency: "soon" },
      fault: { issue: "Fuel is not reaching the engine.", cause: "The carburettor is blocked.", action: "Do not ride. Get it cleaned now.", urgency: "stop" },
    },
  },
  {
    id: "oil",
    name: { en: "Engine oil", ta: "இன்ஜின் ஆயில்" },
    group: "engine",
    engineSub: true,
    anchor: [-0.72, 0.42, 0.08],
    view: [0, -0.1, 1],
    scenarios: {
      ok: ok("Oil level is good."),
      warn: { issue: "Oil level is low.", cause: "Oil burns slowly over time.", action: "Top up the engine oil soon.", urgency: "soon" },
      fault: { issue: "Oil is almost empty.", cause: "A leak or no oil change for long.", action: "Do not ride. Fill oil now or the engine can be damaged.", urgency: "stop" },
    },
  },
  {
    id: "horn",
    name: { en: "Horn", ta: "ஹார்ன்" },
    group: "other",
    engineSub: false,
    anchor: [1.22, 1.02, 0],
    view: [1, 0.1, 0.5],
    scenarios: {
      ok: ok("Horn is loud."),
      warn: { issue: "Horn sound is weak.", cause: "A loose wire or weak battery.", action: "Get the horn checked soon.", urgency: "soon" },
      fault: { issue: "Horn is not working.", cause: "The horn wire is cut.", action: "Get the horn fixed before riding in traffic.", urgency: "stop" },
    },
  },
  {
    id: "mirrors",
    name: { en: "Mirrors", ta: "கண்ணாடி" },
    group: "other",
    engineSub: false,
    anchor: [0.88, 2.12, 0],
    view: [0.6, 0.5, 1],
    scenarios: {
      ok: ok("Both mirrors are fine."),
      warn: { issue: "A mirror is loose.", cause: "The screw has come loose.", action: "Tighten the mirror.", urgency: "soon" },
      fault: { issue: "A mirror is broken.", cause: "It was hit.", action: "You cannot see behind. Replace the mirror.", urgency: "stop" },
    },
  },
];

export const PART_IDS: PartId[] = PARTS.map((p) => p.id);
export const PART_BY_ID: Record<PartId, PartInfo> = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartInfo>;
export const ENGINE_PARTS: PartId[] = PARTS.filter((p) => p.engineSub).map((p) => p.id);

export type Condition = Record<PartId, Status>;

/** Every part OK — what the demo switch shows when demo problems are off. */
export function okCondition(): Condition {
  return Object.fromEntries(PART_IDS.map((id) => [id, "ok"])) as Condition;
}

/** The demo state shown on first load. */
export function demoCondition(): Condition {
  const c = okCondition();
  c.tyreRear = "warn";
  c.taillight = "fault";
  c.sparkPlug = "warn";
  c.airFilter = "warn";
  return c;
}

const ORDER: Status[] = ["ok", "warn", "fault"];
export function nextStatus(s: Status): Status {
  return ORDER[(ORDER.indexOf(s) + 1) % ORDER.length];
}

export const SEVERITY: Record<Status, number> = { ok: 0, warn: 1, fault: 2 };
const URGENCY_RANK: Record<Urgency, number> = { ride: 0, soon: 1, stop: 2 };

export interface PartReport extends Scenario {
  id: PartId;
  name: string;
  status: Status;
}

export function report(id: PartId, condition: Condition, lang: Lang = "en"): PartReport {
  const part = PART_BY_ID[id];
  const status = condition[id];
  return { id, name: part.name[lang], status, ...part.scenarios[status] };
}

/** Worst first: faults, then warnings, then by urgency. OK parts are left out. */
export function problems(condition: Condition, lang: Lang = "en", ids: PartId[] = PART_IDS): PartReport[] {
  return ids
    .map((id) => report(id, condition, lang))
    .filter((r) => r.status !== "ok")
    .sort((a, b) => SEVERITY[b.status] - SEVERITY[a.status] || URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency]);
}

export function worstIn(ids: PartId[], condition: Condition): PartId {
  return ids.reduce((best, id) => (SEVERITY[condition[id]] > SEVERITY[condition[best]] ? id : best), ids[0]);
}

export const GROUP_PARTS: Record<Exclude<Group, "other">, PartId[]> = {
  light: ["headlight", "taillight", "indicatorL", "indicatorR"],
  tyre: ["tyreFront", "tyreRear"],
  brake: ["brakeFront", "brakeRear"],
  engine: ENGINE_PARTS,
  battery: ["battery"],
};

export const URGENCY_TEXT: Record<Urgency, Record<Lang, string>> = {
  ride: { en: "Safe to ride", ta: "ஓட்டலாம்" },
  soon: { en: "Service soon", ta: "சீக்கிரம் சர்வீஸ்" },
  stop: { en: "Do not ride", ta: "ஓட்ட வேண்டாம்" },
};

export const STATUS_WORD: Record<Status, Record<Lang, string>> = {
  ok: { en: "OK", ta: "சரி" },
  warn: { en: "Check soon", ta: "கவனிக்கணும்" },
  fault: { en: "Problem", ta: "பிரச்சனை" },
};

export const SCOOTER_CONDITION_STORAGE_KEY = "rideguard.condition";

function isStatus(value: unknown): value is Status {
  return value === "ok" || value === "warn" || value === "fault";
}

/** Reads the latest WonderSnap scooter condition snapshot from localStorage, falling back to demoCondition(). */
export function readScooterCondition(): Condition {
  const base = demoCondition();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(SCOOTER_CONDITION_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return base;
    for (const id of PART_IDS) {
      if (isStatus(parsed[id])) {
        base[id] = parsed[id];
      }
    }
    return base;
  } catch {
    return base;
  }
}

export type Severity = "normal" | "medium" | "high";

export function severityForStatus(status: Status): Severity {
  if (status === "fault") return "high";
  if (status === "warn") return "medium";
  return "normal";
}

export const RIDE_SAFETY_DETAIL: Record<Urgency, Record<Lang, string>> = {
  ride: {
    en: "Safe to ride.",
    ta: "வண்டியை பாதுகாப்பாக ஓட்டலாம்.",
  },
  soon: {
    en: "Safe for short rides, but get this serviced soon.",
    ta: "கவனமாக ஓட்டலாம்; விரைவில் சர்வீஸ் செய்யுங்கள்.",
  },
  stop: {
    en: "Do not ride until this issue is fixed.",
    ta: "சரி செய்யும் வரை வண்டியை ஓட்ட வேண்டாம்.",
  },
};

export function rideSafetyForUrgency(urgency: Urgency, lang: Lang = "en"): string {
  return RIDE_SAFETY_DETAIL[urgency][lang];
}

export interface ApiHealthReport {
  id: PartId;
  name: string;
  status: Status;
  severity: Severity;
  issue: string;
  cause: string;
  action: string;
  urgency: Urgency;
  rideSafety: string;
}

export interface ScooterSummaryPayload {
  totalParts: number;
  okCount: number;
  warningCount: number;
  faultCount: number;
  okParts: string[];
  warningParts: string[];
  faultParts: string[];
  highestPriorityPartId: PartId | null;
  overallRideSafety: string;
}

export interface FullScanPayload {
  okParts: string[];
  warningParts: string[];
  faultParts: string[];
  highestPriorityIssues: ApiHealthReport[];
  recommendedRideSafety: string;
}

export function buildSelectedPartContext(
  id: PartId,
  condition: Condition = readScooterCondition(),
  lang: Lang = "en",
): ApiHealthReport {
  const rep = report(id, condition, lang);
  return {
    id: rep.id,
    name: rep.name,
    status: rep.status,
    severity: severityForStatus(rep.status),
    issue: rep.issue,
    cause: rep.cause,
    action: rep.action,
    urgency: rep.urgency,
    rideSafety: rideSafetyForUrgency(rep.urgency, lang),
  };
}

/** Formats all 17 monitored parts into the report payload expected by /api/public/ask. */
export function buildScooterHealthReports(condition: Condition = readScooterCondition()): ApiHealthReport[] {
  return PART_IDS.map((id) => buildSelectedPartContext(id, condition, "en"));
}

export function buildScooterSummary(condition: Condition = readScooterCondition()): ScooterSummaryPayload {
  const reports = buildScooterHealthReports(condition);
  const okParts = reports.filter((r) => r.status === "ok").map((r) => r.name);
  const warningParts = reports.filter((r) => r.status === "warn").map((r) => r.name);
  const faultParts = reports.filter((r) => r.status === "fault").map((r) => r.name);
  const activeProblems = problems(condition, "en");
  const top = activeProblems[0] ?? null;
  const overallRideSafety =
    faultParts.length > 0
      ? top?.urgency === "stop"
        ? `Do not ride until urgent issues (${faultParts.join(", ")}) are fixed.`
        : `Resolve critical issues (${faultParts.join(", ")}) before riding.`
      : warningParts.length > 0
        ? `Safe for short rides; service ${warningParts.join(", ")} soon.`
        : "All 17 monitored parts are healthy. Safe to ride.";

  return {
    totalParts: reports.length,
    okCount: okParts.length,
    warningCount: warningParts.length,
    faultCount: faultParts.length,
    okParts,
    warningParts,
    faultParts,
    highestPriorityPartId: top?.id ?? null,
    overallRideSafety,
  };
}

export function buildFullScanReport(condition: Condition = readScooterCondition()): FullScanPayload {
  const summary = buildScooterSummary(condition);
  const highestPriorityIssues = problems(condition, "en").map((p) =>
    buildSelectedPartContext(p.id, condition, "en"),
  );
  return {
    okParts: summary.okParts,
    warningParts: summary.warningParts,
    faultParts: summary.faultParts,
    highestPriorityIssues,
    recommendedRideSafety: summary.overallRideSafety,
  };
}

export function summarizeCondition(condition: Condition = readScooterCondition()): {
  faults: number;
  warnings: number;
  topProblem: PartReport | null;
} {
  let faults = 0;
  let warnings = 0;
  for (const id of PART_IDS) {
    if (condition[id] === "fault") faults++;
    else if (condition[id] === "warn") warnings++;
  }
  const activeProblems = problems(condition, "en");
  return {
    faults,
    warnings,
    topProblem: activeProblems[0] ?? null,
  };
}

export function sanitizeForSpeech(text: string): string {
  return String(text || "")
    .replace(/\*\*+/g, "")
    .replace(
      /(?:\b(?:WHAT IS WRONG|WHY DOES IT MATTER|WHAT SHOULD THE RIDER DO|WHAT TO DO|RIDE SAFETY|SAFETY WARNING)\s*(?:\?\s*[:·-]?|[:·-])|\b(?:WHAT IS WRONG\?|WHY DOES IT MATTER\?|WHAT SHOULD THE RIDER DO\?)|\bWHY\s*[:·-])\s*/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
}

export function buildConversationalFallback(
  partId: PartId | null,
  question: string,
  condition: Condition,
  lang: Lang = "en",
): { answer: string; safetyWarning: string | null } {
  const q = String(question || "").toLowerCase();
  if (partId && PART_BY_ID[partId]) {
    const rep = buildSelectedPartContext(partId, condition, lang);
    const isWhy = /\bwhy\b|ஏன்|क्यों|ఎందుకు|എന്തുകൊണ്ട്|ಯಾಕೆ/.test(q);
    const isTrip = /\b(travel|trip|km|kilomet|far|safe|ride)\b|ஓட்டலாமா|பாதுகாப்பா/.test(q);
    const isTodo = /\b(what should i do|what do i do|how to fix|fix|repair|service)\b|என்ன செய்ய/.test(q);

    const safetyWarning =
      rep.status === "fault" || rep.urgency === "stop" ? rep.rideSafety : null;

    if (lang === "ta") {
      const lead = safetyWarning ? `பாதுகாப்பு எச்சரிக்கை: ${safetyWarning} ` : "";
      return {
        safetyWarning,
        answer: `${lead}${rep.name}: ${rep.issue} ${rep.action} ${!safetyWarning ? rep.rideSafety : ""}`.trim(),
      };
    }

    if (rep.status === "fault") {
      return {
        safetyWarning,
        answer: `Safety warning: ${rep.rideSafety} Simulated telemetry shows a fault on your ${rep.name}: ${rep.issue} Possible reason: ${rep.cause} ${rep.action}`,
      };
    }
    if (isWhy) {
      return {
        safetyWarning,
        answer:
          rep.status === "ok"
            ? `Your ${rep.name} is healthy right now (${rep.issue}) with no issue detected in simulated telemetry.`
            : `The ${rep.name} warning appears because ${rep.cause.charAt(0).toLowerCase() + rep.cause.slice(1)} (${rep.issue}) ${rep.action}`,
      };
    }
    if (isTrip) {
      return {
        safetyWarning,
        answer:
          rep.status === "ok"
            ? `Yes, your ${rep.name} looks healthy in simulated telemetry (${rep.issue}) and is safe for your ride. Just double-check any other flagged parts before a long trip.`
            : `Based on the current warning on your ${rep.name} (${rep.issue}), I recommend addressing it before a longer trip. ${rep.action} ${rep.rideSafety}`,
      };
    }
    if (isTodo) {
      return {
        safetyWarning,
        answer: `For your ${rep.name} (${rep.issue}), here is what I recommend: ${rep.action} ${rep.rideSafety}`,
      };
    }
    if (rep.status === "ok") {
      return {
        safetyWarning,
        answer: `Your ${rep.name} is doing well! Simulated telemetry reads: ${rep.issue} No issue is detected right now, so follow your regular service schedule. Safe to ride!`,
      };
    }
    return {
      safetyWarning,
      answer: `Your ${rep.name} currently has a warning: ${rep.issue} ${rep.cause} ${rep.action} ${rep.rideSafety}`,
    };
  }

  const summary = buildScooterSummary(condition);
  if (/(mileage|fuel|petrol|efficiency|average)/i.test(q)) {
    return {
      safetyWarning: null,
      answer: `To get better fuel efficiency on a 125 cc scooter, keep tyre pressures at 29 psi front and 32 psi rear, keep your air filter clean, ride smoothly, and stay on top of engine oil changes. Right now simulated warnings on ${summary.warningParts.join(", ") || "none"} are also worth checking.`,
    };
  }
  if (/(service|interval|maintenance|schedule|checkup|long ride|road safety|helmet)/i.test(q)) {
    return {
      safetyWarning: summary.faultCount > 0 ? summary.overallRideSafety : null,
      answer: `For a 125 cc scooter, periodic service every 3,000 to 4,000 km keeps engine oil, spark plug, air filter, brakes, and CVT belt in top shape. Currently, simulated telemetry shows ${summary.faultCount} fault (${summary.faultParts.join(", ") || "none"}) and ${summary.warningCount} warning items (${summary.warningParts.join(", ") || "none"}).`,
    };
  }
  return {
    safetyWarning: null,
    answer: `I'm Kavi, your RideGuard 125 cc scooter companion! I can help with your scooter's 17 monitored parts, maintenance tips, fuel efficiency, and riding safety. Right now, simulated telemetry shows ${summary.okCount} parts OK, ${summary.warningCount} warnings, and ${summary.faultCount} fault (${summary.faultParts.join(", ") || "none"}).`,
  };
}
