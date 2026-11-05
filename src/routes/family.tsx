import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/pages/family.css?raw";

export const Route = createFileRoute("/family")({
  head: () => ({
    meta: [
      { title: "Family riders | RideGuard" },
      { name: "description", content: "Register family members' face and fingerprint and approve rides for minors." },
      { property: "og:title", content: "Family riders | RideGuard" },
      { property: "og:description", content: "Manage who can ride, with parent approval for minors." },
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
            <h1 className="text-xl font-bold">Family</h1>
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
          <div className={"rounded-2xl \x62order \x62g-card p-4 \x73hadow-sm text-center"}>
            <p className="font-semibold">Sign in to manage your family</p>
            <p className="mt-1 text-sm text-muted-foreground">Faces, fingerprints and ride approvals are saved to your account and work on every phone.</p>
            <a className={"mt-3 block rounded-xl \x62g-primary py-3 font-semibold text-primary-foreground"} href="/auth">Sign in</a>
          </div>
        </main>
        <ImportedNav />
      </div>
      <audio className="hidden" />
      <video className="hidden" muted playsInline preload="auto" />
      <button ref={kaviTrigger} className="avatar-walk fixed z-40 block h-36 w-28 right-3 bottom-28" aria-label="Open Kavi assistant" aria-expanded={kaviOpen} aria-controls="kavi-panel" onClick={() => setKaviOpen(true)}>
        <div className="absolute inset-0">
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", pointerEvents: "auto" }}>
            <div style={{ width: "100%", height: "100%" }}>
              <picture style={{ display: "contents" }}>
                <source media="(max-width: 767px)" srcSet="data:image/webp;base64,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" />
                <img style={{ display: "block", width: "112px", height: "144px" }} width="112" height="144" src="data:image/webp;base64,UklGRooJAABXRUJQVlA4WAoAAAAwAAAAbwAAjwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIEAIAAAEnIBBI4WYXEREmCUhSZEVEaMeRJDlKrzDglAHSAMQaoNp/rzim74AfERH9nwDZkSTHdTQAaMA7aAAUCwOgEAzgUf47xViiZ3R8R/R/AhRFktQMh4HTQGEgOcC/q7xPXhH9nwD8Aez6/grd2kjy2Z9qBWa+3tyJql95NDkAw0kSjyeHeQKwOlnju/vMANQEdUdLh8ooqyZzJb1qpnWCuppNqo7mQXWzg7qZ7aqO5kGV7Zyq2nkV7YOoE0yim2AXZQFF5TJV4TRN4TXL3W5zGhS7iKvsqvZ5korC38l9HXyoZpc+1aFrXrtu9dp0i1fVlW+TvEw2zP1QrX5dVfyqKvnZoWkWsGtKhIcmRbBdsVrIhyLHsH1utaCPc2ZY2DqT49jnvWyRz1sWuXM7RzrutUAPJgP1mRxnn1m+TTP7+Epej2Rm58ywBzSnCsmMaeuA0wFNkXYg+wDYYy5fFpeHbAOaS5dVAJcdGBK7ZI8TWDWHF8CiWxzqpWg2oDn0S9JUYDjswDCNASTdCayqA8iyB8Discj6pag2oMm2S1JVYMh2YJjKAJLqBFbdAWTRA6D4LKJ+yboNKKLtknQVyKIdGKazk2HiA1g96lf2KB6OG5C+RYVm38I+/+Vv8v/fx+bSn+WYGfZdWpxtZo1TZ0ocm0mBjnvNAvd7ORJbHemyE7UYq4y4r0wNHxND30trKfCPAlZQOCCEBQAA0B8AnQEqcACQAD4xGIpDoiGhEojU/CADBLGEOADMiu9+q9idub0X5M9HVqH67yN/qvyq7A3is/5vqOeYD9c/2I91f0ZegB/hf6r6Tvs1/tJ7AH7gel3/2f8P8H37U/sn8Bv6zaqF1V6uleB/aJmH0YDjdo0P9H6h/+R5XPon/ie4P+oP+v4C39kiQgccTbkcpdUsElDbDe7dWDd0zgamAMUvNXAn/de2p1Zg7Hv3rt0P7R2Ob1/Fr6wgDtV1mLe6PrjdsGVrt8XJzUHuzA6l1Yfah2IFG5cK0WQtumaiZhp5yIKfZThrZNKSYQA+k9z1Haul7t18KLDUXjy4PKodhlRZD+gC7QAA/u56QCtzjWj//8cI/wWxcBs8Wa+6WSCC99GnwbwatUWMPfhXC7tpyY7vBMyCOwff5V/DRHSqrjUuh19EmjsM1IfS8we6B2J0Wn0iqCsHncpr/kNdqZza5Oc0P/MF8eomMLjTM389VPlx7Q0Z7pdXQI5f7Ab+H2D5HJUNdsHyW7tXeYnRL/nZH47LVr3CGmfRax9/CHwTltKn6GPZ9QTOOcfGFd/yBv/jEF6BJO6mqSB6vzRH1X6dgY4+tyH6MT8Tmzrs58j/I8mHoN4mnmjSLFbz7p9wf3vrKbP22Lhi2XqrC3SH/w/+PjT79VkJ/ADhAoogKuK0pSvXlrWTC8pNFevgGs9YP/t21sL21d/9KmkL1MRoz0O6DWYBvDdUnK5CYhBfzott0aUbFPz6AfDqpsWpfr5WQPH4sBq9No8ReqpwrqpvR5Vot8IaLXqj1+9SosvkJiJU2AaYW1js3+8os9U6oae7rrBoYoG8Kap56NkeQDjLHm3/4ZbcK9ZHEH/rDKibkfiOBrx5oaXZFIoAX7NIE0m9cI7+H1t2LAHgbht0+IPGr86eL5Ejz6cfvi78Vj/570vKX2DGz2WeYpxeMVX5+43g7fhDfPf/V6eT5psdEPgbAXgJykPimga9vAbUqBnoQ+og7Ufnm2iTojMPeocry6w2Ns6pKj3o4EmUBmpvt6u2UmmNvZ+Yf+Ll/VEflziPaYOeBESHknmLqYXwZ0vBzR4aeK/IXgWL423+ADlCwxU/5J4dS39HdtrLak5xnl4dL7/8KO7O61X1enjE5vM0TH4LjEEaMQmOKw46Ol7Ne69jyq+7qcSzXVOM6h78SxjTyh6LHOBOaGF+9l8L3AKb3J7UnxZ/avfd8aUmr7fNhOk3BKg2CzAIsOZhv+HNg4a5KsW3x5k128fQPRut0lryjnBqiisQNzrL32ghy/TwKC8V92ocZx7APzCv+hp/c/hIBodtA1GrXCVnwz9aTH28KeUViiJ5llm4opKnIwQjtKqh7g/9rrt/TxKBQE287w4cm5jV0X/J7H1xNwTsDrjM/QX//+sj//5/mf//PyBei6Z6uhdQOl+YJjC9fZF5Ii2fUY9a7Rv12buXSLB3fv/hhI5z6Nnb9BaiV8awEbGVOO5RVi9hBhGxxpTIWAqfRLSLTjJ/PORqswAvFBJdZ2qOp2oH426Qjx7g4ZEgJoaGhXHD1mfGAnWft2yx/yo7iZflSTav/g7bojJOGgU9b3CQv7y9lz8bPUwXG3wBLfdHpivR7ayNViGIZDZYmHQ3sejFdl4WRRL+uDWD3GEgJIQ9/lKcily5AMawSBm85GTqk/uM0FIPfDXwxr6JJnF+I0xoEtS30/FBIXrUK7ATjsMmZuCxysx/tOjOQY02JFf1vA/9sduVPjWHen9//6so/dePBoa5aZyNkRQOYsNGWwL/0RtqD3SWfULhGnuJARAWh0UMjV43IQ++yZXepa9nfkf41+Tkcxq4gA/XaGhglZ81DTjC2y7vGjw4TCU4n4nCSQa5K987mIAAAAA=" data-site-import-static-fallback="canvas" alt="" />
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
      <a className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground text-primary font-semibold" aria-current="page" href="#"><svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><path d="M16 3.128a4 4 0 0 1 0 7.744" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><circle cx="9" cy="7" r="4" /></svg>Family</a>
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
