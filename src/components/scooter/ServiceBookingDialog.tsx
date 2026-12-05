import { useEffect, useState, type FormEvent } from "react";
import { Wrench, CheckCircle2, Trash2, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { RideguardBridgePayload } from "@/lib/scooter/rideguardBridge";
import {
  cancelServiceBooking,
  createServiceBooking,
  readServiceBookings,
  type ServiceBooking,
  type ServiceCenterType,
} from "@/lib/scooter/serviceBookings";

interface ServiceBookingDialogProps {
  open: boolean;
  payload: RideguardBridgePayload | null;
  onOpenChange: (open: boolean) => void;
}

const SERVICE_OPTIONS: { value: ServiceCenterType; label: string; hint: string }[] = [
  {
    value: "authorized",
    label: "Authorized Service Centre",
    hint: "Genuine parts & full diagnostic check",
  },
  {
    value: "local",
    label: "Trusted Local Mechanic",
    hint: "Fast turnaround for tyres, bulbs & brakes",
  },
  { value: "doorstep", label: "Doorstep Mobile Mechanic", hint: "Technician visits your location" },
];

const TIME_SLOTS = [
  "Today · 4:00 PM – 6:00 PM",
  "Tomorrow · 9:30 AM – 11:30 AM",
  "Tomorrow · 2:00 PM – 4:00 PM",
];

const URGENCY_LABEL: Record<"ride" | "soon" | "stop", string> = {
  ride: "Safe to ride",
  soon: "Service soon",
  stop: "Do not ride",
};

export function ServiceBookingDialog({ open, payload, onOpenChange }: ServiceBookingDialogProps) {
  const [serviceType, setServiceType] = useState<ServiceCenterType>("authorized");
  const [slot, setSlot] = useState(TIME_SLOTS[0]);
  const [doorstepPickup, setDoorstepPickup] = useState(false);
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState<ServiceBooking | null>(null);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);

  useEffect(() => {
    if (!open) return;
    setBookings(readServiceBookings());
    setConfirmed(null);
    setNotes("");
    if (payload?.urgency === "stop") {
      setServiceType("doorstep");
      setDoorstepPickup(true);
    } else {
      setServiceType("authorized");
      setDoorstepPickup(false);
    }
    setSlot(TIME_SLOTS[0]);
  }, [open, payload]);

  if (!payload) return null;

  const partLabel = payload.name || payload.part;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!payload) return;
    const created = createServiceBooking({
      partId: payload.part,
      partName: partLabel,
      status: payload.status,
      issue: payload.issue,
      action: payload.action,
      urgency: payload.urgency,
      serviceType,
      slot,
      doorstepPickup,
      notes: notes.trim(),
    });
    setConfirmed(created);
    setBookings(readServiceBookings());
  }

  function handleCancelBooking(id: string) {
    setBookings(cancelServiceBooking(id));
    if (confirmed?.id === id) setConfirmed(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" aria-hidden="true" />
            Book scooter service
          </DialogTitle>
          <DialogDescription>
            Schedule inspection or repair based on Kavi&apos;s diagnostic report for your{" "}
            {partLabel.toLowerCase()}.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border bg-muted/40 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{partLabel}</span>
            <span
              className={
                "rounded-full px-2.5 py-0.5 text-xs font-semibold " +
                (payload.urgency === "stop"
                  ? "bg-destructive/15 text-destructive"
                  : payload.urgency === "soon"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300")
              }
            >
              {URGENCY_LABEL[payload.urgency]}
            </span>
          </div>
          {payload.issue && <p className="mt-1.5 text-foreground">{payload.issue}</p>}
          {payload.action && <p className="mt-1 text-xs text-muted-foreground">{payload.action}</p>}
        </div>

        {confirmed ? (
          <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              Service request confirmed ({confirmed.id})
            </div>
            <p className="text-xs text-muted-foreground">
              {SERVICE_OPTIONS.find((o) => o.value === confirmed.serviceType)?.label} ·{" "}
              {confirmed.slot}
              {confirmed.doorstepPickup ? " · Doorstep pickup requested" : ""}
            </p>
            <DialogFooter className="pt-1">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Service option
              </legend>
              <div className="space-y-2">
                {SERVICE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={
                      "flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-sm transition-colors " +
                      (serviceType === opt.value
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/50")
                    }
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value={opt.value}
                      checked={serviceType === opt.value}
                      onChange={() => setServiceType(opt.value)}
                      className="mt-1"
                    />
                    <div>
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-xs text-muted-foreground">{opt.hint}</div>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-1.5">
              <label
                htmlFor="rg-booking-slot"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Preferred time slot
              </label>
              <select
                id="rg-booking-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border p-2.5 text-sm">
              <input
                type="checkbox"
                checked={doorstepPickup}
                onChange={(e) => setDoorstepPickup(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <span className="font-medium">Request roadside / doorstep pickup</span>
                {payload.urgency === "stop" && (
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Recommended: do not ride until repaired
                  </span>
                )}
              </div>
            </label>

            <div className="space-y-1.5">
              <label
                htmlFor="rg-booking-notes"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Contact number or location note (optional)
              </label>
              <input
                id="rg-booking-notes"
                type="text"
                maxLength={140}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call 98xxx xxxxx near Adyar"
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm service request</Button>
            </DialogFooter>
          </form>
        )}

        {bookings.length > 0 && (
          <div className="border-t pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Saved requests ({bookings.length})
            </p>
            <ul className="mt-2 space-y-1.5">
              {bookings.slice(0, 3).map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {b.id} · {b.partName}
                    </p>
                    <p className="truncate text-muted-foreground">{b.slot}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Cancel booking ${b.id}`}
                    onClick={() => handleCancelBooking(b.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
