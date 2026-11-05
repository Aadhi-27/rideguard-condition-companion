// Short, plain-language lines used on screen and as a spoken fallback when the AI is unavailable.
import { STATUS_WORD, URGENCY_TEXT, type Lang, type PartReport } from "./parts";

export interface Answer {
  /** One short line for the screen. */
  line: string;
  /** What is spoken aloud. */
  speech: string;
}

export function partAnswer(r: PartReport, lang: Lang): Answer {
  if (lang === "ta") {
    if (r.status === "ok") return { line: `${r.name} — ${STATUS_WORD.ok.ta}`, speech: `${r.name} நல்லா இருக்கு. கவலை வேண்டாம்.` };
    const tail = r.urgency === "stop" ? "சரி பண்ணாம ஓட்ட வேண்டாம்." : "சீக்கிரம் சர்வீஸ் பண்ணுங்க.";
    const head = r.status === "fault" ? `${r.name} வேலை செய்யல.` : `${r.name}-ல சின்ன பிரச்சனை இருக்கு.`;
    return { line: `${r.name} — ${URGENCY_TEXT[r.urgency].ta}`, speech: `${head} ${tail}` };
  }
  if (r.status === "ok") return { line: r.issue, speech: `${r.issue} ${URGENCY_TEXT.ride.en}.` };
  return { line: r.issue, speech: `${r.issue} ${r.cause} ${r.action}` };
}

export function scanStepAnswer(r: PartReport, lang: Lang): Answer {
  const word = STATUS_WORD[r.status][lang];
  return { line: `${r.name} — ${word}`, speech: `${r.name}, ${word}.` };
}

export function summaryAnswer(problems: PartReport[], lang: Lang): Answer {
  if (problems.length === 0) {
    return lang === "ta"
      ? { line: "எல்லாம் சரி", speech: "எல்லா பாகமும் நல்லா இருக்கு. ஓட்டலாம்." }
      : { line: "All parts OK", speech: "Every part is fine. Safe to ride." };
  }
  if (lang === "ta") {
    const list = problems.map((p) => `${p.name}, ${URGENCY_TEXT[p.urgency].ta}`).join(". ");
    return { line: `${problems.length} பிரச்சனை`, speech: `${problems.length} பிரச்சனை இருக்கு. ${list}.` };
  }
  const list = problems.map((p) => `${p.issue} ${URGENCY_TEXT[p.urgency].en}.`).join(" ");
  return { line: `${problems.length} problems found`, speech: `I found ${problems.length} problems. ${list}` };
}

export function engineAnswer(problems: PartReport[], lang: Lang): Answer {
  if (problems.length === 0) {
    return lang === "ta"
      ? { line: "இன்ஜின் சரி", speech: "இன்ஜின் நல்லா இருக்கு." }
      : { line: "Engine is OK", speech: "The engine and all its parts are fine." };
  }
  const s = summaryAnswer(problems, lang);
  return { line: lang === "ta" ? `இன்ஜின்: ${problems.length} பிரச்சனை` : `Engine: ${problems.length} to fix`, speech: s.speech };
}

export const UNKNOWN: Record<Lang, Answer> = {
  en: { line: "Ask about light, tyre, brake, engine or battery", speech: "Sorry, I did not get that. Ask about the light, tyre, brake, engine or battery." },
  ta: { line: "லைட், டயர், பிரேக், இன்ஜின், பேட்டரி பற்றி கேளுங்க", speech: "மன்னிக்கவும், புரியல. லைட், டயர், பிரேக், இன்ஜின், அல்லது பேட்டரி பற்றி கேளுங்க." },
};
