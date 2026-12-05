import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Car,
  Check,
  CheckCircle2,
  Gauge,
  Lock,
  Navigation,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Trash2,
  Unlock,
} from "lucide-react";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { GpsMap } from "@/components/safety/GpsMap";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import {
  PARKING_THRESHOLD_OPTIONS,
  type AntiTheftState,
} from "@/lib/safety/antiTheft";
import { GEOFENCE_RADII_METERS, type GeofenceInsideState } from "@/lib/safety/geofence";
import {
  calculateDistanceMeters,
  formatCoordinates,
  formatTimestamp,
} from "@/lib/safety/location";
import { SPEED_THRESHOLD_OPTIONS_KMH } from "@/lib/safety/speedMonitor";
import { useSafetyMonitor } from "@/lib/safety/useSafetyMonitor";
import {
  canAccessEmergencySos,
  canPerformParkFirstAction,
  PARKED_SPEED_LIMIT_KMH,
  type VehicleMotionState,
} from "@/lib/safety/vehicleSafety";
import capturedCSS from "../styles/pages/tracking.css?raw";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Anti-theft & Security | RideGuard" },
      {
        name: "description",
        content:
          "Smart Parking Mode, anti-theft movement detection, configurable geofence, speed alerts, and Park-First safety controls.",
      },
      { property: "og:title", content: "Anti-theft & Security | RideGuard" },
      {
        property: "og:description",
        content:
          "Software-based parking guard, geofence boundary alerts, and Park-First configuration controls.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

const ANTI_THEFT_BADGE: Record<
  AntiTheftState,
  { label: string; className: string }
> = {
  DISARMED: { label: "DISARMED", className: "border bg-muted text-muted-foreground" },
  ARMED: { label: "ARMED", className: "bg-success text-white" },
  WARNING: { label: "WARNING", className: "bg-warning text-foreground" },
  ALERT: { label: "ALERT", className: "bg-destructive text-destructive-foreground" },
};

const GEOFENCE_BADGE: Record<
  GeofenceInsideState,
  { label: string; className: string }
> = {
  inside: { label: "INSIDE", className: "bg-success/15 text-success border-success/30" },
  outside: {
    label: "OUTSIDE",
    className: "bg-destructive text-destructive-foreground border-destructive",
  },
  uncertain: { label: "UNCERTAIN", className: "bg-warning/20 text-foreground border-warning/40" },
  unconfigured: { label: "UNCONFIGURED", className: "border bg-muted text-muted-foreground" },
};

const MOTION_BADGE: Record<
  VehicleMotionState,
  { label: string; className: string }
> = {
  PARKED: { label: "PARKED", className: "bg-success text-white" },
  MOVING: { label: "MOVING", className: "bg-destructive text-destructive-foreground" },
  UNKNOWN: { label: "UNKNOWN", className: "bg-warning text-foreground" },
};

function Index() {
  const [dark, setDark] = useState(false);
  const {
    gps: {
      supported,
      status,
      isTracking,
      isLive,
      fix,
      trail,
      error,
      requestSingleFix,
      startTracking,
      stopTracking,
    },
    parking,
    geofence,
    speed,
    events,
    familyAlerts,
    motionAssessment,
    armParking,
    disarmParking,
    setMovementThreshold,
    armGeofence,
    disarmGeofence,
    setGeofenceRadius,
    setSpeedThreshold,
    ackEvent,
    resolveEvent,
    clearEvents,
  } = useSafetyMonitor();

  const [parkingActionError, setParkingActionError] = useState<string | null>(null);
  const [armingParking, setArmingParking] = useState(false);
  const [armingGeofence, setArmingGeofence] = useState(false);

  useEffect(() => {
    setDark(window.localStorage.getItem("theme") === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  const distanceFromParking = useMemo(() => {
    if (!parking.enabled || !parking.referenceLocation) return null;
    if (fix) {
      return (
        Math.round(
          calculateDistanceMeters(
            parking.referenceLocation.latitude,
            parking.referenceLocation.longitude,
            fix.latitude,
            fix.longitude,
          ) * 10,
        ) / 10
      );
    }
    return parking.lastDistanceMeters;
  }, [fix, parking.enabled, parking.lastDistanceMeters, parking.referenceLocation]);

  const geofenceAnchor = useMemo(() => {
    if (!geofence.enabled || !geofence.center) return null;
    return {
      latitude: geofence.center.latitude,
      longitude: geofence.center.longitude,
      radiusMeters: geofence.radiusMeters,
    };
  }, [geofence.center, geofence.enabled, geofence.radiusMeters]);

  const parkingAnchor = useMemo(() => {
    if (!parking.enabled || !parking.referenceLocation) return null;
    return {
      latitude: parking.referenceLocation.latitude,
      longitude: parking.referenceLocation.longitude,
      thresholdMeters: parking.movementThresholdMeters,
      alerted: parking.securityState === "ALERT",
    };
  }, [
    parking.enabled,
    parking.movementThresholdMeters,
    parking.referenceLocation,
    parking.securityState,
  ]);

  const configGuard = canPerformParkFirstAction(
    motionAssessment,
    "Changing protected security thresholds & clearing logs",
  );
  const sosGuard = canAccessEmergencySos(motionAssessment);
  const antiTheftBadge = ANTI_THEFT_BADGE[parking.securityState];
  const geofenceBadge = GEOFENCE_BADGE[geofence.enabled ? geofence.lastState : "unconfigured"];
  const motionBadge = MOTION_BADGE[motionAssessment.motionState];
  const securityFamilyCount = familyAlerts.filter((a) => a.kind === "security").length;

  async function handleEnableParking() {
    setArmingParking(true);
    setParkingActionError(null);
    const res = await armParking(parking.movementThresholdMeters);
    setArmingParking(false);
    if (!res.ok && res.reason) {
      setParkingActionError(res.reason);
    }
  }

  async function handleEnableGeofence() {
    setArmingGeofence(true);
    setParkingActionError(null);
    const res = await armGeofence(geofence.radiusMeters);
    setArmingGeofence(false);
    if (!res.ok && res.reason) {
      setParkingActionError(res.reason);
    }
  }

  return (
    <>
      <style>{capturedCSS}</style>
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24 md:max-w-3xl">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              RideGuard
            </p>
            <h1 className="text-xl font-bold">Anti-Theft &amp; Security</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="security-antitheft-state"
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${antiTheftBadge.className}`}
            >
              {antiTheftBadge.label}
            </span>
            <button
              type="button"
              className="rounded-full border p-2 text-muted-foreground hover:text-foreground"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {dark ? (
                <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
                </svg>
              ) : (
                <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
                </svg>
              )}
            </button>
            <SosHeaderLink />
          </div>
        </header>

        <main className="flex-1 space-y-4 px-5 py-5">
          {/* Active Suspicious Movement / Breach Banner */}
          {parking.securityState === "ALERT" && (
            <div
              role="alert"
              data-testid="security-alert-banner"
              className="flex items-start gap-2.5 rounded-2xl border border-destructive bg-destructive/15 p-3.5 text-xs"
            >
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
              <div className="flex-1">
                <p className="font-bold text-destructive">
                  Suspicious Movement Detected While Parked
                </p>
                <p className="mt-0.5 text-foreground">
                  Current browser GPS is{" "}
                  {distanceFromParking !== null ? `${Math.round(distanceFromParking)} m` : "away"}{" "}
                  from your parking reference (limit {parking.movementThresholdMeters} m). Check your vehicle immediately.
                </p>
              </div>
            </div>
          )}

          {/* Map & Live GPS Quick Controls */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <GpsMap
              fix={fix}
              trail={trail}
              status={status}
              isLive={isLive}
              error={error}
              geofenceAnchor={geofenceAnchor}
              geofenceBreached={geofence.enabled && geofence.lastState === "outside"}
              parkingAnchor={parkingAnchor}
              onRequestLocation={() => {
                void requestSingleFix();
              }}
            />
            <div className="flex flex-wrap items-center gap-2 border-t bg-card p-3 text-xs">
              {!isTracking ? (
                <button
                  type="button"
                  onClick={startTracking}
                  disabled={!supported}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  Start Live GPS Monitor
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopTracking}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-destructive px-3.5 py-2 font-semibold text-destructive-foreground"
                >
                  Stop Live Monitor
                </button>
              )}
              <Link
                to="/tracking"
                className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 font-semibold hover:bg-muted"
              >
                Open Live Tracking
              </Link>
            </div>
          </div>

          {parkingActionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{parkingActionError}</span>
            </div>
          )}

          {/* Smart Parking Mode & Geofence Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Smart Parking Mode Card */}
            <section
              aria-label="Smart Parking Mode"
              className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-bold">Smart Parking Mode</h2>
                    <p className="text-[11px] text-muted-foreground">
                      Status: <strong data-testid="parking-mode-status">{parking.enabled ? "Enabled" : "Disabled"}</strong>
                    </p>
                  </div>
                </div>
                {!parking.enabled ? (
                  <button
                    type="button"
                    disabled={!supported || armingParking}
                    onClick={() => {
                      void handleEnableParking();
                    }}
                    className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {armingParking ? "Arming…" : "Enable Parking Mode"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={disarmParking}
                    className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/15"
                  >
                    Disable Parking Mode
                  </button>
                )}
              </div>

              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Armed at:</dt>
                  <dd data-testid="parking-armed-at" className="font-medium text-foreground">
                    {parking.armedAt ? new Date(parking.armedAt).toLocaleString() : "–"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Parking reference:</dt>
                  <dd data-testid="parking-reference-coords" className="font-mono text-foreground">
                    {parking.referenceLocation
                      ? formatCoordinates(
                          parking.referenceLocation.latitude,
                          parking.referenceLocation.longitude,
                        )
                      : "Not set"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Current GPS:</dt>
                  <dd className="font-mono text-foreground">
                    {fix ? formatCoordinates(fix.latitude, fix.longitude) : "No reading"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Distance moved:</dt>
                  <dd data-testid="parking-distance-moved" className="font-semibold text-foreground">
                    {distanceFromParking !== null ? `${Math.round(distanceFromParking)} m` : "–"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Last GPS accuracy:</dt>
                  <dd className="text-foreground">
                    {fix ? `±${Math.round(fix.accuracy)} m` : "–"}
                  </dd>
                </div>
              </dl>

              {parking.accuracyWarning && (
                <p className="rounded-xl border border-warning/40 bg-warning/10 p-2 text-[11px] text-foreground">
                  {parking.accuracyWarning}
                </p>
              )}

              <p className="text-[11px] text-muted-foreground">
                Software-only GPS monitoring: coarse fixes (&gt; {Math.max(50, parking.movementThresholdMeters)} m) are filtered to reduce false alarms. RideGuard does not control ignition or physical vehicle immobilization.
              </p>
            </section>

            {/* Geofence & Smart Speed Monitoring Card */}
            <section
              aria-label="Geofence and Speed Monitoring"
              className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-bold">Geofence Boundary</h2>
                    <span
                      data-testid="security-geofence-state"
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${geofenceBadge.className}`}
                    >
                      {geofenceBadge.label}
                    </span>
                  </div>
                </div>
                {!geofence.enabled ? (
                  <button
                    type="button"
                    disabled={!supported || armingGeofence}
                    onClick={() => {
                      void handleEnableGeofence();
                    }}
                    className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {armingGeofence ? "Anchoring…" : "Enable Geofence"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={disarmGeofence}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    Disable Geofence
                  </button>
                )}
              </div>

              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Center:</dt>
                  <dd className="font-mono text-foreground">
                    {geofence.center
                      ? formatCoordinates(geofence.center.latitude, geofence.center.longitude)
                      : "Not configured"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Radius / Distance:</dt>
                  <dd className="font-semibold text-foreground">
                    {geofence.radiusMeters} m ·{" "}
                    {geofence.lastDistanceMeters !== null
                      ? `${Math.round(geofence.lastDistanceMeters)} m`
                      : "–"}
                  </dd>
                </div>
              </dl>

              <div className="border-t pt-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="text-xs font-bold">Smart Speed Monitoring</h3>
                  </div>
                  <span
                    data-testid="security-speed-status"
                    className={
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " +
                      (speed.status === "WARNING"
                        ? "bg-destructive text-destructive-foreground"
                        : speed.status === "NORMAL"
                          ? "bg-success text-white"
                          : "border bg-muted text-muted-foreground")
                    }
                  >
                    {speed.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-foreground">
                  Speed:{" "}
                  <strong data-testid="security-speed-value">
                    {speed.currentSpeedKmh !== null ? `${speed.currentSpeedKmh} km/h` : "UNKNOWN"}
                  </strong>{" "}
                  · Threshold: {speed.thresholdKmh} km/h
                  {speed.currentAccuracyMeters !== null &&
                    ` (±${Math.round(speed.currentAccuracyMeters)} m)`}
                </p>
                {speed.reason && (
                  <p className="mt-1 text-[11px] text-muted-foreground">{speed.reason}</p>
                )}
              </div>
            </section>
          </div>

          {/* Park-First Safety Restrictions */}
          <section
            aria-label="Park-First Safety Restrictions"
            className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {configGuard.allowed ? (
                  <Unlock className="h-5 w-5 text-success" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5 text-warning" aria-hidden="true" />
                )}
                <div>
                  <h2 className="text-sm font-bold">Park-First Safety Restrictions</h2>
                  <p className="text-[11px] text-muted-foreground">
                    Sensitive threshold and log-reset controls require confirmed{" "}
                    <code>PARKED</code> speed (&le; {PARKED_SPEED_LIMIT_KMH} km/h).{" "}
                    <code>UNKNOWN</code> is treated as not parked.
                  </p>
                </div>
              </div>
              <span
                data-testid="vehicle-motion-state"
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${motionBadge.className}`}
              >
                {motionBadge.label}
              </span>
            </div>

            {!configGuard.allowed && (
              <div
                data-testid="park-first-block-reason"
                className="flex items-start gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-foreground"
              >
                <Car className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <span>{configGuard.reason}</span>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-foreground">Parking Threshold</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PARKING_THRESHOLD_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={!configGuard.allowed}
                      onClick={() => setMovementThreshold(t)}
                      className={
                        "rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-45 " +
                        (parking.movementThresholdMeters === t
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background hover:bg-muted")
                      }
                    >
                      {t} m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-foreground">Geofence Radius</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {GEOFENCE_RADII_METERS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={!configGuard.allowed}
                      onClick={() => setGeofenceRadius(r)}
                      className={
                        "rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-45 " +
                        (geofence.radiusMeters === r
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background hover:bg-muted")
                      }
                    >
                      {r} m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-foreground">Speed Warning Limit</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SPEED_THRESHOLD_OPTIONS_KMH.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={!configGuard.allowed}
                      onClick={() => setSpeedThreshold(s)}
                      className={
                        "rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-45 " +
                        (speed.thresholdKmh === s
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background hover:bg-muted")
                      }
                    >
                      {s} km/h
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
              <span className="text-muted-foreground">
                Emergency SOS and 112 access remain unlocked in all motion states (
                {sosGuard.allowed ? "ALWAYS ACCESSIBLE" : "RESTRICTED"}).
              </span>
              <Link
                to="/sos"
                data-testid="security-sos-link"
                className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 font-semibold text-destructive-foreground"
              >
                <Siren className="h-3.5 w-3.5" aria-hidden="true" />
                Open Emergency SOS
              </Link>
            </div>
          </section>

          {/* Recent Security Events & Family Integration Summary */}
          <section
            aria-label="Recent security events"
            className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">
                  Security Event History ({events.length})
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {securityFamilyCount} local demonstration security alert(s) synced with{" "}
                  <Link to="/family" className="font-semibold text-primary underline">
                    Family Safety
                  </Link>
                  .
                </p>
              </div>
              {events.length > 0 && (
                <button
                  type="button"
                  disabled={!configGuard.allowed}
                  onClick={clearEvents}
                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear history
                </button>
              )}
            </div>

            {events.length === 0 ? (
              <p className="rounded-xl border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                No security events recorded yet. Arm Smart Parking Mode or enable Geofence to monitor real browser GPS movement.
              </p>
            ) : (
              <ul className="space-y-2">
                {events.map((ev) => (
                  <li
                    key={ev.id}
                    data-testid={`security-event-${ev.id}`}
                    className="rounded-xl border bg-background/70 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold uppercase text-foreground">
                          {ev.type.replace("-", " ")}
                        </span>
                        <span
                          className={
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " +
                            (ev.status === "active"
                              ? "bg-destructive text-destructive-foreground"
                              : ev.status === "acknowledged"
                                ? "bg-warning/20 text-foreground"
                                : ev.status === "resolved"
                                  ? "bg-success/15 text-success"
                                  : "bg-muted text-muted-foreground")
                          }
                        >
                          {ev.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {formatTimestamp(ev.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-foreground">{ev.message}</p>
                    {(ev.status === "active" || ev.status === "acknowledged") && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ev.status === "active" && (
                          <button
                            type="button"
                            onClick={() => ackEvent(ev.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 font-semibold text-primary-foreground"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Acknowledge
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => resolveEvent(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold hover:bg-muted"
                        >
                          <CheckCircle2 className="h-3 w-3 text-success" aria-hidden="true" />
                          Resolve
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
        <SubpageNav active="security" />
      </div>
      <KaviFloatingAssistant triggerClassName="right-3 bottom-28" />
    </>
  );
}
