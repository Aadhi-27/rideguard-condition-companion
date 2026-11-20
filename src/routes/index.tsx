import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import capturedCSS from "../styles/site.css?raw";
import assistantCSS from "../styles/pages/condition-assistant.css?raw";
import { explainCondition } from "@/lib/assistant.functions";
import { matchQuestion } from "@/lib/scooter/intent";
import { canListen, listenOnce, speak, stopSpeaking } from "@/lib/scooter/voice";
import { shareWithFamily } from "@/lib/scooter/familyAlerts";
import {
  ENGINE_PARTS,
  PARTS,
  PART_IDS,
  STATUS_WORD,
  URGENCY_TEXT,
  demoCondition,
  nextStatus,
  okCondition,
  problems,
  report,
  type Condition,
  type Lang,
  type PartId,
  type PartReport,
} from "@/lib/scooter/parts";
import { UNKNOWN, engineAnswer, partAnswer, scanStepAnswer, summaryAnswer, type Answer } from "@/lib/scooter/narration";

// The 3D view is browser-only: three.js is pulled in after hydration, never during SSR.
const ScooterScene = lazy(() => import("@/components/scooter/ScooterScene"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ask Kavi about your scooter | RideGuard" },
      {
        name: "description",
        content: "Tap a glowing part or speak in Tamil or English and Kavi explains what is wrong and what to do.",
      },
      { property: "og:title", content: "Ask Kavi about your scooter | RideGuard" },
      {
        property: "og:description",
        content: "A 3D scooter made of light. Tap, speak, and Kavi tells you what to fix.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { "lang": "en" }, body: {  } } },
  component: Index,
});

type Phase = "idle" | "listening" | "thinking" | "speaking";

const SERVICE_URL = "https://www.google.com/maps/search/?api=1&query=two+wheeler+service+center+near+me";

function Index() {
  const [dark, setDark] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [condition, setCondition] = useState<Condition>(() => demoCondition());
  const [demoFaults, setDemoFaults] = useState(true);
  const [focus, setFocus] = useState<PartId | null>(null);
  const [engineView, setEngineView] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [scanning, setScanning] = useState(false);
  const [shared, setShared] = useState(false);
  const [typed, setTyped] = useState("");
  const [mounted, setMounted] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const runId = useRef(0);
  const micStop = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMounted(true);
    setDark(window.localStorage.getItem("theme") === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  // Stop talking when leaving the page.
  useEffect(() => () => { runId.current++; stopSpeaking(); }, []);

  const probs = useMemo(() => problems(condition, lang), [condition, lang]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
  }

  async function say(a: Answer) {
    setAnswer(a);
    setPhase("speaking");
    await speak(a.speech, lang);
    setPhase("idle");
  }

  /** Ask the AI for a plainer explanation; fall back to the built-in lines. */
  async function explain(mode: "part" | "engine" | "summary", items: PartReport[], question?: string): Promise<Answer | null> {
    if (items.length === 0) return null;
    try {
      const res = await explainCondition({
        data: {
          lang,
          mode,
          question,
          items: items.map((i) => ({
            name: i.name,
            status: i.status,
            issue: i.issue,
            cause: i.cause,
            action: i.action,
            urgency: i.urgency,
          })),
        },
      });
      return res.ok ? { line: res.line, speech: res.speech } : null;
    } catch {
      return null;
    }
  }

  async function askPart(id: PartId, question?: string) {
    runId.current++;
    setScanning(false);
    setEngineView(false);
    setFocus(id);
    setPhase("thinking");
    const r = report(id, condition, lang);
    const ai = await explain("part", [r], question);
    await say(ai ?? partAnswer(r, lang));
  }

  async function askEngine() {
    runId.current++;
    setScanning(false);
    setFocus(null);
    setEngineView(true);
    setPhase("thinking");
    const list = problems(condition, lang, ENGINE_PARTS);
    const ai = await explain("engine", list);
    await say(ai ?? engineAnswer(list, lang));
  }

  async function askSummary() {
    runId.current++;
    setScanning(false);
    setEngineView(false);
    setFocus(null);
    setPhase("thinking");
    const ai = await explain("summary", probs);
    await say(ai ?? summaryAnswer(probs, lang));
  }

  async function runScan() {
    const id = ++runId.current;
    stopSpeaking();
    setEngineView(false);
    setScanning(true);
    for (const pid of PART_IDS) {
      if (runId.current !== id) return;
      setFocus(pid);
      const a = scanStepAnswer(report(pid, condition, lang), lang);
      setAnswer(a);
      setPhase("speaking");
      await speak(a.speech, lang);
    }
    if (runId.current !== id) return;
    setFocus(null);
    const ai = await explain("summary", probs);
    await say(ai ?? summaryAnswer(probs, lang));
    setScanning(false);
  }

  function stopScan() {
    runId.current++;
    setScanning(false);
    setPhase("idle");
    stopSpeaking();
  }

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const intent = matchQuestion(clean, condition);
    if (intent.kind === "part") return askPart(intent.part, clean);
    if (intent.kind === "engine") return askEngine();
    if (intent.kind === "scan") return runScan();
    runId.current++;
    setScanning(false);
    await say(UNKNOWN[lang]);
  }

  function listen() {
    if (!canListen()) return;
    runId.current++;
    stopSpeaking();
    setScanning(false);
    setPhase("listening");
    const { done, stop } = listenOnce(lang, () => setPhase("listening"));
    micStop.current = stop;
    done
      .then((text) => {
        micStop.current = null;
        if (!text) {
          setPhase("idle");
          return say(UNKNOWN[lang]);
        }
        return ask(text);
      })
      .catch(() => {
        micStop.current = null;
        setPhase("idle");
        return say(UNKNOWN[lang]);
      });
  }

  function share() {
    if (probs.length === 0) return;
    shareWithFamily(probs.map((p) => ({ part: p.name, issue: p.issue, action: p.action, urgency: p.urgency })));
    setShared(true);
    void say(
      lang === "ta"
        ? { line: "குடும்பததுக்கு அன்பபபபட்டது", speech: "பிரச்சனைககளை உஙகள குடுமபததோட பகிததுககொண்டேன." }
        : { line: "Sent to family", speech: "I told your family about these problems." },
    );
  }

  function cyclePart(id: PartId) {
    const next = nextStatus(condition[id]);
    setCondition((c) => ({ ...c, [id]: next }));
    setDemoFaults(true);
  }

  function shuffleFaults() {
    const c = okCondition();
    const picked = new Set<PartId>();
    const want = 2 + Math.floor(Math.random() * 3);
    while (picked.size < want) picked.add(PART_IDS[Math.floor(Math.random() * PART_IDS.length)]);
    for (const id of picked) c[id] = Math.random() < 0.35 ? "fault" : "warn";
    setCondition(c);
    setDemoFaults(true);
    setFocus(null);
    setEngineView(false);
    void say(summaryAnswer(problems(c, lang), lang));
  }

  function toggleDemoFaults() {
    const next = !demoFaults;
    setDemoFaults(next);
    setCondition(next ? demoCondition() : okCondition());
    setFocus(null);
    setEngineView(false);
  }

  const micLabel = phase === "listening" ? (lang === "ta" ? "கேக்கிறேன்..." : "Listening...") : lang === "ta" ? "பேசுஙக" : "Talk";

  return (
    <>
      <style>{capturedCSS}</style>
      <style>{assistantCSS}</style>
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background pb-24">
        <header className={"sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-5 py-4 backdrop-blur"}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">RideGuard</p>
            <h1 className="text-xl font-bold">{lang === "ta" ? "கவி உதவி" : "Ask Kavi"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className={"flex rounded-full border p-0.5 text-xs font-semibold"} role="group" aria-label="Language">
              <button
                type="button"
                aria-pressed={lang === "ta"}
                onClick={() => setLang("ta")}
                className={"rounded-full px-2.5 py-1 " + (lang === "ta" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
              >
                தமிழ்
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
                className={"rounded-full px-2.5 py-1 " + (lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
              >
                EN
              </button>
            </div>
            <button className={"rounded-full border p-2 text-muted-foreground hover:text-foreground"} aria-label="Toggle theme" onClick={toggleTheme}>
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
            <a className={"flex items-center gap-1 rounded-full bg-destructive px-3 py-2 text-xs font-bold text-destructive-foreground"} href="/sos"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 18v-6a5 5 0 1 1 10 0v6" /><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z" /><path d="M21 12h1" /><path d="M18.5 4.5 18 5" /><path d="M2 12h1" /><path d="M12 2v1" /><path d="m4.929 4.929.707.707" /><path d="M12 12v6" /></svg> SOS</a>
          </div>
        </header>

        <main className="flex-1 px-4 py-4">
          {/* 3D stage */}
          <div className={"rg-stage relative h-[42vh] min-h-64 overflow-hidden rounded-3xl"}>
            {mounted && (
              <Suspense fallback={<p className="rg-chip absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-3 py-1 text-xs">...</p>}>
                <ScooterScene
                  condition={condition}
                  focus={focus}
                  engineView={engineView}
                  themeKey={dark ? "dark" : "light"}
                  onReady={() => setSceneReady(true)}
                  onSelect={(id) => { void askPart(id); }}
                  onReset={() => { setFocus(null); setEngineView(false); }}
                />
              </Suspense>
            )}
            {!sceneReady && (
              <p className="rg-chip absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-3 py-1 text-xs">
                {lang === "ta" ? "தொடஙகுதது..." : "Starting..."}
              </p>
            )}
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
              <span className="rg-chip rounded-full px-3 py-1 text-xs font-semibold">
                {probs.length === 0
                  ? lang === "ta"
                    ? "எல்லாம் சரி"
                    : "All OK"
                  : `${probs.length} ${lang === "ta" ? "பிரச்சனை" : "to fix"}`}
              </span>
              <span className="rg-chip rounded-full px-3 py-1 text-xs">
                {engineView
                  ? lang === "ta"
                    ? "இன்ககணை அளககறதது"
                    : "Engine open"
                  : focus
                    ? report(focus, condition, lang).name
                    : lang === "ta"
                      ? "திரிபபகக சலலடுஙக"
                      : "Drag to turn"}
              </span>
            </div>
            {probs.some((p) => p.urgency === "stop") && (
              <p className="rg-chip rg-dot-fault absolute inset-x-3 bottom-14 rounded-xl px-3 py-2 text-center text-sm font-bold">
                {lang === "ta" ? "இந்ந சமயம் ஓடட வேண்டடாம" : "Do not ride now"}
              </p>
            )}
          </div>

          {/* Answer */}
          <div
            className={"rg-glow mt-3 rounded-2xl p-4 " + (phase === "thinking" ? "" : answer ? glowClass(answer, probs) : "")}
            aria-live="polite"
          >
            <p className="text-lg font-bold leading-snug">
              {answer ? answer.line : lang === "ta" ? "கேளுஙக அல்லது தொடடுபக தெரிவிசசுஙக" : "Speak or tap a part"}
            </p>
            <div className="mt-3 flex items-center gap-2">
              {phase === "speaking" && answer ? (
                <button
                  type="button"
                  onClick={stopScan}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold"
                >
                  <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 9H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1" /></svg>
                  {lang === "ta" ? "நிபபு" : "Stop"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!answer}
                  onClick={() => answer && speak(answer.speech, lang)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold disabled:opacity-40"
                >
                  <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>
                  {lang === "ta" ? "மீதததும் கேள" : "Say again"}
                </button>
              )}
              <button
                type="button"
                onClick={share}
                disabled={probs.length === 0 || shared}
                aria-pressed={shared}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold disabled:opacity-40"
              >
                <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.128a4 4 0 0 1 0 7.744" /></svg>
                {shared ? (lang === "ta" ? "அனபபபபடடது" : "Sent") : lang === "ta" ? "குடும்பததோட பகி" : "Tell family"}
              </button>
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              {lang === "ta" ? "பேச தப பரேசணை யெககடும. ஒலி மடடம பயபபபடடடது." : "Uses your microphone only. No camera."}
            </p>
          </div>

          {/* Big actions */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={scanning ? stopScan : runScan}
              className="flex flex-col items-center gap-1 rounded-2xl bg-primary py-3 text-primary-foreground"
            >
              <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              <span className="text-xs font-bold">{scanning ? (lang === "ta" ? "நிறுத்து" : "Stop") : lang === "ta" ? "முழு ஸ்கேன்" : "Full scan"}</span>
            </button>
            <button type="button" onClick={askEngine} className="flex flex-col items-center gap-1 rounded-2xl border bg-card py-3">
              <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
              <span className="text-xs font-bold">{lang === "ta" ? "இன்ஜின்" : "Engine"}</span>
            </button>
            <a href={SERVICE_URL} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 rounded-2xl border bg-card py-3">
              <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>
              <span className="text-xs font-bold">{lang === "ta" ? "சரீவிசசை புக" : "Book service"}</span>
            </a>
          </div>

          {/* Mic + typed question */}
          <div className="mt-3 flex items-center gap-3">
            {mounted && canListen() && (
              <button
                type="button"
                onClick={phase === "listening" ? () => { micStop.current?.(); setPhase("idle"); } : listen}
                aria-label={micLabel}
                data-state={phase === "listening" ? "listening" : "idle"}
                className="rg-mic flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19v3" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><rect x="9" y="2" width="6" height="13" rx="3" /></svg>
                <span className="mt-0.5 text-[10px] font-bold">{micLabel}</span>
              </button>
            )}
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void ask(typed);
                setTyped("");
              }}
            >
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={lang === "ta" ? "கேள: டயர் சரிததா?" : "Ask: is the tyre OK?"}
                aria-label={lang === "ta" ? "கேள்வி" : "Your question"}
                className="min-w-0 flex-1 rounded-xl border bg-card px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
              <button type="submit" className="rounded-xl border bg-card px-3 text-sm font-semibold">
                {lang === "ta" ? "அனு" : "Ask"}
              </button>
            </form>
          </div>

          {/* Parts */}
          <h2 className="mt-4 text-sm font-bold">{lang === "ta" ? "பாகஙகளை தொடடுபக தெரிவிகசசுஙக" : "Tap a part to hear about it"}</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PARTS.map((p) => {
              const st = condition[p.id];
              const s = report(p.id, condition, lang);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void askPart(p.id)}
                  aria-pressed={focus === p.id}
                  className={"rounded-2xl border bg-card p-3 text-left " + (focus === p.id ? "ring-2 ring-primary" : "")}
                >
                  <div className="flex items-center gap-2">
                    <span className={"h-3 w-3 shrink-0 rounded-full " + dotClass(st) + (st === "fault" ? " rg-dot-fault" : "")} />
                    <span className="truncate text-sm font-semibold">{p.name[lang]}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{s.issue}</p>
                </button>
              );
            })}
          </div>

          {/* Demo controls */}
          <div className="mt-4 rounded-2xl border bg-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{lang === "ta" ? "மாதிரி பிரச்சனைக" : "Demo problems"}</p>
                <p className="text-xs text-muted-foreground">{lang === "ta" ? "உணமையான தரவு வந்டததபபபு" : "Real data comes when your device connects."}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={demoFaults}
                aria-label={lang === "ta" ? "மாதிரி பிரச்சனைக" : "Demo problems"}
                onClick={toggleDemoFaults}
                className={"h-7 w-12 shrink-0 rounded-full border p-0.5 " + (demoFaults ? "bg-primary" : "bg-muted")}
              >
                <span className={"block h-5 w-5 rounded-full bg-card transition-transform " + (demoFaults ? "translate-x-5" : "")} />
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={shuffleFaults} className="flex-1 rounded-xl border py-2 text-xs font-semibold">
                {lang === "ta" ? "புதிய மாதிரி" : "New sample"}
              </button>
              {focus && (
                <button type="button" onClick={() => cyclePart(focus)} className="flex-1 rounded-xl border py-2 text-xs font-semibold">
                  {lang === "ta" ? "நிலை மாற்" : "Change state"}
                </button>
              )}
            </div>
            {focus && (
              <p className="mt-2 text-xs text-muted-foreground">
                {report(focus, condition, lang).name} — {STATUS_WORD[condition[focus]][lang]} · {URGENCY_TEXT[report(focus, condition, lang).urgency][lang]}
              </p>
            )}
          </div>
        </main>
        <ImportedNav />
      </div>
      <ImportedAsideEditWithLovable />
    </>
  );
}

function dotClass(status: "ok" | "warn" | "fault") {
  return status === "fault" ? "bg-destructive" : status === "warn" ? "bg-warning" : "bg-success";
}

function glowClass(answer: Answer, probs: PartReport[]) {
  const urgent = probs.some((p) => p.urgency === "stop");
  const warn = probs.some((p) => p.urgency === "soon");
  if (urgent) return "rg-glow-fault";
  if (warn) return "rg-glow-warn";
  return "rg-glow-ok";
}

function ImportedNav() {
  return (
    <nav className={"fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-6 border-t bg-card"}>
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
    <aside className="[will-change:transform,opacity]" id="lovable-badge" role="complementary" dir="ltr" lang="en" aria-label="Edit with Lovable"><a aria-label="Edit with Lovable" href="https://lovable.dev/projects/lovp_0g02tbe25d90fs9tbtgam9c9xy?utm_source=lovable-badge" id="lovable-badge-cta" rel="noopener nofollow" target="_blank">{"\n\t\t"}<span id="lovable-badge-text">Edit with</span>{"\n\t\t"}<span id="lovable-badge-logo"><svg xmlns="http://www.w3.org/2000/svg" width="52" height="16" fill="none" viewBox="0 0 52 16">{"\n  "}<path fill="#FCFBF8" fillRule="evenodd" d="M20.318 5.25c.643 0 1.206.14 1.69.418a2.81 2.81 0 0 1 1.118 1.191c.266.513.4 1.115.4 1.807s-.134 1.296-.4 1.812a2.81 2.81 0 0 1-1.118 1.193c-.484.278-1.047.418-1.69.418s-1.208-.14-1.695-.418a2.85 2.85 0 0 1-1.125-1.193c-.262-.516-.393-1.12-.393-1.812s.131-1.294.393-1.807a2.848 2.848 0 0 1 1.125-1.191c.487-.279 1.052-.418 1.695-.418Zm0 1.425c-.27 0-.504.076-.7.228-.193.147-.34.37-.443.67-.102.295-.153.66-.153 1.093 0 .435.05.801.153 1.1.102.3.25.524.443.676.196.147.43.22.7.22.27 0 .502-.073.694-.22.193-.152.341-.375.443-.67.103-.299.153-.667.153-1.106 0-.65-.112-1.145-.337-1.481a1.08 1.08 0 0 0-.953-.51ZM32.7 5.25c.61 0 1.127.1 1.549.3.422.197.74.48.953.849.217.368.325.809.325 1.32v2.704c0 .29.02.562.062.812.044.245.108.4.19.466V12h-1.935a5.895 5.895 0 0 1-.105-.684 7.745 7.745 0 0 1-.02-.228 2.293 2.293 0 0 1-.151.203c-.205.242-.47.437-.793.584-.32.143-.685.215-1.094.215-.406 0-.77-.08-1.094-.24a1.845 1.845 0 0 1-.756-.682 1.984 1.984 0 0 1-.27-1.045c0-.606.178-1.069.535-1.388.356-.324.87-.534 1.542-.633l1.125-.16c.225-.032.403-.074.534-.123a.622.622 0 0 0 .288-.196.549.549 0 0 0 .093-.327.65.65 0 0 0-.11-.367.702.702 0 0 0-.32-.27c-.14-.07-.31-.105-.51-.105-.32 0-.576.083-.768.251-.193.164-.298.39-.314.676h-1.923c.016-.434.147-.82.393-1.155.25-.34.596-.604 1.039-.792.442-.189.954-.283 1.535-.283Zm.99 3.498a.98.98 0 0 1-.215.14 2.49 2.49 0 0 1-.584.178l-.473.092c-.315.061-.553.156-.713.283-.155.127-.233.305-.233.534 0 .23.084.412.252.547.168.135.383.203.645.203s.494-.058.694-.173c.201-.118.355-.282.461-.49.11-.21.166-.448.166-.714v-.6Zm4.526-2.375c.065-.125.138-.243.221-.349.197-.25.437-.44.719-.571.282-.135.6-.203.952-.203.528 0 .988.138 1.377.412.389.275.688.67.896 1.186.21.512.314 1.12.314 1.824 0 .7-.107 1.309-.32 1.825-.213.512-.518.906-.915 1.18-.393.275-.854.412-1.383.412-.352 0-.667-.062-.946-.184a1.832 1.832 0 0 1-.7-.554 2.2 2.2 0 0 1-.234-.383V12h-1.843V3h1.862v3.373Zm1.284.296c-.274 0-.51.085-.707.253-.192.163-.338.397-.436.7a3.376 3.376 0 0 0-.148 1.05c0 .406.05.759.148 1.058.098.299.243.53.436.694.197.164.433.246.707.246.279 0 .512-.082.7-.246.193-.164.336-.395.43-.694.099-.3.148-.652.148-1.058 0-.405-.05-.757-.147-1.056-.095-.299-.238-.53-.43-.694a1.015 1.015 0 0 0-.7-.253Zm9.416-1.419c.602 0 1.136.131 1.604.393.466.262.829.643 1.086 1.143.263.5.394 1.097.394 1.794 0 .25-.002.449-.006.596H47.51c.018.288.071.538.164.75a1.3 1.3 0 0 0 .491.596c.214.13.465.196.757.196.319 0 .583-.082.792-.246.209-.167.34-.403.393-.706h1.862a2.48 2.48 0 0 1-.485 1.235 2.54 2.54 0 0 1-1.051.805c-.439.188-.949.283-1.53.283-.655 0-1.225-.125-1.708-.375a2.672 2.672 0 0 1-1.13-1.143c-.267-.508-.4-1.137-.4-1.887 0-.712.14-1.327.418-1.843a2.86 2.86 0 0 1 1.155-1.186c.491-.27 1.051-.405 1.678-.405Zm-.044 1.345c-.274 0-.516.068-.725.203a1.29 1.29 0 0 0-.479.59 2.045 2.045 0 0 0-.132.498h2.562a1.873 1.873 0 0 0-.138-.602 1.061 1.061 0 0 0-.418-.516 1.243 1.243 0 0 0-.67-.173Z" clipRule="evenodd" />{"\n  "}<path fill="#FCFBF8" d="m26.605 9.995 1.342-4.566h1.924L27.628 12h-2.07l-2.33-6.57h1.98l1.397 4.565Zm-13.013.143h2.256c1.632 0 1.421 1.837 1.418 1.861h-5.603V3h1.93v7.138Zm31.516 1.861h-1.862V3h1.862v8.999Z" />{"\n  "}<path fill="url(#a)" fillRule="evenodd" d="M2.7 3c1.492 0 2.7 1.192 2.7 2.663v1.012h.9c1.49 0 2.7 1.192 2.7 2.662S7.791 12 6.3 12H0V5.663C0 4.193 1.209 3 2.7 3Z" clipRule="evenodd" />{"\n  "}<defs><radialGradient id="a" cx="0" cy="0" r="1" gradientTransform="matrix(-1.54236 7.07838 -10.231 -2.15602 4.627 5.022)" gradientUnits="userSpaceOnUse"><stop offset=".106" stopColor="#FE7B02" /><stop offset=".394" stopColor="#FE3F21" /><stop offset=".608" stopColor="#F858BC" /><stop offset=".929" stopColor="#575ECF" /></radialGradient></defs>{"\n"}</svg>{"\n\n"}</span>{"\n\t"}</a><span id="lovable-badge-divider" aria-hidden="true" /><button className="min-w-[24px]" id="lovable-badge-close" aria-label="Dismiss" title="Dismiss" type="button" onClick={() => setClosed(true)}>{"\n\t\t"}<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">{"\n\t\t\t"}<path d="M10.646 4.646a.5.5 0 1 1 .707.708L8.707 8l2.646 2.646a.5.5 0 1 1-.707.707L8 8.707l-2.646 2.646a.5.5 0 1 1-.708-.707L7.293 8 4.646 5.354a.5.5 0 1 1 .708-.708L8 7.293l2.646-2.647Z" />{"\n\t"}</svg>{"\n\t"}</button></aside>
  );
}
