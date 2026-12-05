import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SosHeaderLink, SubpageNav } from "@/components/SubpageNav";
import { KaviFloatingAssistant } from "@/components/scooter/KaviFloatingAssistant";
import capturedCSS from "../styles/pages/cameras.css?raw";

export const Route = createFileRoute("/cameras")({
  head: () => ({
    meta: [
      { title: "360° cameras | RideGuard" },
      { name: "description", content: "View live front, rear, left and right cameras around your two-wheeler from anywhere." },
      { property: "og:title", content: "360° cameras | RideGuard" },
      { property: "og:description", content: "Look all around your parked two-wheeler from your phone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: Index,
});

function Index() {
  const [dark, setDark] = useState(false);
  const [panX, setPanX] = useState(0);
  const panStart = useRef<{ px: number; pan: number } | null>(null);

  const activeView = Math.round(panX / 25) % 4;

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

  return (
    <>
      <style>{capturedCSS}</style>
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24 md:max-w-3xl">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-5 py-4 backdrop-blur">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">RideGuard</p>
            <h1 className="text-xl font-bold">360° view</h1>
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
        <main className="flex-1 px-5 py-5">
          <p className="mb-3 rounded-xl border border-warning bg-warning/10 p-3 text-xs">
            Sample view. Live data appears here once your bike&apos;s device is connected.
          </p>
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div
              className="relative h-64 cursor-grab touch-none select-none"
              style={
                {
                  backgroundImage: 'url("/site-assets/8380aa8ca7155f96.jpg")',
                  backgroundSize: "auto 100%",
                  backgroundPositionX: `${panX}%`,
                  backgroundRepeat: "repeat-x",
                } as CSSProperties
              }
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                panStart.current = { px: event.clientX, pan: panX };
              }}
              onPointerMove={(event) => {
                const start = panStart.current;
                if (!start) return;
                setPanX((((start.pan - (event.clientX - start.px) * 0.15) % 100) + 100) % 100);
              }}
              onPointerUp={() => {
                panStart.current = null;
              }}
              onPointerCancel={() => {
                panStart.current = null;
              }}
            >
              <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-destructive px-2 py-1 text-xs font-bold text-destructive-foreground">
                <span className="h-2 w-2 animate-pulse rounded-full bg-destructive-foreground" /> LIVE
              </span>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">Drag the picture to look around</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            <button
              type="button"
              className={"rounded-xl border py-2 text-sm font-semibold " + (activeView === 0 ? "bg-primary text-primary-foreground" : "bg-card")}
              aria-pressed={activeView === 0}
              onClick={() => setPanX(0)}
            >
              Front
            </button>
            <button
              type="button"
              className={"rounded-xl border py-2 text-sm font-semibold " + (activeView === 1 ? "bg-primary text-primary-foreground" : "bg-card")}
              aria-pressed={activeView === 1}
              onClick={() => setPanX(25)}
            >
              Right
            </button>
            <button
              type="button"
              className={"rounded-xl border py-2 text-sm font-semibold " + (activeView === 2 ? "bg-primary text-primary-foreground" : "bg-card")}
              aria-pressed={activeView === 2}
              onClick={() => setPanX(50)}
            >
              Rear
            </button>
            <button
              type="button"
              className={"rounded-xl border py-2 text-sm font-semibold " + (activeView === 3 ? "bg-primary text-primary-foreground" : "bg-card")}
              aria-pressed={activeView === 3}
              onClick={() => setPanX(75)}
            >
              Left
            </button>
          </div>
          <div className="mt-4 rounded-2xl border bg-card p-4 text-sm text-muted-foreground shadow-sm">
            4 cameras connected · recording saved for 7 days · motion alert on when parked.
          </div>
        </main>
        <SubpageNav active="cameras" />
      </div>
      <KaviFloatingAssistant triggerClassName="left-3 top-24" />
    </>
  );
}
