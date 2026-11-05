// Issues shared from the 3D screen to the Family screen (kept on this phone).
export interface FamilyAlert {
  part: string;
  issue: string;
  action: string;
  urgency: "ride" | "soon" | "stop";
  at: number;
}

const KEY = "rideguard.familyAlerts";

export function readFamilyAlerts(): FamilyAlert[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as FamilyAlert[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function shareWithFamily(alerts: Omit<FamilyAlert, "at">[]) {
  const now = Date.now();
  const existing = readFamilyAlerts().filter((a) => !alerts.some((n) => n.part === a.part));
  const next = [...alerts.map((a) => ({ ...a, at: now })), ...existing].slice(0, 10);
  window.localStorage.setItem(KEY, JSON.stringify(next));
}

export function clearFamilyAlerts() {
  window.localStorage.removeItem(KEY);
}
