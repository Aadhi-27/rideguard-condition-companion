// Match a spoken or typed question (Tamil, English or Tanglish) to a scooter part.
import { GROUP_PARTS, worstIn, type Condition, type PartId } from "./parts";

export type Intent =
  | { kind: "part"; part: PartId }
  | { kind: "engine" }
  | { kind: "scan" }
  | { kind: "unknown" };

const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

const FRONT = ["front", "munnadi", "munnaadi", "mun ", "முன்"];
const REAR = ["rear", "back", "pinnadi", "pinnaadi", "pin ", "பின்"];
const LEFT = ["left", "idathu", "idadhu", "இடது", "இடம்"];
const RIGHT = ["right", "valathu", "valadhu", "வலது", "வலம்"];

export function matchQuestion(raw: string, condition: Condition): Intent {
  const t = ` ${raw.toLowerCase().replace(/[?.!,]/g, " ").replace(/\s+/g, " ")} `;

  if (has(t, ["scan", "ஸ்கேன்", "full check", "check everything", "all parts", "everything", "ellam", "ellaam", "எல்லா", "முழு"])) {
    return { kind: "scan" };
  }

  // Engine sub-parts first, so "spark plug" does not become "engine".
  if (has(t, ["spark", "plug", "ஸ்பார்க்", "பிளக்", "ப்ளக்"])) return { kind: "part", part: "sparkPlug" };
  if (has(t, ["air filter", "filter", "ஃபில்டர்", "பில்டர்", "பில்ட்டர்"])) return { kind: "part", part: "airFilter" };
  if (has(t, ["carb", "injector", "கார்ப", "இன்ஜெக்டர்"])) return { kind: "part", part: "carburettor" };
  if (has(t, [" oil", "ஆயில்", "எண்ணெய்", "ennai", "ennei"])) return { kind: "part", part: "oil" };
  if (has(t, ["belt", "cvt", "பெல்ட்"])) return { kind: "part", part: "belt" };
  if (has(t, ["engine", "motor", "injin", "injin", "இன்ஜின்", "இன்ஜின்", "எஞ்சின்", "எஞ்சின்", "இஞ்சின்", "இஞ்சின்", "என்ஜின்", "மோட்டார்"])) {
    return { kind: "engine" };
  }

  if (has(t, ["indicator", "blinker", "turn signal", "இண்டிகேட்டர்", "இன்டிகேட்டர்"])) {
    if (has(t, LEFT)) return { kind: "part", part: "indicatorL" };
    if (has(t, RIGHT)) return { kind: "part", part: "indicatorR" };
    return { kind: "part", part: worstIn(["indicatorL", "indicatorR"], condition) };
  }
  if (has(t, ["headlight", "head light", "ஹெட்லைட்", "ஹெட் லைட்"])) return { kind: "part", part: "headlight" };
  if (has(t, ["tail light", "taillight", "tail", "டெயில்", "brake light"])) return { kind: "part", part: "taillight" };

  if (has(t, ["light", "lamp", "லைட்", "விளக்கு", "vilakku"])) {
    if (has(t, FRONT)) return { kind: "part", part: "headlight" };
    if (has(t, REAR)) return { kind: "part", part: "taillight" };
    return { kind: "part", part: worstIn(GROUP_PARTS.light, condition) };
  }
  if (has(t, ["tyre", "tire", "tyer", "tayar", "taayar", "wheel", "puncture", "air pressure", "டயர்", "டயர்", "டையர்", "டையர்", "சக்கரம்", "பஞ்சர்"])) {
    if (has(t, FRONT)) return { kind: "part", part: "tyreFront" };
    if (has(t, REAR)) return { kind: "part", part: "tyreRear" };
    return { kind: "part", part: worstIn(GROUP_PARTS.tyre, condition) };
  }
  if (has(t, ["brake", "break", "பிரேக்", "பிரேக", "ப்ரேக்", "ப்ரேக"])) {
    if (has(t, FRONT)) return { kind: "part", part: "brakeFront" };
    if (has(t, REAR)) return { kind: "part", part: "brakeRear" };
    return { kind: "part", part: worstIn(GROUP_PARTS.brake, condition) };
  }
  if (has(t, ["battery", "battry", "charge", "பேட்டரி", "பேட்ரி", "சார்ஜ்"])) return { kind: "part", part: "battery" };
  if (has(t, ["horn", "ஹார்ன்", "ஹாரன்"])) return { kind: "part", part: "horn" };
  if (has(t, ["mirror", "kannadi", "kannaadi", "கண்ணாடி", "மிரர்"])) return { kind: "part", part: "mirrors" };

  return { kind: "unknown" };
}
