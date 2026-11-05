// Browser speech helpers. Call only from effects or event handlers.
import type { Lang } from "./parts";

const LOCALE: Record<Lang, string> = { en: "en-IN", ta: "ta-IN" };

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function recognitionCtor(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionCtor() !== null;

/** Listen once. Resolves with what was heard, or "" when nothing was heard. Uses the microphone only. */
export function listenOnce(lang: Lang, onStart?: () => void): { done: Promise<string>; stop: () => void } {
  const Ctor = recognitionCtor();
  if (!Ctor) return { done: Promise.reject(new Error("unsupported")), stop: () => {} };
  const rec = new Ctor();
  rec.lang = LOCALE[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let heard = "";
  const done = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      heard = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") resolve("");
      else reject(new Error(e.error));
    };
    rec.onend = () => resolve(heard);
  });
  rec.start();
  onStart?.();
  return { done, stop: () => rec.abort() };
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const want = LOCALE[lang].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === want) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ??
    (lang === "en" ? voices.find((v) => v.lang.toLowerCase().startsWith("en")) : undefined)
  );
}

let speakToken = 0;

/** Speak text aloud. Resolves when finished (or after a safety timeout). */
export function speak(text: string, lang: Lang): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  const token = ++speakToken;
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang];
    const voice = pickVoice(lang);
    if (voice) u.voice = voice;
    u.rate = lang === "ta" ? 0.95 : 1;
    const finish = () => {
      window.clearTimeout(timer);
      resolve();
    };
    // Some browsers never fire onend; allow ~90ms per character.
    const timer = window.setTimeout(finish, Math.min(20000, 1500 + text.length * 90));
    u.onend = finish;
    u.onerror = finish;
    if (token === speakToken) synth.speak(u);
  });
}

export function stopSpeaking() {
  speakToken++;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
