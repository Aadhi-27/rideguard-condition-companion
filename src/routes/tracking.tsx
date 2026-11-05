import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/pages/tracking.css?raw";

export const Route = createFileRoute("/tracking")({
  head: () => ({
    meta: [
      { title: "Live tracking | RideGuard" },
      { name: "description", content: "See your real GPS position on a live map with speed and a geo-fence alert." },
      { property: "og:title", content: "Live tracking | RideGuard" },
      { property: "og:description", content: "Real-time GPS map, speed and geo-fence for your two-wheeler." },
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
            <h1 className="text-xl font-bold">Live tracking</h1>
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
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm overflow-hidden p-0"}>
            <div className="flex h-80 items-center justify-center p-6 text-center text-sm text-muted-foreground">Location permission was blocked. Allow location in your browser to track.</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm"}>
              <p className="text-xs text-muted-foreground">Speed</p>
              <p className="font-display text-3xl font-bold">–<span className="text-sm"> km/h</span></p>
            </div>
            <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm"}>
              <p className="text-xs text-muted-foreground">GPS accuracy</p>
              <p className="font-display text-3xl font-bold">–<span className="text-sm"> m</span></p>
            </div>
          </div>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm mt-4"}>
            <div className="flex items-center gap-3">
              <svg className="h-5 w-5 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <p className="flex-1 text-sm font-semibold">Geo-fence</p>
              <button className={"rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 \x62order"} disabled>Off</button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Turning it on remembers where you are now. Keep this page open on a phone left with the bike to get an alert if it moves.</p>
          </div>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm mt-4 flex items-center gap-3"}>
            <svg className="h-5 w-5 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2v10" />
              <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
            </svg>
            <p className="text-xs text-muted-foreground">Emergency engine shutdown and the bike's own GPS will work once your bike's tracking device is connected.</p>
          </div>
        </main>
        <ImportedNav />
      </div>
      <audio className="hidden" />
      <video className="hidden" muted playsInline preload="auto" />
      <button ref={kaviTrigger} className="avatar-walk fixed z-40 block h-36 w-28 left-3 bottom-28" aria-label="Open Kavi assistant" aria-expanded={kaviOpen} aria-controls="kavi-panel" onClick={() => setKaviOpen(true)}>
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
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground text-primary font-semibold" aria-current="page" href="#"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>Track</a>
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground" href="/condition"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>3D</a>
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
