// Browser speech helpers and multilingual voice matching. Call only from effects or event handlers.
import type { Lang } from "./parts";

export type VoiceLangCode = "en" | "ta" | "hi" | "te" | "ml" | "kn";
export type VoiceApiLangName =
  | "English"
  | "Tamil"
  | "Hindi"
  | "Telugu"
  | "Malayalam"
  | "Kannada";

export interface VoiceLanguageMeta {
  code: VoiceLangCode;
  name: VoiceApiLangName;
  native: string;
  bcp: string;
}

export const VOICE_LANGUAGES: readonly VoiceLanguageMeta[] = [
  { code: "en", name: "English", native: "English", bcp: "en-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", bcp: "ta-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", bcp: "hi-IN" },
  { code: "te", name: "Telugu", native: "తెలుగు", bcp: "te-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", bcp: "ml-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", bcp: "kn-IN" },
] as const;

const LOCALE_BY_CODE: Record<VoiceLangCode, string> = {
  en: "en-IN",
  ta: "ta-IN",
  hi: "hi-IN",
  te: "te-IN",
  ml: "ml-IN",
  kn: "kn-IN",
};

export function isVoiceLangCode(value: string | null | undefined): value is VoiceLangCode {
  return (
    value === "en" ||
    value === "ta" ||
    value === "hi" ||
    value === "te" ||
    value === "ml" ||
    value === "kn"
  );
}

export function getVoiceLanguageMeta(
  langOrBcp: VoiceLangCode | string,
): VoiceLanguageMeta {
  const clean = langOrBcp.trim().toLowerCase();
  const matched =
    VOICE_LANGUAGES.find(
      (l) =>
        l.code === clean ||
        l.bcp.toLowerCase() === clean ||
        l.name.toLowerCase() === clean,
    ) ??
    VOICE_LANGUAGES.find((l) => l.code === clean.split(/[-_]/)[0]);
  return matched ?? VOICE_LANGUAGES[0];
}

export function toPartsLang(lang: VoiceLangCode): Lang {
  return lang === "ta" ? "ta" : "en";
}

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
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionCtor() !== null;

/** Listen once. Resolves with what was heard, or "" when nothing was heard. Uses the microphone only. */
export function listenOnce(
  lang: VoiceLangCode,
  onStart?: () => void,
): { done: Promise<string>; stop: () => void } {
  const Ctor = recognitionCtor();
  if (!Ctor) return { done: Promise.reject(new Error("unsupported")), stop: () => {} };
  const rec = new Ctor();
  rec.lang = LOCALE_BY_CODE[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let heard = "";
  const done = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      heard = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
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

export function normalizeLangTag(tag: string): string {
  return tag.trim().replace(/_/g, "-").toLowerCase();
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

/**
 * Scores a SpeechSynthesisVoice for strict language compatibility with target BCP-47 tag.
 * Returns -1 when base language does not match (never silently falls back to an unrelated language).
 */
export function scoreVoiceForBcp(voice: SpeechVoiceLike, targetBcp: string): number {
  const want = normalizeLangTag(targetBcp);
  const wantBase = want.split("-")[0];
  const vLang = normalizeLangTag(voice.lang || "");
  if (!wantBase || !vLang) return -1;
  if (vLang !== wantBase && !vLang.startsWith(`${wantBase}-`)) {
    return -1;
  }

  let score = 0;
  if (vLang === want) score += 100;
  else if (vLang.endsWith("-in")) score += 60;
  else score += 30;

  if (/natural|neural|online/i.test(voice.name)) score += 25;
  if (/microsoft|google|siri|wavenet/i.test(voice.name)) score += 15;
  if (voice.localService) score += 5;
  if (voice.default) score += 2;
  return score;
}

export function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.speechSynthesis?.getVoices === "function"
  );
}

export function getInstalledVoices(): SpeechSynthesisVoice[] {
  if (!hasSpeechSynthesis()) return [];
  try {
    return window.speechSynthesis.getVoices() ?? [];
  } catch {
    return [];
  }
}

/**
 * Selects the best matching installed voice for a language code or BCP-47 tag (e.g. 'ta-IN').
 * Never returns a voice from an unrelated language.
 */
export function pickBestVoice<T extends SpeechVoiceLike>(
  langOrBcp: VoiceLangCode | string,
  voices?: readonly T[],
): T | null {
  const meta = getVoiceLanguageMeta(langOrBcp);
  const want = isVoiceLangCode(langOrBcp.trim().toLowerCase())
    ? meta.bcp
    : langOrBcp.includes("-")
      ? langOrBcp
      : meta.bcp;
  const list = voices ?? (getInstalledVoices() as unknown as readonly T[]);
  let best: T | null = null;
  let bestScore = -1;
  for (const voice of list) {
    const s = scoreVoiceForBcp(voice, want);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return bestScore >= 0 ? best : null;
}

/**
 * Waits for browser speech synthesis voices using speechSynthesis.getVoices() and voiceschanged.
 * Resolves immediately if voices are already loaded (unless forceRefresh is true).
 */
export function loadSpeechVoices(options?: {
  timeoutMs?: number;
  forceRefresh?: boolean;
}): Promise<SpeechSynthesisVoice[]> {
  if (!hasSpeechSynthesis()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const current = getInstalledVoices();
  if (current.length > 0) {
    return Promise.resolve(current);
  }

  const timeoutMs = options?.timeoutMs ?? 800;
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;

    const cleanup = () => {
      window.clearTimeout(timer);
      if (typeof synth.removeEventListener === "function") {
        synth.removeEventListener("voiceschanged", onChanged);
      } else if ("onvoiceschanged" in synth && synth.onvoiceschanged === onChanged) {
        synth.onvoiceschanged = null;
      }
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(getInstalledVoices());
    };

    const onChanged = () => {
      if (getInstalledVoices().length > 0) {
        finish();
      }
    };

    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", onChanged);
    } else if ("onvoiceschanged" in synth) {
      synth.onvoiceschanged = onChanged;
    }

    timer = window.setTimeout(finish, timeoutMs);

    // Re-check once after listener attachment in case voices populated concurrently
    if (getInstalledVoices().length > 0) {
      finish();
    }
  });
}

export function subscribeVoicesChanged(
  onUpdate: (voices: SpeechSynthesisVoice[]) => void,
): () => void {
  if (!hasSpeechSynthesis()) return () => {};
  const synth = window.speechSynthesis;
  const handler = () => {
    onUpdate(getInstalledVoices());
  };
  onUpdate(getInstalledVoices());

  if (typeof synth.addEventListener === "function") {
    synth.addEventListener("voiceschanged", handler);
    return () => synth.removeEventListener("voiceschanged", handler);
  }
  return () => {};
}

export interface BrowserSpeakResult {
  ok: boolean;
  voiceAvailable: boolean;
  matchedVoice: SpeechSynthesisVoice | null;
  bcp: string;
  reason: "spoken" | "unsupported" | "no-matching-voice" | "playback-error" | "cancelled";
}

let speakToken = 0;

/**
 * Speaks text using a strictly matched installed browser voice for the selected language.
 * Never falls back silently to an unrelated language voice when no matching voice is installed.
 */
export async function speakWithBrowserVoice(
  text: string,
  langOrBcp: VoiceLangCode | string,
  options?: { timeoutMs?: number; forceRefresh?: boolean },
): Promise<BrowserSpeakResult> {
  const meta = getVoiceLanguageMeta(langOrBcp);
  const bcp = langOrBcp.includes("-") ? langOrBcp : meta.bcp;

  if (
    typeof window === "undefined" ||
    !text ||
    !hasSpeechSynthesis() ||
    typeof SpeechSynthesisUtterance === "undefined"
  ) {
    return {
      ok: false,
      voiceAvailable: false,
      matchedVoice: null,
      bcp,
      reason: "unsupported",
    };
  }

  const token = ++speakToken;
  const voices = await loadSpeechVoices(options);
  if (token !== speakToken) {
    return {
      ok: false,
      voiceAvailable: false,
      matchedVoice: null,
      bcp,
      reason: "cancelled",
    };
  }

  const matchedVoice = pickBestVoice(bcp, voices);
  if (!matchedVoice) {
    return {
      ok: false,
      voiceAvailable: false,
      matchedVoice: null,
      bcp,
      reason: "no-matching-voice",
    };
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = matchedVoice.lang || bcp;
    u.voice = matchedVoice;
    u.rate = bcp.toLowerCase().startsWith("ta") ? 0.95 : 1;

    let done = false;
    const finish = (ok: boolean, reason: BrowserSpeakResult["reason"]) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve({
        ok,
        voiceAvailable: true,
        matchedVoice,
        bcp,
        reason,
      });
    };

    const timer = window.setTimeout(
      () => finish(true, "spoken"),
      Math.min(20_000, 1500 + text.length * 90),
    );
    u.onend = () => finish(true, "spoken");
    u.onerror = () => finish(false, "playback-error");

    if (token !== speakToken) {
      finish(false, "cancelled");
      return;
    }
    synth.speak(u);
  });
}

/** Backwards-compatible wrapper around speakWithBrowserVoice. */
export async function speak(text: string, lang: VoiceLangCode): Promise<void> {
  await speakWithBrowserVoice(text, lang);
}

export function stopSpeaking() {
  speakToken++;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
