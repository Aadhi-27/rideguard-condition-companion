import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Compass,
  ExternalLink,
  Gauge,
  Navigation,
  Play,
  Shield,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { GpsMap } from "@/components/safety/GpsMap";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import { GEOFENCE_RADII_METERS, type GeofenceInsideState } from "@/lib/safety/geofence";
import {
  calculateDistanceMeters,
  type GpsConnectionStatus,
  type LocationPermissionState,
} from "@/lib/safety/location";
import { useSafetyMonitor } from "@/lib/safety/useSafetyMonitor";
import capturedCSS from "../styles/pages/tracking.css?raw";

export const Route = createFileRoute("/tracking")({
  head: () => ({
    meta: [
      { title: "Live tracking | RideGuard" },
      {
        name: "description",
        content:
          "See your real browser GPS position on a live map with accuracy, speed, configurable geo-fence monitoring, and parking status.",
      },
      { property: "og:title", content: "Live tracking | RideGuard" },
      {
        property: "og:description",
        content: "Browser GPS map, accuracy, speed monitor, and configurable geo-fence for your ride.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

const STATUS_BADGE: Record<
  GpsConnectionStatus,
  { label: string; className: string }
> = {
  active: { label: "ACTIVE", className: "bg-success text-white" },
  requesting: { label: "REQUESTING", className: "bg-warning text-foreground" },
  inactive: { label: "INACTIVE", className: "border bg-muted text-muted-foreground" },
  error: { label: "ERROR", className: "bg-destructive text-destructive-foreground" },
  unavailable: {
    label: "UNAVAILABLE",
    className: "bg-destructive/15 text-destructive border border-destructive/30",
  },
};

const PERMISSION_LABEL: Record<LocationPermissionState, string> = {
  granted: "Granted",
  prompt: "Ask on click",
  denied: "Denied",
  unavailable: "Unavailable",
  unknown: "Not checked",
};

const GEOFENCE_BADGE: Record<
  GeofenceInsideState,
  { label: string; className: string }
> = {
  inside: { label: "INSIDE", className: "bg-success/15 text-success border-success/30" },
  outside: { label: "OUTSIDE", className: "bg-destructive text-destructive-foreground border-destructive" },
  uncertain: { label: "UNCERTAIN", className: "bg-warning/20 text-foreground border-warning/40" },
  unconfigured: { label: "OFF", className: "bg-muted text-muted-foreground" },
};

function Index() {
  const [dark, setDark] = useState(false);
  const {
    gps: {
      supported,
      status,
      permission,
      isTracking,
      isLive,
      fix,
      trail,
      error,
      diagnostics,
      requestSingleFix,
      startTracking,
      stopTracking,
      clearSavedLocation,
    },
    parking,
    geofence,
    speed,
    armGeofence,
    disarmGeofence,
    setGeofenceRadius,
  } = useSafetyMonitor();

  const [geofenceActionError, setGeofenceActionError] = useState<string | null>(null);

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

  const geofenceDistanceMeters = useMemo(() => {
    if (geofenceAnchor && fix) {
      return calculateDistanceMeters(
        geofenceAnchor.latitude,
        geofenceAnchor.longitude,
        fix.latitude,
        fix.longitude,
      );
    }
    return geofence.lastDistanceMeters;
  }, [fix, geofence.lastDistanceMeters, geofenceAnchor]);

  const geofenceInsideState: GeofenceInsideState = geofence.enabled
    ? geofence.lastState
    : "unconfigured";
  const geofenceBreached = geofence.enabled && geofenceInsideState === "outside";
  const geofenceBadge = GEOFENCE_BADGE[geofenceInsideState];
  const badge = STATUS_BADGE[status];

  return (
    <>
      <style>{capturedCSS}</style>
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24 md:max-w-3xl">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              RideGuard
            </p>
            <h1 className="text-xl font-bold">Live tracking</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="gps-connection-status"
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${badge.className}`}
            >
              {badge.label}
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
          {/* Interactive Map Card */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <GpsMap
              fix={fix}
              trail={trail}
              status={status}
              isLive={isLive}
              error={error}
              geofenceAnchor={geofenceAnchor}
              geofenceBreached={geofenceBreached}
              parkingAnchor={parkingAnchor}
              onRequestLocation={() => {
                void requestSingleFix();
              }}
            />

            {/* Primary GPS Controls */}
            <div className="flex flex-wrap items-center gap-2 border-t bg-card p-3">
              {!isTracking ? (
                <button
                  type="button"
                  onClick={startTracking}
                  disabled={!supported}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start Tracking
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopTracking}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground shadow-sm hover:opacity-90"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  Stop Tracking
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void requestSingleFix();
                }}
                disabled={!supported || status === "requesting"}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border bg-background px-3.5 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                {status === "requesting" ? "Locating…" : "Check GPS"}
              </button>

              {fix && !isTracking && (
                <button
                  type="button"
                  onClick={() => {
                    disarmGeofence();
                    clearSavedLocation();
                  }}
                  aria-label="Clear saved location"
                  title="Clear saved location"
                  className="inline-flex items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Explicit Error Banner (for runtime GPS errors; static unsupported state is shown in the map card) */}
          {error && status === "error" && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">
                  GPS Error ({error.code}
                  {error.source ? ` · ${error.source}` : ""})
                </p>
                <p className="text-foreground/90">{error.message}</p>
                {error.nativeCode !== undefined && error.nativeCode !== null && (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Native code {error.nativeCode}: {error.nativeMessage ?? "No native message"}
                  </p>
                )}
                {(error.code === "policy-blocked" ||
                  (diagnostics.inIframe && error.code === "permission-denied")) &&
                  typeof window !== "undefined" && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 pt-0.5 font-semibold text-primary underline"
                    >
                      Open /tracking in new tab (same origin: {diagnostics.origin})
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
              </div>
            </div>
          )}

          {/* Geo-fence breach alert */}
          {geofenceBreached && geofenceDistanceMeters !== null && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-destructive bg-destructive/15 p-3.5 text-xs"
            >
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <div>
                <p className="font-bold text-destructive">Geo-fence boundary crossed</p>
                <p className="mt-0.5 text-foreground">
                  Device moved {Math.round(geofenceDistanceMeters)} m from your set anchor (limit{" "}
                  {geofence.radiusMeters} m).
                </p>
              </div>
            </div>
          )}

          {/* Smart Speed Threshold Warning Banner */}
          {speed.status === "WARNING" && speed.currentSpeedKmh !== null && (
            <div
              role="alert"
              data-testid="tracking-speed-warning"
              className="flex items-start gap-2.5 rounded-2xl border border-warning bg-warning/15 p-3.5 text-xs"
            >
              <Gauge className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <div>
                <p className="font-bold text-foreground">
                  Speed threshold exceeded ({speed.currentSpeedKmh} km/h &gt; {speed.thresholdKmh} km/h)
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Derived from browser GPS telemetry (±{Math.round(speed.currentAccuracyMeters ?? 0)} m). This is a demo rider awareness alert and does not control scooter speed or motor output.
                </p>
              </div>
            </div>
          )}

          {/* Coordinates & Diagnostics Grid */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">Latitude</p>
              <p
                data-testid="gps-latitude"
                className="mt-1 font-mono text-base font-bold text-foreground"
              >
                {fix ? fix.latitude.toFixed(6) : "–"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {fix ? (isLive ? "Live browser GPS" : "Last known") : "No reading"}
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">Longitude</p>
              <p
                data-testid="gps-longitude"
                className="mt-1 font-mono text-base font-bold text-foreground"
              >
                {fix ? fix.longitude.toFixed(6) : "–"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {trail.length > 0 ? `${trail.length} reading(s)` : "WGS84"}
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">GPS accuracy</p>
              <p data-testid="gps-accuracy" className="font-display text-2xl font-bold">
                {fix ? Math.round(fix.accuracy) : "–"}
                <span className="text-sm"> m</span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Permission: <span data-testid="gps-permission">{PERMISSION_LABEL[permission]}</span>
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">Speed (browser GPS)</p>
              <p data-testid="gps-speed" className="font-display text-2xl font-bold">
                {fix?.speedKmh !== null && fix?.speedKmh !== undefined
                  ? Math.round(fix.speedKmh)
                  : "–"}
                <span className="text-sm"> km/h</span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {speed.status === "UNKNOWN" && fix
                  ? "UNKNOWN telemetry"
                  : isLive
                    ? "Live browser speed"
                    : "Waiting for GPS"}
              </p>
            </div>
          </div>

          {/* Geo-fence Card (Configurable + Persistent) & Anti-Theft Link Card */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">Geo-fence ({geofence.radiusMeters} m)</p>
                    <span
                      data-testid="tracking-geofence-state"
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${geofenceBadge.className}`}
                    >
                      {geofenceBadge.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {geofence.enabled && geofenceDistanceMeters !== null
                      ? `Anchor active · distance ${Math.round(geofenceDistanceMeters)} m`
                      : "Uses real browser GPS coordinates"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!fix && !geofence.enabled}
                  onClick={() => {
                    setGeofenceActionError(null);
                    if (geofence.enabled) {
                      disarmGeofence();
                    } else {
                      void armGeofence(geofence.radiusMeters).then((res) => {
                        if (!res.ok && res.reason) {
                          setGeofenceActionError(res.reason);
                        }
                      });
                    }
                  }}
                  className={
                    "rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-50 " +
                    (geofence.enabled
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background")
                  }
                >
                  {geofence.enabled ? "On" : "Off"}
                </button>
              </div>

              {/* Configurable Geofence Radii */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Radius:</span>
                {GEOFENCE_RADII_METERS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setGeofenceRadius(r)}
                    className={
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold " +
                      (geofence.radiusMeters === r
                        ? "border-primary bg-primary/15 text-primary"
                        : "bg-background text-muted-foreground hover:text-foreground")
                    }
                  >
                    {r} m
                  </button>
                ))}
              </div>

              {geofenceActionError && (
                <p className="mt-2 text-[11px] text-destructive">{geofenceActionError}</p>
              )}

              <p className="mt-2 text-xs text-muted-foreground">
                Anchors a persistent {geofence.radiusMeters} m boundary at your browser GPS location. Coarse GPS fixes are marked uncertain instead of triggering false alerts.
              </p>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">
                    Smart Parking &amp; Anti-Theft ({parking.securityState})
                  </p>
                  <p>
                    {parking.enabled
                      ? `Parking guard armed (±${parking.movementThresholdMeters} m threshold).`
                      : "Parking guard is currently disarmed."}{" "}
                    Location comes strictly from your browser Geolocation API—remote engine immobilization and bike-mounted GPS hardware are not connected.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  Speed limit: {speed.thresholdKmh} km/h
                </span>
                <Link
                  to="/security"
                  className="inline-flex items-center gap-1 rounded-xl border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  Open Security Dashboard
                </Link>
              </div>
            </div>
          </div>
        </main>
        <SubpageNav active="tracking" />
      </div>
      <KaviFloatingAssistant triggerClassName="left-3 bottom-28" />
    </>
  );
}
