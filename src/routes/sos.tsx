import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  MessageSquareText,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Siren,
  XCircle,
} from "lucide-react";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import { SAFETY_UPDATED_EVENT } from "@/lib/safety/familyAlerts";
import {
  formatCoordinates,
  formatTimestamp,
  isGeolocationSupported,
  queryLocationPermission,
  readLastKnownLocation,
  requestCurrentPosition,
  type GpsErrorInfo,
  type GpsFix,
  type LocationPermissionState,
} from "@/lib/safety/location";
import {
  activateSosEmergency,
  buildScooterHealthSnapshot,
  formatEmergencyShareMessage,
  getLatestSosRecord,
  resolveSosRecord,
  updateSosRecordLocation,
  type SosRecord,
  type SosWorkflowState,
} from "@/lib/safety/sos";
import { demoCondition } from "@/lib/scooter/parts";
import capturedCSS from "../styles/pages/sos.css?raw";

export const Route = createFileRoute("/sos")({
  head: () => ({
    meta: [
      { title: "Emergency SOS | RideGuard" },
      {
        name: "description",
        content:
          "Confirm SOS after a 5-second countdown, capture browser GPS and scooter condition, call 112 manually, and prepare a family alert.",
      },
      { property: "og:title", content: "Emergency SOS | RideGuard" },
      { property: "og:description", content: "Emergency 112 call link and on-device family alert for riders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

function Index() {
  const [dark, setDark] = useState(false);
  const [workflow, setWorkflow] = useState<SosWorkflowState>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeRecord, setActiveRecord] = useState<SosRecord | null>(null);

  const [permission, setPermission] = useState<LocationPermissionState>("unknown");
  const [liveFix, setLiveFix] = useState<GpsFix | null>(null);
  const [lastKnownFix, setLastKnownFix] = useState<GpsFix | null>(null);
  const [gpsError, setGpsError] = useState<GpsErrorInfo | null>(null);
  const [checkingGps, setCheckingGps] = useState(false);

  const [copiedDetails, setCopiedDetails] = useState(false);
  const [familyMessageOpen, setFamilyMessageOpen] = useState(false);
  const [copiedFamilyMsg, setCopiedFamilyMsg] = useState(false);

  const [hydrated, setHydrated] = useState(false);
  const mountedRef = useRef(true);
  const finalizingRef = useRef(false);

  const healthPreview = useMemo(() => {
    void activeRecord;
    return hydrated
      ? buildScooterHealthSnapshot()
      : buildScooterHealthSnapshot(demoCondition());
  }, [activeRecord, hydrated]);

  const syncFromStorage = useCallback(() => {
    const latest = getLatestSosRecord();
    if (latest && latest.status === "active") {
      setActiveRecord(latest);
      setWorkflow((curr) => (curr === "countdown" || curr === "locating" ? curr : "active"));
    } else {
      setActiveRecord(null);
      setWorkflow((curr) => (curr === "active" ? "idle" : curr));
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    setHydrated(true);
    setDark(window.localStorage.getItem("theme") === "dark");
    setLastKnownFix(readLastKnownLocation());
    syncFromStorage();

    if (!isGeolocationSupported()) {
      setPermission("unavailable");
      setGpsError({
        code: "unsupported",
        message: "Browser geolocation is not supported on this device.",
      });
    } else {
      void queryLocationPermission().then((perm) => {
        if (mountedRef.current) setPermission(perm);
      });
    }

    const onUpdated = () => syncFromStorage();
    window.addEventListener(SAFETY_UPDATED_EVENT, onUpdated);
    window.addEventListener("storage", onUpdated);

    return () => {
      mountedRef.current = false;
      window.removeEventListener(SAFETY_UPDATED_EVENT, onUpdated);
      window.removeEventListener("storage", onUpdated);
    };
  }, [syncFromStorage]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  const finalizeSosActivation = useCallback(async () => {
    if (finalizingRef.current) return;
    finalizingRef.current = true;
    setWorkflow("locating");

    try {
      const savedFallback = readLastKnownLocation();
      const result = await requestCurrentPosition({
        positionOptions: { enableHighAccuracy: true, timeout: 8_000, maximumAge: 10_000 },
      });

      if (!mountedRef.current) return;

      setPermission(result.permission);
      if (result.fix) {
        setLiveFix(result.fix);
        setLastKnownFix(result.fix);
        setGpsError(null);
      } else if (result.error) {
        setGpsError(result.error);
      }

      const chosenFix = result.fix ?? savedFallback;
      const locationStatus = result.fix
        ? ("live" as const)
        : savedFallback
          ? ("last-known" as const)
          : ("unavailable" as const);

      const record = activateSosEmergency({
        locationStatus,
        location: chosenFix,
        locationError: result.error?.message ?? null,
        permissionStatus: result.permission,
      });

      setActiveRecord(record);
      setWorkflow("active");
    } finally {
      finalizingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      void finalizeSosActivation();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, finalizeSosActivation]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  function startCountdown() {
    setCountdown(5);
    setWorkflow("countdown");
    setCopiedDetails(false);
    setCopiedFamilyMsg(false);
  }

  function cancelCountdown() {
    setCountdown(null);
    setWorkflow("cancelled");
  }

  async function handleCheckGps() {
    setCheckingGps(true);
    const result = await requestCurrentPosition({
      positionOptions: { enableHighAccuracy: true, timeout: 8_000, maximumAge: 10_000 },
    });
    if (!mountedRef.current) return;
    setCheckingGps(false);
    setPermission(result.permission);

    if (result.fix) {
      setLiveFix(result.fix);
      setLastKnownFix(result.fix);
      setGpsError(null);
      if (activeRecord) {
        const updated = updateSosRecordLocation(activeRecord.id, {
          locationStatus: "live",
          location: result.fix,
          locationError: null,
          permissionStatus: result.permission,
        });
        if (updated) setActiveRecord(updated);
      }
    } else if (result.error) {
      setGpsError(result.error);
      if (activeRecord && !activeRecord.location) {
        const updated = updateSosRecordLocation(activeRecord.id, {
          locationStatus: lastKnownFix ? "last-known" : "unavailable",
          location: lastKnownFix,
          locationError: result.error.message,
          permissionStatus: result.permission,
        });
        if (updated) setActiveRecord(updated);
      }
    }
  }

  function handleResolveSos() {
    if (!activeRecord) return;
    resolveSosRecord(activeRecord.id);
    setActiveRecord(null);
    setWorkflow("idle");
    setFamilyMessageOpen(false);
  }

  const displayFix = activeRecord?.location ?? liveFix ?? lastKnownFix;
  const displayLocationStatus = activeRecord
    ? activeRecord.locationStatus
    : liveFix
      ? "live"
      : lastKnownFix
        ? "last-known"
        : "unavailable";
  const displayError = activeRecord?.locationError ?? gpsError?.message ?? null;
  const displayHealth = activeRecord?.healthSummary ?? healthPreview;

  const emergencyMessageText = useMemo(() => {
    if (activeRecord) {
      return formatEmergencyShareMessage(activeRecord);
    }
    const previewRecord: SosRecord = {
      id: "PREVIEW",
      status: "active",
      activatedAt: Date.now(),
      resolvedAt: null,
      locationStatus: liveFix ? "live" : lastKnownFix ? "last-known" : "unavailable",
      location: displayFix,
      locationError: displayError,
      permissionStatus: permission,
      healthSummary: displayHealth,
      familyAlertId: null,
    };
    return formatEmergencyShareMessage(previewRecord);
  }, [activeRecord, displayError, displayFix, displayHealth, lastKnownFix, liveFix, permission]);

  async function copyText(text: string, onSuccess: () => void) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        onSuccess();
        return;
      }
    } catch {
      // fall through
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      onSuccess();
    } catch {
      // ignore if browser blocks copy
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
            <h1 className="text-xl font-bold">Emergency SOS</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="sos-status-badge"
              className={
                "rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide " +
                (workflow === "active"
                  ? "bg-destructive text-destructive-foreground"
                  : workflow === "countdown" || workflow === "locating"
                    ? "bg-warning text-foreground"
                    : "border bg-muted text-muted-foreground")
              }
            >
              {workflow === "active"
                ? "ACTIVE"
                : workflow === "countdown"
                  ? "COUNTDOWN"
                  : workflow === "locating"
                    ? "LOCATING"
                    : workflow === "cancelled"
                      ? "CANCELLED"
                      : "INACTIVE"}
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
            <SosHeaderLink active />
          </div>
        </header>

        <main className="flex-1 space-y-4 px-5 py-5">
          {/* Active Emergency Alert Banner */}
          {workflow === "active" && activeRecord && (
            <div
              role="alert"
              data-testid="sos-active-banner"
              className="rounded-2xl border-2 border-destructive bg-destructive/10 p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Siren className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-destructive">
                      SOS Confirmed ({activeRecord.id})
                    </p>
                    <p className="mt-0.5 text-xs text-foreground">
                      Activated at {new Date(activeRecord.activatedAt).toLocaleTimeString()}. Saved locally to this device and added to the{" "}
                      <Link to="/family" className="font-semibold text-primary underline">
                        Family dashboard
                      </Link>
                      . No emergency call or SMS was sent automatically.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-bold text-destructive-foreground shadow-sm"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  Call 112 now
                </a>
                <button
                  type="button"
                  onClick={handleResolveSos}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border bg-background px-3.5 py-2.5 text-xs font-semibold hover:bg-muted"
                >
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                  Mark resolved
                </button>
              </div>
            </div>
          )}

          {/* Cancelled notice */}
          {workflow === "cancelled" && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border bg-card p-3.5 text-xs shadow-sm"
            >
              <span className="font-medium text-foreground">
                SOS countdown cancelled. No emergency alert was created.
              </span>
              <button
                type="button"
                onClick={() => setWorkflow("idle")}
                className="font-semibold text-primary hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Primary SOS Trigger / Countdown Circle */}
          <div className="flex flex-col items-center rounded-2xl border bg-card p-6 shadow-sm">
            {countdown !== null ? (
              <>
                <button
                  type="button"
                  onClick={cancelCountdown}
                  aria-label={`Cancel SOS countdown (${countdown} seconds left)`}
                  className="flex h-48 w-48 flex-col items-center justify-center rounded-full bg-warning text-foreground shadow-xl ring-8 ring-warning/30"
                >
                  <span className="font-display text-5xl font-bold" data-testid="sos-countdown-value">
                    {countdown}
                  </span>
                  <span className="mt-2 text-xs font-bold uppercase tracking-wider">
                    Tap to cancel
                  </span>
                </button>
                <p className="mt-4 text-center text-sm font-medium text-foreground">
                  Confirming SOS in {countdown}s…
                </p>
                <button
                  type="button"
                  onClick={cancelCountdown}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-muted"
                >
                  <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                  Cancel SOS
                </button>
              </>
            ) : workflow === "locating" ? (
              <div className="flex flex-col items-center py-4 text-center">
                <div className="flex h-44 w-44 flex-col items-center justify-center rounded-full bg-destructive/90 text-destructive-foreground shadow-xl ring-8 ring-destructive/20">
                  <Crosshair className="h-10 w-10" aria-hidden="true" />
                  <span className="mt-2 text-sm font-bold">Reading GPS…</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Checking current browser GPS before recording your SOS alert.
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startCountdown}
                  disabled={workflow === "active"}
                  className="flex h-48 w-48 flex-col items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-2xl ring-8 ring-destructive/25 transition-transform hover:scale-[1.02] disabled:opacity-60"
                >
                  <Siren className="h-12 w-12" aria-hidden="true" />
                  <span className="mt-2 font-display text-2xl font-bold">
                    {workflow === "active" ? "ACTIVE" : "SOS"}
                  </span>
                  <span className="mt-1 text-[11px] font-medium opacity-90">
                    {workflow === "active" ? "Emergency recorded" : "5s confirmation"}
                  </span>
                </button>
                <p className="mt-4 max-w-sm text-center text-xs text-muted-foreground">
                  {workflow === "active"
                    ? "SOS is active on this device. Use Call 112 or share your prepared details below."
                    : "Starts a 5-second countdown before capturing your browser GPS, saving an on-device family alert, and preparing 112/family actions. Nothing dials or sends automatically."}
                </p>
              </>
            )}
          </div>

          {/* Emergency Details & Actions Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Location & Timestamp Card */}
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">Emergency location</p>
                <span
                  data-testid="sos-location-status"
                  className={
                    "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " +
                    (displayLocationStatus === "live"
                      ? "bg-success text-white"
                      : displayLocationStatus === "last-known"
                        ? "bg-warning text-foreground"
                        : "border bg-muted text-muted-foreground")
                  }
                >
                  {displayLocationStatus === "live"
                    ? "Live"
                    : displayLocationStatus === "last-known"
                      ? "Last known"
                      : "Unavailable"}
                </span>
              </div>

              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Activation time:</dt>
                  <dd className="font-medium text-foreground">
                    {activeRecord ? formatTimestamp(activeRecord.activatedAt) : "Not activated"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Coordinates:</dt>
                  <dd className="font-mono font-medium text-foreground" data-testid="sos-coords">
                    {displayFix ? formatCoordinates(displayFix.latitude, displayFix.longitude) : "Unavailable"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">GPS accuracy:</dt>
                  <dd className="font-medium text-foreground">
                    {displayFix ? `±${Math.round(displayFix.accuracy)} m` : "–"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Last GPS update:</dt>
                  <dd className="font-medium text-foreground">
                    {displayFix ? formatTimestamp(displayFix.timestamp) : "Never"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Permission:</dt>
                  <dd className="font-medium text-foreground">{permission}</dd>
                </div>
              </dl>

              {displayError && (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 p-2 text-[11px] text-destructive">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{displayError}</span>
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleCheckGps();
                  }}
                  disabled={checkingGps || !isGeolocationSupported()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingGps ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  {checkingGps ? "Checking GPS…" : "Refresh GPS"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(emergencyMessageText, () => {
                      setCopiedDetails(true);
                      window.setTimeout(() => setCopiedDetails(false), 2500);
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted"
                >
                  {copiedDetails ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      Copied details
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy details
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Scooter Health & Manual Emergency Actions Card */}
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="font-semibold">Scooter health &amp; actions</p>
              <div className="mt-2 rounded-xl border bg-muted/40 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    17-part condition summary
                  </span>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase " +
                      (displayHealth.faults > 0
                        ? "bg-destructive text-destructive-foreground"
                        : displayHealth.warnings > 0
                          ? "bg-warning text-foreground"
                          : "bg-success text-white")
                    }
                  >
                    {displayHealth.faults > 0
                      ? `${displayHealth.faults} fault(s)`
                      : displayHealth.warnings > 0
                        ? `${displayHealth.warnings} warning(s)`
                        : "All OK"}
                  </span>
                </div>
                {displayHealth.topIssues.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-muted-foreground">
                    {displayHealth.topIssues.slice(0, 3).map((issue) => (
                      <li key={issue.id} className="truncate">
                        • <span className="font-medium text-foreground">{issue.name}:</span>{" "}
                        {issue.issue}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted-foreground">All 17 monitored parts reported OK.</p>
                )}
              </div>

              <div className="mt-3 space-y-2">
                <a
                  className="flex items-center justify-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 py-2.5 text-sm font-bold text-destructive hover:bg-destructive/15"
                  href="tel:112"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  Call 112 now
                </a>

                <button
                  type="button"
                  onClick={() => setFamilyMessageOpen((v) => !v)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border py-2 text-xs font-semibold hover:bg-muted"
                >
                  <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                  {familyMessageOpen ? "Hide family message" : "Prepare family message"}
                </button>

                <p className="text-center text-[11px] text-muted-foreground">
                  Saved emergency records appear on the{" "}
                  <Link to="/family" className="font-semibold text-primary underline">
                    Family page
                  </Link>{" "}
                  on this device.
                </p>
              </div>
            </div>
          </div>

          {/* Prepared Family Message Drawer */}
          {familyMessageOpen && (
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Prepared emergency message</p>
                <span className="text-[11px] text-muted-foreground">Manual send only</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Copy and paste this summary into SMS, WhatsApp, or email. RideGuard never transmits messages automatically without a connected messaging service.
              </p>
              <pre
                data-testid="sos-family-message-preview"
                className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-xl border bg-muted/50 p-3 font-mono text-[11px] text-foreground"
              >
                {emergencyMessageText}
              </pre>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(emergencyMessageText, () => {
                      setCopiedFamilyMsg(true);
                      window.setTimeout(() => setCopiedFamilyMsg(false), 2500);
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  {copiedFamilyMsg ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Message copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy family message
                    </>
                  )}
                </button>
                <Link
                  to="/family"
                  className="rounded-xl border px-3.5 py-2 text-xs font-semibold hover:bg-muted"
                >
                  Open Family dashboard
                </Link>
              </div>
            </div>
          )}
        </main>
        <SubpageNav active="sos" />
      </div>
      <KaviFloatingAssistant triggerClassName="right-3 top-24" />
    </>
  );
}
