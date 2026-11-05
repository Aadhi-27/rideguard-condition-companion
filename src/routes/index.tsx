import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/site.css?raw";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "3D vehicle condition | RideGuard" },
      { name: "description", content: "Rotate a live 3D view of your scooter and check tyres, engine, brakes and lights." },
      { property: "og:title", content: "3D vehicle condition | RideGuard" },
      { property: "og:description", content: "Live health of every part of your two-wheeler in 3D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { "lang": "en" }, body: {  } } },
  component: Index,
});

function Index() {
  useImportedLayout();
  const [dark, setDark] = useState(false);
  const [selectedPart, setSelectedPart] = useState<number | null>(null);
  const [rotation, setRotation] = useState({ x: -12, y: -25 });
  const dragStart = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [kaviOpen, setKaviOpen] = useState(false);
  const kaviTrigger = useRef<HTMLButtonElement>(null);
  const kaviClose = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDark(window.localStorage.getItem("theme") === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);
  useEffect(() => {
    if (!kaviOpen) return;
    kaviClose.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeKavi();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kaviOpen]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }
  function closeKavi() {
    setKaviOpen(false);
    kaviTrigger.current?.focus();
  }

  return (
    <>
      <style>{capturedCSS}</style>
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background pb-24">
        <header className={"sticky top-0 z-20 flex items-center justify-between \x62order-b \x62g-background/\x390 px-5 py-4 \x62ackdrop-blur"}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">RideGuard</p>
            <h1 className="text-xl font-bold">3D condition</h1>
          </div>
          <div className="flex items-center gap-2">
            <button className={"rounded-full \x62order p-2 text-muted-foreground hover:text-foreground"} aria-label="Toggle theme" onClick={toggleTheme}>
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
            <a className={"flex items-center gap-1 rounded-full \x62g-destructive px-3 py-2 text-xs font-bold text-destructive-foreground"} href="/sos"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 18v-6a5 5 0 1 1 10 0v6" /><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z" /><path d="M21 12h1" /><path d="M18.5 4.5 18 5" /><path d="M2 12h1" /><path d="M12 2v1" /><path d="m4.929 4.929.707.707" /><path d="M12 12v6" /></svg> SOS</a>
          </div>
        </header>
        <main className="flex-1 px-5 py-5">
          <p className={"mb-3 rounded-xl \x62order \x62order-warning \x62g-warning/\x310 p-3 text-xs"}>Sample view. Live data appears here once your bike's device is connected.</p>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-0"}>
            <div
              className="relative h-72 cursor-grab touch-none select-none [perspective:800px]"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                dragStart.current = { px: event.clientX, py: event.clientY, ...rotation };
              }}
              onPointerMove={(event) => {
                const start = dragStart.current;
                if (!start) return;
                setRotation({ x: start.x - (event.clientY - start.py) * 0.4, y: start.y + (event.clientX - start.px) * 0.5 });
              }}
              onPointerUp={() => { dragStart.current = null; }}
              onPointerCancel={() => { dragStart.current = null; }}
            >
              <div className="absolute inset-6" style={{ transformStyle: "preserve-3d", transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)` } as CSSProperties}>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(-24px)", opacity: "1" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(-16px)", opacity: "0.35" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(-8px)", opacity: "0.35" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(0px)", opacity: "0.35" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(8px)", opacity: "0.35" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(16px)", opacity: "0.35" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
                <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" } as CSSProperties}>
                  <svg className="absolute inset-0 h-full w-full" style={{ transform: "translateZ(24px)", opacity: "1" }} viewBox="0 0 300 200">
                    <circle className={"\x66ill-warning opacity-80"} cx="70" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="70" cy="145" r="18" />
                    <circle className={"\x66ill-success opacity-80"} cx="235" cy="145" r="38" />
                    <circle className={"\x66ill-card"} cx="235" cy="145" r="18" />
                    <path className={"\x66ill-secondary \x73troke-foreground"} d="M40 120 Q60 70 130 80 L190 80 Q210 60 225 40 L240 40 L250 110 L215 130 L110 130 Z" strokeWidth="2" />
                    <rect className={"\x66ill-success"} x="95" y="100" width="55" height="28" rx="6" />
                    <rect className={"\x66ill-foreground/\x370"} x="70" y="68" width="75" height="14" rx="7" />
                    <circle className={"\x66ill-destructive"} cx="248" cy="52" r="8" />
                  </svg>
                </div>
              </div>
              <p className="absolute bottom-2 w-full text-center text-xs text-muted-foreground">Drag to rotate</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button className="text-left" aria-pressed={selectedPart === 0} onClick={() => setSelectedPart(0)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 0 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Front tyre</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">29 psi</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 1} onClick={() => setSelectedPart(1)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 1 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-warning"} />
                  <span className="text-sm font-semibold">Rear tyre</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">24 psi, low</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 2} onClick={() => setSelectedPart(2)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 2 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Engine</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">78°C</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 3} onClick={() => setSelectedPart(3)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 3 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Brakes</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Pads 72%</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 4} onClick={() => setSelectedPart(4)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 4 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Battery</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">12.6 V</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 5} onClick={() => setSelectedPart(5)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 5 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-destructive"} />
                  <span className="text-sm font-semibold">Lights</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Left indicator out</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 6} onClick={() => setSelectedPart(6)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 6 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Belt / drive</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">OK</p>
              </div>
            </button>
            <button className="text-left" aria-pressed={selectedPart === 7} onClick={() => setSelectedPart(7)}>
              <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-3 " + (selectedPart === 7 ? "ring-2 ring-primary" : "")}>
                <div className="flex items-center gap-2">
                  <span className={"h-2.5 w-2.5 rounded-full \x62g-success"} />
                  <span className="text-sm font-semibold">Body</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">No impacts</p>
              </div>
            </button>
          </div>
        </main>
        <ImportedNav />
      </div>
      <audio className="hidden" />
      <video className="hidden" muted playsInline preload="auto" />
      <button ref={kaviTrigger} className="avatar-walk fixed z-40 block h-36 w-28 right-3 top-24" aria-label="Open Kavi assistant" aria-expanded={kaviOpen} aria-controls="kavi-panel" onClick={() => setKaviOpen(true)}>
        <div className="absolute inset-0">
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", pointerEvents: "auto" }}>
            <div style={{ width: "100%", height: "100%" }}>
              <picture style={{ display: "contents" }}>
                <source media="(max-width: 767px)" srcSet="data:image/webp;base64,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" />
                <img style={{ display: "block", width: "112px", height: "144px" }} width="112" height="144" src="data:image/webp;base64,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" data-site-import-static-fallback="canvas" alt="" />
              </picture>
            </div>
          </div>
        </div>
      </button>
      {kaviOpen && (
        <div id="kavi-panel" role="dialog" aria-label="Kavi assistant" className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 rounded-2xl border bg-card p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="font-[family-name:var(--font-display)] font-bold">Kavi · Tamil / English</p>
            <button ref={kaviClose} aria-label="Close" className="rounded-full border p-1" onClick={closeKavi}>
              <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Tap Talk. Kavi looks through your camera to know who you are.</p>
          <div className="mt-3 flex gap-2">
            <button className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground" type="button">
              <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19v3" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><rect x="9" y="2" width="6" height="13" rx="3" /></svg>Talk to Kavi
            </button>
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">Uses AI credits while talking.</p>
        </div>
      )}
      <ImportedAsideEditWithLovable />
    </>
  );
}

function ImportedNav() {
  return (
    <nav className={"fixed bottom-0 left-1/2 z-20 grid w-full max-w-md \x2dtranslate-x-1/\x32 grid-cols-6 \x62order-t \x62g-card"}>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>Home</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/tracking"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>Track</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground text-primary font-semibold" aria-current="page" href="#"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>3D</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/cameras"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /><circle cx="12" cy="13" r="3" /></svg>360°</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/family"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><path d="M16 3.128a4 4 0 0 1 0 7.744" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><circle cx="9" cy="7" r="4" /></svg>Family</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/nearby"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19.07 4.93A10 10 0 0 0 6.99 3.34" /><path d="M4 6h.01" /><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35" /><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67" /><path d="M12 18h.01" /><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67" /><circle cx="12" cy="12" r="2" /><path d="m13.41 10.59 5.66-5.66" /></svg>Nearby</a>
    </nav>
  );
}

function ImportedAsideEditWithLovable() {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <aside className="[will-change:transform,opacity]" id="lovable-badge" role="complementary" dir="ltr" lang="en" aria-label="Edit with Lovable"><a aria-label="Edit with Lovable" href="https://lovable.dev/projects/lovp_0g02tbe25d90fs9tbtgam9c9xy?utm_source=lovable-badge" id="lovable-badge-cta" rel="noopener nofollow" target="_blank">{"\n\t\t"}<span id="lovable-badge-text">Edit with</span>{"\n\t\t"}<span id="lovable-badge-logo"><svg xmlns="http://www.w3.org/2000/svg" width="52" height="16" fill="none" viewBox="0 0 52 16">{"\n  "}<path fill="#FCFBF8" fillRule="evenodd" d="M20.318 5.25c.643 0 1.206.14 1.69.418a2.81 2.81 0 0 1 1.118 1.191c.266.513.4 1.115.4 1.807s-.134 1.296-.4 1.812a2.81 2.81 0 0 1-1.118 1.193c-.484.278-1.047.418-1.69.418s-1.208-.14-1.695-.418a2.85 2.85 0 0 1-1.125-1.193c-.262-.516-.393-1.12-.393-1.812s.131-1.294.393-1.807a2.848 2.848 0 0 1 1.125-1.191c.487-.279 1.052-.418 1.695-.418Zm0 1.425c-.27 0-.504.076-.7.228-.193.147-.34.37-.443.67-.102.295-.153.66-.153 1.093 0 .435.05.801.153 1.1.102.3.25.524.443.676.196.147.43.22.7.22.27 0 .502-.073.694-.22.193-.152.341-.375.443-.67.103-.299.153-.667.153-1.106 0-.65-.112-1.145-.337-1.481a1.08 1.08 0 0 0-.953-.51ZM32.7 5.25c.61 0 1.127.1 1.549.3.422.197.74.48.953.849.217.368.325.809.325 1.32v2.704c0 .29.02.562.062.812.044.245.108.4.19.466V12h-1.935a5.895 5.895 0 0 1-.105-.684 7.745 7.745 0 0 1-.02-.228 2.293 2.293 0 0 1-.151.203c-.205.242-.47.437-.793.584-.32.143-.685.215-1.094.215-.406 0-.77-.08-1.094-.24a1.845 1.845 0 0 1-.756-.682 1.984 1.984 0 0 1-.27-1.045c0-.606.178-1.069.535-1.388.356-.324.87-.534 1.542-.633l1.125-.16c.225-.032.403-.074.534-.123a.622.622 0 0 0 .288-.196.549.549 0 0 0 .093-.327.65.65 0 0 0-.11-.367.702.702 0 0 0-.32-.27c-.14-.07-.31-.105-.51-.105-.32 0-.576.083-.768.251-.193.164-.298.39-.314.676h-1.923c.016-.434.147-.82.393-1.155.25-.34.596-.604 1.039-.792.442-.189.954-.283 1.535-.283Zm.99 3.498a.98.98 0 0 1-.215.14 2.49 2.49 0 0 1-.584.178l-.473.092c-.315.061-.553.156-.713.283-.155.127-.233.305-.233.534 0 .23.084.412.252.547.168.135.383.203.645.203s.494-.058.694-.173c.201-.118.355-.282.461-.49.11-.21.166-.448.166-.714v-.6Zm4.526-2.375c.065-.125.138-.243.221-.349.197-.25.437-.44.719-.571.282-.135.6-.203.952-.203.528 0 .988.138 1.377.412.389.275.688.67.896 1.186.21.512.314 1.12.314 1.824 0 .7-.107 1.309-.32 1.825-.213.512-.518.906-.915 1.18-.393.275-.854.412-1.383.412-.352 0-.667-.062-.946-.184a1.832 1.832 0 0 1-.7-.554 2.2 2.2 0 0 1-.234-.383V12h-1.843V3h1.862v3.373Zm1.284.296c-.274 0-.51.085-.707.253-.192.163-.338.397-.436.7a3.376 3.376 0 0 0-.148 1.05c0 .406.05.759.148 1.058.098.299.243.53.436.694.197.164.433.246.707.246.279 0 .512-.082.7-.246.193-.164.336-.395.43-.694.099-.3.148-.652.148-1.058 0-.405-.05-.757-.147-1.056-.095-.299-.238-.53-.43-.694a1.015 1.015 0 0 0-.7-.253Zm9.416-1.419c.602 0 1.136.131 1.604.393.466.262.829.643 1.086 1.143.263.5.394 1.097.394 1.794 0 .25-.002.449-.006.596H47.51c.018.288.071.538.164.75a1.3 1.3 0 0 0 .491.596c.214.13.465.196.757.196.319 0 .583-.082.792-.246.209-.167.34-.403.393-.706h1.862a2.48 2.48 0 0 1-.485 1.235 2.54 2.54 0 0 1-1.051.805c-.439.188-.949.283-1.53.283-.655 0-1.225-.125-1.708-.375a2.672 2.672 0 0 1-1.13-1.143c-.267-.508-.4-1.137-.4-1.887 0-.712.14-1.327.418-1.843a2.86 2.86 0 0 1 1.155-1.186c.491-.27 1.051-.405 1.678-.405Zm-.044 1.345c-.274 0-.516.068-.725.203a1.29 1.29 0 0 0-.479.59 2.045 2.045 0 0 0-.132.498h2.562a1.873 1.873 0 0 0-.138-.602 1.061 1.061 0 0 0-.418-.516 1.243 1.243 0 0 0-.67-.173Z" clipRule="evenodd" />{"\n  "}<path fill="#FCFBF8" d="m26.605 9.995 1.342-4.566h1.924L27.628 12h-2.07l-2.33-6.57h1.98l1.397 4.565Zm-13.013.143h2.256c1.632 0 1.421 1.837 1.418 1.861h-5.603V3h1.93v7.138Zm31.516 1.861h-1.862V3h1.862v8.999Z" />{"\n  "}<path fill="url(#a)" fillRule="evenodd" d="M2.7 3c1.492 0 2.7 1.192 2.7 2.663v1.012h.9c1.49 0 2.7 1.192 2.7 2.662S7.791 12 6.3 12H0V5.663C0 4.193 1.209 3 2.7 3Z" clipRule="evenodd" />{"\n  "}<defs><radialGradient id="a" cx="0" cy="0" r="1" gradientTransform="matrix(-1.54236 7.07838 -10.231 -2.15602 4.627 5.022)" gradientUnits="userSpaceOnUse"><stop offset=".106" stopColor="#FE7B02" /><stop offset=".394" stopColor="#FE3F21" /><stop offset=".608" stopColor="#F858BC" /><stop offset=".929" stopColor="#575ECF" /></radialGradient></defs>{"\n"}</svg>{"\n\n"}</span>{"\n\t"}</a><span id="lovable-badge-divider" aria-hidden="true" /><button className="min-w-[24px]" id="lovable-badge-close" aria-label="Dismiss" title="Dismiss" type="button" onClick={() => setClosed(true)}>{"\n\t\t"}<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">{"\n\t\t\t"}<path d="M10.646 4.646a.5.5 0 1 1 .707.708L8.707 8l2.646 2.646a.5.5 0 1 1-.707.707L8 8.707l-2.646 2.646a.5.5 0 1 1-.708-.707L7.293 8 4.646 5.354a.5.5 0 1 1 .708-.708L8 7.293l2.646-2.647Z" />{"\n\t\t"}</svg>{"\n\t"}</button></aside>
  );
}


function useImportedLayout() {
  useEffect(() => {
    const loopingVideos = Array.from(
      document.querySelectorAll<HTMLVideoElement>("video[loop]:not([autoplay]):not([controls])"),
    )
      .filter((video) => video.muted && !video.closest("[data-site-import-carousel-store]"))
      .slice(0, 32);
    const videoObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting) void video.play().catch(() => {});
        else video.pause();
      }
    });
    loopingVideos.forEach((video) => videoObserver.observe(video));
    return () => {
      videoObserver.disconnect();
      loopingVideos.forEach((video) => video.pause());
    };
  }, []);
}
