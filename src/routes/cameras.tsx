import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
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
  staticData: { importedDocument: { html: { "lang": "en" }, body: {  } } },
  component: Index,
});

function Index() {
  useImportedLayout();
  const [dark, setDark] = useState(false);
  const [kaviOpen, setKaviOpen] = useState(false);
  const kaviTrigger = useRef<HTMLButtonElement>(null);
  const kaviClose = useRef<HTMLButtonElement>(null);
  const [panX, setPanX] = useState(0);
  const panStart = useRef<{ px: number; pan: number } | null>(null);
  const [clock, setClock] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const activeView = Math.round(panX / 25) % 4;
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
            <h1 className="text-xl font-bold">360° view</h1>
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
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm p-0 overflow-hidden"}>
            <div
              className="relative h-64 cursor-grab touch-none select-none"
              style={{ backgroundImage: "url(\"/site-assets/8380aa8ca7155f96.jpg\")", backgroundSize: "auto 100%", backgroundPositionX: `${panX}%`, backgroundRepeat: "repeat-x" } as CSSProperties}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                panStart.current = { px: event.clientX, pan: panX };
              }}
              onPointerMove={(event) => {
                const start = panStart.current;
                if (!start) return;
                setPanX(((((start.pan - (event.clientX - start.px) * 0.15) % 100) + 100) % 100));
              }}
              onPointerUp={() => { panStart.current = null; }}
              onPointerCancel={() => { panStart.current = null; }}
            >
              <span className={"absolute left-3 top-3 flex items-center gap-1 rounded-full \x62g-destructive px-2 py-1 text-xs font-bold text-destructive-foreground"}><span className={"h-2 w-2 \x61nimate-pulse rounded-full \x62g-destructive-foreground"} /> LIVE</span>
              <span className={"absolute bottom-3 right-3 \x72ounded \x62g-foreground/\x370 px-2 py-1 font-mono text-xs text-background"}>{clock ?? "6:06:34 AM"}</span>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">Drag the picture to look around</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            <button className={"rounded-xl \x62order py-2 text-sm font-semibold " + (activeView === 0 ? "\x62g-primary text-primary-foreground" : "\x62g-card")} aria-pressed={activeView === 0} onClick={() => setPanX(0)}>Front</button>
            <button className={"rounded-xl \x62order py-2 text-sm font-semibold " + (activeView === 1 ? "\x62g-primary text-primary-foreground" : "\x62g-card")} aria-pressed={activeView === 1} onClick={() => setPanX(25)}>Right</button>
            <button className={"rounded-xl \x62order py-2 text-sm font-semibold " + (activeView === 2 ? "\x62g-primary text-primary-foreground" : "\x62g-card")} aria-pressed={activeView === 2} onClick={() => setPanX(50)}>Rear</button>
            <button className={"rounded-xl \x62order py-2 text-sm font-semibold " + (activeView === 3 ? "\x62g-primary text-primary-foreground" : "\x62g-card")} aria-pressed={activeView === 3} onClick={() => setPanX(75)}>Left</button>
          </div>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm mt-4 text-sm text-muted-foreground"}>4 cameras connected · recording saved for 7 days · motion alert on when parked.</div>
        </main>
        <ImportedNav />
      </div>
      <audio className="hidden" />
      <video className="hidden" muted playsInline preload="auto" />
      <button ref={kaviTrigger} className="avatar-walk fixed z-40 block h-36 w-28 left-3 top-24" aria-label="Open Kavi assistant" aria-expanded={kaviOpen} aria-controls="kavi-panel" onClick={() => setKaviOpen(true)}>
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
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/condition"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>3D</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground text-primary font-semibold" aria-current="page" href="#"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /><circle cx="12" cy="13" r="3" /></svg>360°</a>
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
