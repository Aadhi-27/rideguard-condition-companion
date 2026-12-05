import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bike, Radar, RefreshCw, ShieldCheck } from "lucide-react";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import { useAuth } from "@/hooks/useAuth";
import capturedCSS from "../styles/pages/nearby.css?raw";

export const Route = createFileRoute("/nearby")({
  head: () => ({
    meta: [
      { title: "Nearby vehicles | RideGuard" },
      { name: "description", content: "Find RideGuard vehicles and riders sharing their live location near you." },
      { property: "og:title", content: "Nearby vehicles | RideGuard" },
      { property: "og:description", content: "See nearby RideGuard bikes and riders who share their real location." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

interface NearbyRider {
  id: string;
  displayName: string;
  vehicleModel: string;
  self: boolean;
}

function Index() {
  const { status: authStatus, configured, accessToken, profile, updateProfile } = useAuth();
  const [dark, setDark] = useState(false);
  const [riders, setRiders] = useState<NearbyRider[]>([]);
  const [loadingRiders, setLoadingRiders] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setDark(window.localStorage.getItem("theme") === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  const loadNearby = useCallback(async () => {
    if (!accessToken) return;
    setLoadingRiders(true);
    setNote(null);
    try {
      const res = await fetch("/api/auth/nearby", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = (await res.json().catch(() => null)) as {
        riders?: NearbyRider[];
        note?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        setNote(body?.error || `Unable to load nearby riders (HTTP ${res.status}).`);
        return;
      }
      setRiders(body?.riders ?? []);
      if (body?.note) setNote(body.note);
    } finally {
      setLoadingRiders(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (authStatus === "authenticated" && accessToken) {
      void loadNearby();
    }
  }, [accessToken, authStatus, loadNearby]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  async function handleToggleSharing() {
    if (!profile) return;
    setToggling(true);
    setNote(null);
    const next = !profile.nearby_sharing_enabled;
    const res = await updateProfile({ nearby_sharing_enabled: next });
    setToggling(false);
    if (!res.ok) {
      setNote(res.error || "Could not update nearby visibility.");
      return;
    }
    await loadNearby();
  }

  return (
    <>
      <style>{capturedCSS}</style>
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24 md:max-w-3xl">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">RideGuard</p>
            <h1 className="text-xl font-bold">Nearby vehicles</h1>
          </div>
          <div className="flex items-center gap-2">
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
          {authStatus === "authenticated" ? (
            <>
              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold">
                        Nearby rider directory visibility
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {profile?.nearby_sharing_enabled
                          ? "Visible to signed-in RideGuard riders with your scooter model only."
                          : "Hidden from nearby riders until you opt in."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={toggling || !profile}
                    onClick={() => void handleToggleSharing()}
                    className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      profile?.nearby_sharing_enabled
                        ? "bg-primary text-primary-foreground"
                        : "border bg-background hover:bg-muted"
                    }`}
                  >
                    {toggling
                      ? "Updating…"
                      : profile?.nearby_sharing_enabled
                        ? "Sharing On"
                        : "Enable Sharing"}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">Opted-in RideGuard riders ({riders.length})</p>
                  <button
                    type="button"
                    disabled={loadingRiders}
                    onClick={() => void loadNearby()}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingRiders ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>
                {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
                {riders.length === 0 ? (
                  <p className="mt-3 rounded-xl border bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                    No riders have opted into nearby sharing yet.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {riders.map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 px-3 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <Bike className="h-4 w-4 text-primary" aria-hidden="true" />
                          <div>
                            <p className="font-semibold text-foreground">
                              {r.displayName} {r.self ? "(You)" : ""}
                            </p>
                            <p className="text-muted-foreground">{r.vehicleModel}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border bg-card p-5 shadow-sm">
              <Radar className="h-8 w-8 text-primary" aria-hidden="true" />
              <p className="mt-2 font-semibold">Sign in to see nearby riders</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Only riders who sign in and opt in from their profile appear here.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/50 px-3.5 py-3 text-xs">
                <span className="text-muted-foreground">
                  {configured
                    ? "Sign in with your RideGuard account on Home to access Nearby riders."
                    : "Supabase authentication must be configured to enable rider accounts."}
                </span>
                <Link
                  to="/"
                  className="inline-flex min-h-[38px] items-center rounded-xl bg-primary px-3.5 py-2 font-semibold text-primary-foreground"
                >
                  Sign In on Home
                </Link>
              </div>
            </div>
          )}
        </main>
        <SubpageNav active="nearby" />
      </div>
      <KaviFloatingAssistant triggerClassName="left-3 bottom-28" />
    </>
  );
}
