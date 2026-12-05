// Issues shared from the 3D screen and safety alerts (kept on this device).
import {
  clearSafetyFamilyAlerts,
  createHealthFamilyAlerts,
  readSafetyFamilyAlerts,
  type SafetyFamilyAlert,
} from "@/lib/safety/familyAlerts";

export type FamilyAlert = SafetyFamilyAlert;

export function readFamilyAlerts(): FamilyAlert[] {
  return readSafetyFamilyAlerts();
}

export function shareWithFamily(
  alerts: Array<Pick<FamilyAlert, "part" | "issue" | "action" | "urgency">>,
) {
  createHealthFamilyAlerts(alerts);
}

export function clearFamilyAlerts() {
  clearSafetyFamilyAlerts();
}
