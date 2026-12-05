import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Lock,
  MapPin,
  Shield,
  ShieldAlert,
  Siren,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import { useAuth } from "@/hooks/useAuth";
import { acknowledgeSecurityEvent } from "@/lib/safety/antiTheft";
import {
  acknowledgeFamilyAlert,
  clearSafetyFamilyAlerts,
  dismissFamilyAlert,
  readSafetyFamilyAlerts,
  SAFETY_UPDATED_EVENT,
  type SafetyFamilyAlert,
  type SafetyLocationStatus,
} from "@/lib/safety/familyAlerts";
import {
  buildOpenStreetMapUrl,
  formatCoordinates,
  formatTimestamp,
  readLastKnownLocation,
  requestCurrentPosition,
  type GpsFix,
} from "@/lib/safety/location";
import {
  buildScooterHealthSnapshot,
  getLatestSosRecord,
  resolveSosRecord,
  type SosRecord,
} from "@/lib/safety/sos";
import { demoCondition } from "@/lib/scooter/parts";
import capturedCSS from "../styles/pages/family.css?raw";

export const Route = createFileRoute("/family")({
  head: () => ({
    meta: [
      { title: "Family riders | RideGuard" },
      {
        name: "description",
        content:
          "View latest SOS status, shared browser GPS location, scooter health alerts, and on-device family safety notes.",
      },
      { property: "og:title", content: "Family riders | RideGuard" },
      { property: "og:description", content: "On-device family safety dashboard and SOS alerts for riders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

const LOCATION_STATUS_BADGE: Record<
  SafetyLocationStatus,
  { label: string; className: string }
> = {
  live: { label: "LIVE", className: "bg-success text-white" },
  "last-known": { label: "LAST KNOWN", className: "bg-warning text-foreground" },
  unavailable: { label: "UNAVAILABLE", className: "border bg-muted text-muted-foreground" },
};

function Index() {
  const { status: authStatus, configured: authConfigured, user, profile } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [dark, setDark] = useState(false);
  const [alerts, setAlerts] = useState<SafetyFamilyAlert[]>([]);
  const [latestSos, setLatestSos] = useState<SosRecord | null>(null);
  const [consentedShareFix, setConsentedShareFix] = useState<GpsFix | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [sharingGps, setSharingGps] = useState(false);

  const refreshSafetyState = useCallback(() => {
    setAlerts(readSafetyFamilyAlerts());
    setLatestSos(getLatestSosRecord());
  }, []);

  useEffect(() => {
    setHydrated(true);
    setDark(window.localStorage.getItem("theme") === "dark");
    refreshSafetyState();

    const onUpdated = () => refreshSafetyState();
    window.addEventListener(SAFETY_UPDATED_EVENT, onUpdated);
    window.addEventListener("storage", onUpdated);
    return () => {
      window.removeEventListener(SAFETY_UPDATED_EVENT, onUpdated);
      window.removeEventListener("storage", onUpdated);
    };
  }, [refreshSafetyState]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  const currentHealth = useMemo(() => {
    void alerts;
    void latestSos;
    return hydrated
      ? buildScooterHealthSnapshot()
      : buildScooterHealthSnapshot(demoCondition());
  }, [alerts, hydrated, latestSos]);

  const dashboardLocation = latestSos?.location ?? consentedShareFix;
  const dashboardLocationStatus: SafetyLocationStatus = latestSos
    ? latestSos.locationStatus
    : consentedShareFix
      ? "live"
      : "unavailable";
  const locationBadge = LOCATION_STATUS_BADGE[dashboardLocationStatus];
  const dashboardHealth = latestSos?.healthSummary ?? currentHealth;

  async function handleConsentAndCheckLocation() {
    setSharingGps(true);
    setShareFeedback(null);
    const res = await requestCurrentPosition({
      positionOptions: { enableHighAccuracy: true, timeout: 8_000, maximumAge: 10_000 },
    });
    setSharingGps(false);
    if (res.fix) {
      setConsentedShareFix(res.fix);
      setShareFeedback("Browser GPS snapshot captured locally with your consent.");
    } else {
      const saved = readLastKnownLocation();
      if (saved) {
        setConsentedShareFix(saved);
        setShareFeedback(
          `${res.error?.message ?? "Live GPS unavailable."} Showing last saved location on this device.`,
        );
      } else {
        setShareFeedback(res.error?.message ?? "Location permission denied or unavailable.");
      }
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
            <h1 className="text-xl font-bold">Family</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="family-sos-status"
              className={
                "rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide " +
                (latestSos?.status === "active"
                  ? "bg-destructive text-destructive-foreground"
                  : latestSos?.status === "resolved"
                    ? "bg-success/15 text-success border border-success/30"
                    : "border bg-muted text-muted-foreground")
              }
            >
              {latestSos?.status === "active"
                ? "SOS ACTIVE"
                : latestSos?.status === "resolved"
                  ? "SOS RESOLVED"
                  : "NO ACTIVE SOS"}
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
          {/* SOS & Shared Location Summary Dashboard */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Siren
                    className={`h-4 w-4 ${latestSos?.status === "active" ? "text-destructive" : "text-primary"}`}
                    aria-hidden="true"
                  />
                  <p className="font-semibold">Latest SOS status</p>
                </div>
                <span
                  data-testid="family-location-status"
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${locationBadge.className}`}
                >
                  {locationBadge.label}
                </span>
              </div>

              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">SOS state:</dt>
                  <dd className="font-semibold text-foreground">
                    {latestSos
                      ? latestSos.status === "active"
                        ? `ACTIVE (${latestSos.id})`
                        : `Resolved (${latestSos.id})`
                      : "No SOS recorded"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Activation time:</dt>
                  <dd className="font-medium text-foreground" data-testid="family-sos-time">
                    {latestSos ? new Date(latestSos.activatedAt).toLocaleString() : "–"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Shared GPS:</dt>
                  <dd className="font-mono font-medium text-foreground" data-testid="family-gps-coords">
                    {dashboardLocation
                      ? formatCoordinates(dashboardLocation.latitude, dashboardLocation.longitude)
                      : "Not shared"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">GPS accuracy / time:</dt>
                  <dd className="font-medium text-foreground">
                    {dashboardLocation
                      ? `±${Math.round(dashboardLocation.accuracy)} m · ${formatTimestamp(dashboardLocation.timestamp)}`
                      : "–"}
                  </dd>
                </div>
              </dl>

              {latestSos?.locationError && !dashboardLocation && (
                <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 p-2 text-[11px] text-destructive">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{latestSos.locationError}</span>
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {dashboardLocation && (
                  <a
                    href={buildOpenStreetMapUrl(
                      dashboardLocation.latitude,
                      dashboardLocation.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Open map
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {latestSos?.status === "active" && (
                  <button
                    type="button"
                    onClick={() => {
                      resolveSosRecord(latestSos.id);
                      refreshSafetyState();
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    Mark SOS resolved
                  </button>
                )}
                <Link
                  to="/sos"
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  Open SOS
                </Link>
              </div>
            </div>

            {/* Scooter Health & Explicit Location Privacy Card */}
            <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">Scooter health summary</p>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " +
                      (dashboardHealth.faults > 0
                        ? "bg-destructive text-destructive-foreground"
                        : dashboardHealth.warnings > 0
                          ? "bg-warning text-foreground"
                          : "bg-success text-white")
                    }
                  >
                    {dashboardHealth.faults > 0
                      ? `${dashboardHealth.faults} fault(s)`
                      : dashboardHealth.warnings > 0
                        ? `${dashboardHealth.warnings} warning(s)`
                        : "All 17 OK"}
                  </span>
                </div>
                {dashboardHealth.topIssues.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {dashboardHealth.topIssues.slice(0, 3).map((item) => (
                      <li key={item.id}>
                        • <span className="font-medium text-foreground">{item.name}:</span>{" "}
                        {item.issue}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    All 17 monitored parts reported OK.
                  </p>
                )}
              </div>

              <div className="rounded-xl border bg-muted/40 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Privacy &amp; consent
                </div>
                <p className="mt-1 text-muted-foreground">
                  Your GPS location is never shared automatically or published online. Notes and SOS records stay in browser storage on this device only unless you manually copy or call.
                </p>
                {!latestSos && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleConsentAndCheckLocation();
                    }}
                    disabled={sharingGps}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-[11px] font-semibold hover:bg-muted disabled:opacity-50"
                  >
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {sharingGps ? "Requesting browser GPS…" : "Check & attach local GPS snapshot"}
                  </button>
                )}
                {shareFeedback && (
                  <p className="mt-1.5 text-[11px] font-medium text-foreground">{shareFeedback}</p>
                )}
              </div>
            </div>
          </div>

          {/* Rider Account & Family Profile Status */}
          <div className="rounded-2xl border bg-card p-4 shadow-sm">
            {authStatus === "authenticated" && user ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <UserCheck className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Rider profile connected: {profile?.full_name || user.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {profile?.emergency_contact
                        ? `Emergency contact: ${profile.emergency_contact}`
                        : "Add an emergency family contact on your Home profile."}
                    </p>
                  </div>
                </div>
                <Link
                  to="/"
                  className="inline-flex min-h-[38px] items-center rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  Manage Profile
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {authConfigured
                      ? "Sign in on Home to link your rider profile"
                      : "Local device family safety mode"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {authConfigured
                      ? "Sign in with password, fingerprint, or Face ID on Home to save your emergency contact in your profile."
                      : "SOS alerts and health notes stay saved locally on this device."}
                  </p>
                </div>
                <Link
                  to="/"
                  className="inline-flex min-h-[38px] items-center rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Open Rider Home
                </Link>
              </div>
            )}
          </div>

          {/* Unified Alert Management (SOS + 3D Health Notes) */}
          {alerts.length > 0 ? (
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">Safety &amp; health alerts ({alerts.length})</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Stored locally on this device from SOS confirmations and Kavi 3D checks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearSafetyFamilyAlerts();
                    refreshSafetyState();
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear all
                </button>
              </div>

              <ul className="mt-3 space-y-2.5">
                {alerts.map((alert) => (
                  <li
                    key={alert.id}
                    data-testid={`family-alert-${alert.id}`}
                    className={
                      "rounded-xl border p-3.5 " +
                      (alert.kind === "sos" && !alert.acknowledgedAt
                        ? "border-destructive/50 bg-destructive/5"
                        : alert.kind === "security" && !alert.acknowledgedAt
                          ? "border-warning/60 bg-warning/5"
                          : "bg-background/60")
                    }
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={
                            "h-2.5 w-2.5 rounded-full " +
                            (alert.urgency === "stop"
                              ? "bg-destructive"
                              : alert.urgency === "soon"
                                ? "bg-warning"
                                : "bg-success")
                          }
                        />
                        <span className="text-sm font-semibold">{alert.part}</span>
                        <span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {alert.kind === "sos"
                            ? "SOS Alert"
                            : alert.kind === "security"
                              ? "Security Alert"
                              : "Health Note"}
                        </span>
                        {alert.isLocalDemo && (
                          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                            Local Demo
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {formatTimestamp(alert.at)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm text-foreground">{alert.issue}</p>
                    {alert.action && (
                      <p className="mt-1 text-xs text-muted-foreground">{alert.action}</p>
                    )}

                    {alert.kind === "security" &&
                      (alert.distanceMeters !== null || alert.accuracyMeters !== null) && (
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {alert.distanceMeters !== null
                            ? `Distance moved: ${Math.round(alert.distanceMeters)} m`
                            : "Distance n/a"}
                          {" · "}
                          {alert.accuracyMeters !== null
                            ? `GPS accuracy: ±${Math.round(alert.accuracyMeters)} m`
                            : "Accuracy n/a"}
                        </p>
                      )}

                    {alert.location && (
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        GPS ({alert.locationStatus ?? "saved"}):{" "}
                        {formatCoordinates(alert.location.latitude, alert.location.longitude)} (±
                        {Math.round(alert.location.accuracy)} m)
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {alert.acknowledgedAt ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Acknowledged at {formatTimestamp(alert.acknowledgedAt)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              acknowledgeFamilyAlert(alert.id);
                              if (alert.securityEventId) {
                                acknowledgeSecurityEvent(alert.securityEventId);
                              }
                              refreshSafetyState();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Acknowledge
                          </button>
                        )}
                        {alert.kind === "security" && (
                          <Link
                            to="/security"
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                          >
                            <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            Security
                          </Link>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          dismissFamilyAlert(alert.id);
                          refreshSafetyState();
                        }}
                        aria-label={`Dismiss ${alert.part} alert`}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Dismiss
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-2xl border bg-card p-4 text-center shadow-sm">
              <ShieldAlert className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">No safety alerts yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Confirmed SOS emergencies and health notes shared from Kavi appear here on this device.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Link
                  to="/"
                  className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  Ask Kavi
                </Link>
                <Link
                  to="/sos"
                  className="rounded-xl border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
                >
                  Open SOS
                </Link>
              </div>
            </div>
          )}
        </main>
        <SubpageNav active="family" />
      </div>
      <KaviFloatingAssistant triggerClassName="right-3 bottom-28" />
    </>
  );
}
