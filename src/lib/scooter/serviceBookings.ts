export type ServiceCenterType = "authorized" | "local" | "doorstep";

export interface ServiceBooking {
  id: string;
  partId: string;
  partName: string;
  status: "ok" | "warn" | "fault";
  issue: string;
  action: string;
  urgency: "ride" | "soon" | "stop";
  serviceType: ServiceCenterType;
  slot: string;
  doorstepPickup: boolean;
  notes: string;
  createdAt: number;
}

export interface CreateServiceBookingInput {
  partId: string;
  partName: string;
  status: "ok" | "warn" | "fault";
  issue: string;
  action: string;
  urgency: "ride" | "soon" | "stop";
  serviceType: ServiceCenterType;
  slot: string;
  doorstepPickup: boolean;
  notes: string;
}

const KEY = "rideguard.serviceBookings";

export function readServiceBookings(): ServiceBooking[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as ServiceBooking[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function createServiceBooking(input: CreateServiceBookingInput): ServiceBooking {
  const booking: ServiceBooking = {
    ...input,
    id: `RG-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    createdAt: Date.now(),
  };
  const next = [booking, ...readServiceBookings()].slice(0, 20);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  }
  return booking;
}

export function cancelServiceBooking(id: string): ServiceBooking[] {
  const next = readServiceBookings().filter((b) => b.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  }
  return next;
}
