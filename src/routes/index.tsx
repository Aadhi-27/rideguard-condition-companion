import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useLocation, useSearch } from "@tanstack/react-router";
import {
  AlertTriangle,
  Bike,
  Box,
  Camera,
  CheckCircle2,
  Hash,
  HeartHandshake,
  Home,
  MapPin,
  Minimize2,
  Moon,
  Pencil,
  Phone,
  Radar,
  RefreshCw,
  Shield,
  ShieldCheck,
  Siren,
  Sun,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { RiderAccountSection } from "@/components/auth/RiderAccountSection";
import { SubpageNav } from "@/components/SubpageNav";
import { ServiceBookingDialog } from "@/components/scooter/ServiceBookingDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { isProfileEmpty } from "@/lib/supabase/profiles";
import { readParkingModeState } from "@/lib/safety/antiTheft";
import { readSafetyFamilyAlerts } from "@/lib/safety/familyAlerts";
import {
  demoCondition,
  readScooterCondition,
  summarizeCondition,
} from "@/lib/scooter/parts";
import {
  createRideguardMessageHandler,
  type RideguardBridgePayload,
} from "@/lib/scooter/rideguardBridge";
import {
  cancelServiceBooking,
  readServiceBookings,
  type ServiceBooking,
} from "@/lib/scooter/serviceBookings";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { tab?: "home" | "3d" } =>
    search["tab"] === "3d" ? { tab: "3d" } : search["tab"] === "home" ? { tab: "home" } : {},
  head: () => ({
    meta: [
      { title: "RideGuard · Rider Home & 3D Scooter Companion" },
      {
        name: "description",
        content:
          "Manage your RideGuard rider profile, fingerprint and camera face verification, live 3D scooter diagnostics with Kavi, and safety tools.",
      },
      { property: "og:title", content: "RideGuard · Rider Home & 3D Scooter Companion" },
      {
        property: "og:description",
        content:
          "Rider authentication, 3D scooter condition monitor, Ask Kavi AI, and safety navigation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

function Index() {
  const location = useLocation();
  const search = useSearch({ strict: false }) as { tab?: string };
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const {
    status: authStatus,
    profile,
    profileLoading,
    profileError,
    schemaMissing,
    refreshProfile,
    user,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<"home" | "3d">(() =>
    search?.tab === "3d" ? "3d" : "home",
  );

  const [dark, setDark] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [familyShared, setFamilyShared] = useState<RideguardBridgePayload | null>(null);
  const [bookingPayload, setBookingPayload] = useState<RideguardBridgePayload | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [parkingArmed, setParkingArmed] = useState(false);
  const [familyAlertCount, setFamilyAlertCount] = useState(0);

  // Sync URL ?tab=home | 3d when SubpageNav links navigate within "/"
  useEffect(() => {
    const searchStr = typeof location.searchStr === "string" ? location.searchStr : window.location.search;
    const params = new URLSearchParams(searchStr);
    const requestedTab = params.get("tab") === "3d" ? "3d" : "home";
    setActiveTab(requestedTab);
  }, [location.searchStr]);

  useEffect(() => {
    setHydrated(true);
    setDark(window.localStorage.getItem("theme") === "dark");
    setBookings(readServiceBookings());
    setParkingArmed(readParkingModeState().enabled);
    setFamilyAlertCount(readSafetyFamilyAlerts().length);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  useEffect(() => {
    if (!bookingOpen && hydrated) {
      setBookings(readServiceBookings());
    }
  }, [bookingOpen, hydrated]);

  useEffect(() => {
    const handleMessage = createRideguardMessageHandler({
      expectedOrigin: window.location.origin,
      getIframeWindow: () => iframeRef.current?.contentWindow,
      getCurrentWindow: () => window,
      onFamily: (payload) => {
        setFamilyShared(payload);
        setFamilyAlertCount(readSafetyFamilyAlerts().length);
      },
      onBook: (payload) => {
        setBookingPayload(payload);
        setBookingOpen(true);
      },
    });
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  const healthSummary = useMemo(() => {
    const cond = hydrated ? readScooterCondition() : demoCondition();
    return summarizeCondition(cond);
  }, [hydrated]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  function switchTab(next: "home" | "3d") {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "3d") {
        url.searchParams.set("tab", "3d");
      } else {
        url.searchParams.delete("tab");
      }
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  }

  function jumpToAccount() {
    if (activeTab !== "home") {
      switchTab("home");
    }
    window.setTimeout(() => {
      document.getElementById("rider-account")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  const isSignedIn = authStatus === "authenticated" && Boolean(user);
  const showing3d = isSignedIn && activeTab === "3d";

  useEffect(() => {
    if (authStatus !== "loading" && !isSignedIn && activeTab === "3d") {
      switchTab("home");
    }
  }, [authStatus, isSignedIn, activeTab]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              onClick={() => switchTab("home")}
              className="flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                <Shield className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold tracking-tight">RideGuard</span>
            </Link>

            {isSignedIn && (
              <div
                role="group"
                aria-label="Home workspace mode"
                className="ml-1 inline-flex rounded-xl border bg-muted/50 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={activeTab === "home"}
                  onClick={() => switchTab("home")}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === "home"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  Home
                </button>
                <button
                  type="button"
                  aria-pressed={activeTab === "3d"}
                  onClick={() => switchTab("3d")}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === "3d"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Kavi
                </button>
              </div>
            )}
          </div>

          <nav aria-label="RideGuard apps" className="flex items-center gap-1 sm:gap-1.5">
            {isSignedIn && (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden min-h-[40px] whitespace-nowrap shrink-0 md:inline-flex"
                >
                  <Link to="/tracking">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Track
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden min-h-[40px] whitespace-nowrap shrink-0 md:inline-flex"
                >
                  <Link to="/security">
                    <Shield className="h-4 w-4" aria-hidden="true" />
                    Security
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden min-h-[40px] whitespace-nowrap shrink-0 md:inline-flex"
                >
                  <Link to="/cameras">
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    360°
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden min-h-[40px] whitespace-nowrap shrink-0 md:inline-flex"
                >
                  <Link to="/family">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    Family
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden min-h-[40px] whitespace-nowrap shrink-0 md:inline-flex"
                >
                  <Link to="/nearby">
                    <Radar className="h-4 w-4" aria-hidden="true" />
                    Nearby
                  </Link>
                </Button>
              </>
            )}

            <Button
              type="button"
              variant={isSignedIn ? "secondary" : "outline"}
              size="sm"
              className="min-h-[40px] whitespace-nowrap shrink-0"
              onClick={jumpToAccount}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isSignedIn ? profile?.full_name || user?.email?.split("@")[0] || "Profile" : "Sign In"}
              </span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {isSignedIn && (
              <Button
                asChild
                variant="destructive"
                size="sm"
                className="min-h-[40px] font-bold whitespace-nowrap shrink-0"
              >
                <Link to="/sos" aria-label="SOS">
                  <Siren className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">SOS</span>
                </Link>
              </Button>
            )}
          </nav>
        </div>
      </header>

      {/* Family shared notification banner from 3D WonderSnap bridge */}
      {familyShared && !showing3d && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-between gap-2 border-b bg-card px-4 py-2.5 text-xs"
        >
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="truncate font-medium">
                Shared <strong>{familyShared.name || familyShared.part}</strong> health note with
                Family.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button asChild size="sm" variant="secondary" className="h-8 px-3 text-xs">
                <Link to="/family">View Family</Link>
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                aria-label="Dismiss family notice"
                onClick={() => setFamilyShared(null)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={
          showing3d
            ? "flex flex-1 flex-col"
            : isSignedIn
              ? "mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 pb-28 sm:px-6"
              : "mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 pb-12 sm:px-6"
        }
      >
        {!showing3d && (
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  {isSignedIn
                    ? profile?.vehicle_model || profile?.vehicle_number
                      ? `${profile?.vehicle_model || "Scooter not set"}${profile?.vehicle_number ? ` · ${profile.vehicle_number}` : ""}`
                      : profileLoading
                        ? "Loading rider profile…"
                        : "Rider Dashboard"
                    : "RideGuard Companion"}
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                  {isSignedIn
                    ? `Welcome back, ${profile?.full_name || user?.email?.split("@")[0] || "Rider"}`
                    : "Your scooter, guarded & explained"}
                </h1>
                <p className="max-w-2xl text-sm text-muted-foreground">
                  {isSignedIn
                    ? "Inspect all 17 scooter parts in full-screen 3D with Kavi, manage hardware biometrics, or open your live safety controls."
                    : "Sign in or create a rider account to unlock 3D scooter diagnostics, Ask Kavi AI, live GPS tracking, security guard, 360° cameras, family alerts, and nearby riders."}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {isSignedIn && (
                  <Button
                    type="button"
                    className="min-h-[44px] whitespace-nowrap shrink-0"
                    onClick={() => switchTab("3d")}
                  >
                    <Box className="h-4 w-4" aria-hidden="true" />
                    Open Full 3D &amp; Kavi
                  </Button>
                )}
                <Button
                  type="button"
                  variant={isSignedIn ? "outline" : "default"}
                  className="min-h-[44px] whitespace-nowrap shrink-0"
                  onClick={jumpToAccount}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {isSignedIn ? "Biometrics & Profile" : "Rider Sign In"}
                </Button>
              </div>
            </div>

            {isSignedIn && (
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => switchTab("3d")}
                  className="rounded-xl border bg-background/60 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <p className="text-xs text-muted-foreground">17-Part Health</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                    {healthSummary.faults > 0
                      ? `${healthSummary.faults} fault · ${healthSummary.warnings} warn`
                      : healthSummary.warnings > 0
                        ? `${healthSummary.warnings} check soon`
                        : "All 17 OK"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-primary">
                    Tap to inspect in 3D
                  </p>
                </button>

                <Link
                  to="/security"
                  className="rounded-xl border bg-background/60 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <p className="text-xs text-muted-foreground">Parking Guard</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    {parkingArmed ? "Armed" : "Ready"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-primary">
                    Anti-theft &amp; geofence
                  </p>
                </Link>

                <Link
                  to="/family"
                  className="rounded-xl border bg-background/60 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <p className="text-xs text-muted-foreground">Family Safety</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                    {familyAlertCount > 0 ? `${familyAlertCount} alert(s)` : "No alerts"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-primary">
                    Open Family dashboard
                  </p>
                </Link>

                <button
                  type="button"
                  onClick={jumpToAccount}
                  className="rounded-xl border bg-background/60 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <p className="text-xs text-muted-foreground">Rider Verification</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    {profile?.biometric_enabled || profile?.face_enrolled
                      ? "Biometrics Ready"
                      : "Signed In"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-primary">
                    Manage Face &amp; Fingerprint
                  </p>
                </button>
              </div>
            )}
          </section>
        )}

        {!showing3d && isSignedIn && (
          <section
            aria-label="Saved Rider Profile Overview"
            data-testid="dashboard-rider-profile"
            className="rounded-2xl border bg-card p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold text-foreground">Rider Profile</h2>
                <p className="text-xs text-muted-foreground">
                  {user?.email || "Authenticated rider account"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {profileError && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[38px]"
                    disabled={profileLoading}
                    onClick={() => void refreshProfile()}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${profileLoading ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    Retry
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[38px]"
                  onClick={jumpToAccount}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Profile
                </Button>
              </div>
            </div>

            {profileLoading && !profile ? (
              <div
                data-testid="dashboard-profile-loading"
                className="mt-4 rounded-xl border bg-muted/40 p-4 text-xs text-muted-foreground"
              >
                Loading your saved rider profile…
              </div>
            ) : null}

            {profileError && (
              <div
                role="alert"
                data-testid="dashboard-profile-error"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    {schemaMissing ? "Database table setup needed" : "Unable to sync rider profile"}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{profileError}</p>
                </div>
              </div>
            )}

            {(!profileLoading || Boolean(profile)) && (
              <>
                {!profileError && isProfileEmpty(profile) && (
                  <p
                    data-testid="dashboard-profile-empty"
                    className="mt-4 rounded-xl border border-dashed bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground"
                  >
                    No rider profile details saved yet. Fill in your details below and click Save Rider Profile.
                  </p>
                )}

                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <UserCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Rider Name
                    </dt>
                    <dd
                      data-testid="dashboard-profile-name"
                      className="mt-1 text-sm font-semibold text-foreground"
                    >
                      {profile?.full_name?.trim() || "Not set"}
                    </dd>
                  </div>

                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Phone Number
                    </dt>
                    <dd
                      data-testid="dashboard-profile-phone"
                      className="mt-1 text-sm font-semibold text-foreground"
                    >
                      {profile?.phone?.trim() || "Not set"}
                    </dd>
                  </div>

                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Bike className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Scooter Model
                    </dt>
                    <dd
                      data-testid="dashboard-profile-model"
                      className="mt-1 text-sm font-semibold text-foreground"
                    >
                      {profile?.vehicle_model?.trim() || "Not set"}
                    </dd>
                  </div>

                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Hash className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Registration Plate
                    </dt>
                    <dd
                      data-testid="dashboard-profile-plate"
                      className="mt-1 font-mono text-sm font-semibold uppercase text-foreground"
                    >
                      {profile?.vehicle_number?.trim() || "Not set"}
                    </dd>
                  </div>

                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <HeartHandshake className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Emergency Family Contact
                    </dt>
                    <dd
                      data-testid="dashboard-profile-emergency"
                      className="mt-1 text-sm font-semibold text-foreground"
                    >
                      {profile?.emergency_contact?.trim() || "Not set"}
                    </dd>
                  </div>

                  <div className="rounded-xl border bg-background/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Radar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Show on Nearby Riders
                    </dt>
                    <dd
                      data-testid="dashboard-profile-nearby"
                      className="mt-1 text-sm font-semibold text-foreground"
                    >
                      {profile?.nearby_sharing_enabled ? "Visible to nearby riders" : "Hidden"}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </section>
        )}

        {activeTab === "3d" && authStatus === "loading" && (
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <p className="text-sm font-medium text-muted-foreground">Restoring rider session…</p>
          </section>
        )}

        {showing3d ? (
          <section
            aria-label="Full-screen 3D Scooter and Ask Kavi"
            data-testid="kavi-3d-fullscreen"
            className="fixed inset-0 z-40 flex h-[100dvh] w-screen flex-col bg-slate-950 text-slate-100"
          >
            <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/95 px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-white">
                    3D Scooter &amp; Ask Kavi
                  </h2>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[36px] shrink-0 whitespace-nowrap border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
                onClick={() => switchTab("home")}
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Home
              </Button>
            </div>

            {familyShared && (
              <div
                role="status"
                aria-live="polite"
                className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-900 px-4 py-2 text-xs text-slate-100"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">
                    Shared <strong>{familyShared.name || familyShared.part}</strong> health note with
                    Family.
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button asChild size="sm" variant="secondary" className="h-7 px-2.5 text-xs">
                    <Link to="/family">View Family</Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-slate-300 hover:text-white"
                    aria-label="Dismiss family notice"
                    onClick={() => setFamilyShared(null)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}

            <iframe
              ref={iframeRef}
              src="/rideguard/index.html"
              title="RideGuard Ask Kavi"
              allow="microphone; camera; autoplay"
              className="min-h-0 h-full w-full flex-1 border-0 bg-slate-950"
            />
          </section>
        ) : (
          <div id="rider-account" className="space-y-5">
            <RiderAccountSection />

            {isSignedIn && bookings.length > 0 && (
              <section className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-foreground">
                      Scheduled Service ({bookings.length})
                    </h2>
                  </div>
                </div>
                <ul className="mt-3 space-y-2">
                  {bookings.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {b.partName} · {b.serviceType === "doorstep" ? "Doorstep" : "Service center"}
                        </p>
                        <p className="truncate text-muted-foreground">
                          {b.slot} · {b.id}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Cancel booking ${b.id}`}
                        onClick={() => setBookings(cancelServiceBooking(b.id))}
                        className="min-h-[36px] text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>

      {isSignedIn && !showing3d && <SubpageNav active="home" />}

      <ServiceBookingDialog
        open={bookingOpen}
        payload={bookingPayload}
        onOpenChange={setBookingOpen}
      />
    </div>
  );
}
