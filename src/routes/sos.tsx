import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/pages/sos.css?raw";

export const Route = createFileRoute("/sos")({
  head: () => ({
    meta: [
      { title: "Emergency SOS | RideGuard" },
      { name: "description", content: "Tap once to call 112 and alert your family with your live location." },
      { property: "og:title", content: "Emergency SOS | RideGuard" },
      { property: "og:description", content: "One-tap emergency call and family alert for riders." },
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
  const [countdown, setCountdown] = useState<number | null>(null);
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      window.location.href = "tel:112";
      return;
    }
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);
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
            <h1 className="text-xl font-bold">Emergency SOS</h1>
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
            <a className={"flex items-center gap-1 rounded-full \x62g-destructive px-3 py-2 text-xs font-bold text-destructive-foreground"} aria-current="page" href="#"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 18v-6a5 5 0 1 1 10 0v6" /><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z" /><path d="M21 12h1" /><path d="M18.5 4.5 18 5" /><path d="M2 12h1" /><path d="M12 2v1" /><path d="m4.929 4.929.707.707" /><path d="M12 12v6" /></svg> SOS</a>
          </div>
        </header>
        <main className="flex-1 px-5 py-5">
          <div className="flex flex-col items-center py-6">
            <button className={"flex h-52 w-52 flex-col items-center justify-center rounded-full \x62g-destructive text-destructive-foreground \x73hadow-2xl \x72ing-8 \x72ing-destructive/\x325"} onClick={() => setCountdown(countdown === null ? 5 : null)}>
              <svg className="h-14 w-14" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 18v-6a5 5 0 1 1 10 0v6" />
                <path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z" />
                <path d="M21 12h1" />
                <path d="M18.5 4.5 18 5" />
                <path d="M2 12h1" />
                <path d="M12 2v1" />
                <path d="m4.929 4.929.707.707" />
                <path d="M12 12v6" />
              </svg>
              <span className="mt-2 font-display text-2xl font-bold">{countdown ?? "SOS"}</span>
            </button>
            <p className="mt-4 text-center text-sm text-muted-foreground">{countdown === null ? "Tap to call 112 (Tamil Nadu emergency response)" : "Calling 112 in a moment… tap again to cancel"}</p>
          </div>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm"}>
            <p className="font-semibold">Alert your family</p>
            <p className="mt-1 text-sm text-muted-foreground">Sign in and add family phone numbers on the <a className="font-semibold text-primary" href="/family">Family page</a> to alert them.</p>
            <a className={"mt-3 flex items-center justify-center gap-2 rounded-xl \x62order py-2 text-sm font-semibold"} href="tel:112"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" /></svg>Call 112 now</a>
          </div>
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm mt-4 flex items-center gap-3"}>
            <svg className="h-5 w-5 text-accent" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <div className="text-sm">
              <p className="font-semibold">Your live location</p>
              <p className="text-xs text-muted-foreground">Location blocked or unavailable. Allow location for SOS.</p>
            </div>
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
