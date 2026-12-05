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

const CONTEXTUAL_PHRASES = [
  "this part",
  "this component",
  "this one",
  "this issue",
  "this problem",
  "is this",
  "about this",
  "check this",
  "fix this",
  "with this",
  "about it",
  "with it",
  "check it",
  "fix it",
  "replace it",
  "service it",
  "is it safe",
  "is it ok",
  "is it okay",
  "it safe",
  "why",
  "that issue",
  "that problem",
  "what should i do",
  "what do i do",
  "what should i check",
  "should i worry",
  "how to fix",
  "can i travel",
  "can i ride",
  "long ride",
  "how far",
  "km",
  "it",
  "this",
  "ithe",
  "idhu",
  "இது",
  "ஏன்",
  "क्यों",
  "ఎందుకు",
  "എന്തുകൊണ്ട്",
  "ಯಾಕೆ",
];

export function isContextualReference(raw: string): boolean {
  const t = ` ${raw.toLowerCase().replace(/[?.!,]/g, " ").replace(/\s+/g, " ")} `;
  return has(t, CONTEXTUAL_PHRASES.map((p) => (p.length <= 4 && /^[a-z]+$/.test(p) ? ` ${p} ` : p)));
}

export function matchQuestion(raw: string, condition: Condition): Intent {
  const t = ` ${raw.toLowerCase().replace(/[?.!,]/g, " ").replace(/\s+/g, " ")} `;

  if (has(t, [
    "scan", "ஸ்கேன்", "full check", "check everything", "check all", "all parts", "all components", "everything",
    "ellam", "ellaam", "எல்லா", "முழு", "पूरा", "सब", "స్కాన్", "అన్నీ", "സ്കാൻ", "എല്ലാം", "ಸ್ಕ್ಯಾನ್", "ಎಲ್ಲಾ",
  ])) {
    return { kind: "scan" };
  }

  // Engine sub-parts first, so "spark plug" or "engine oil" does not become generic "engine".
  if (has(t, ["spark", "plug", "ஸ்பார்க்", "பிளக்", "ப்ளக்", "स्पार्क", "స్పార్క్", "സ്പാർക്ക്", "ಸ್ಪಾರ್ಕ್"])) return { kind: "part", part: "sparkPlug" };
  if (has(t, ["air filter", "filter", "ஃபில்டர்", "பில்டர்", "பில்ட்டர்", "फ़िल्टर", "फिल्टर", "ఫిల్టర్", "ഫിൽട്ടർ", "ಫಿಲ್ಟರ್"])) return { kind: "part", part: "airFilter" };
  if (has(t, ["carb", "injector", "fuel supply", "fuel line", "fuel pipe", "fuel mix", "fuel leak", "கார்ப", "இன்ஜெக்டர்", "कार्बोरेटर", "కార్బ్యురేటర్", "കാർബറേറ്റർ", "ಕಾರ್ಬ್ಯುರೇಟರ್"])) return { kind: "part", part: "carburettor" };
  if (has(t, ["engine oil", "motor oil", " oil", "ஆயில்", "எண்ணெய்", "ennai", "ennei", "ऑयल", "तेल", "ఆయిల్", "ഓയിൽ", "ಆಯಿಲ್"])) return { kind: "part", part: "oil" };
  if (has(t, ["belt", "cvt", "பெல்ட்", "बेल्ट", "బెల్ట్", "ബെൽറ്റ്", "ಬೆಲ್ಟ್"])) return { kind: "part", part: "belt" };
  if (has(t, ["engine", "motor", "injin", "இன்ஜின்", "எஞ்சின்", "இஞ்சின்", "என்ஜின்", "மோட்டார்", "इंजन", "ఇంజిన్", "എൻജിൻ", "ಎಂಜಿನ್"])) {
    return { kind: "engine" };
  }

  if (has(t, ["indicator", "blinker", "turn signal", "இண்டிகேட்டர்", "இன்டிகேட்டர்", "इंडिकेटर", "ఇండికేటర్", "ഇൻഡിക്കേറ്റർ", "ಇಂಡಿಕೇಟರ್"])) {
    if (has(t, LEFT) || has(t, ["बायां", "बाएं", "ఎడమ", "ഇടത്", "ಎಡ"])) return { kind: "part", part: "indicatorL" };
    if (has(t, RIGHT) || has(t, ["दायां", "दाएं", "కుడి", "വലത്", "ಬಲ"])) return { kind: "part", part: "indicatorR" };
    return { kind: "part", part: worstIn(["indicatorL", "indicatorR"], condition) };
  }
  if (has(t, ["headlight", "head light", "ஹெட்லைட்", "ஹெட் லைட்", "हेडलाइट", "హెడ్‌లైట్", "ഹെഡ്‌ലൈറ്റ്", "ಹೆಡ್‌ಲೈಟ್"])) return { kind: "part", part: "headlight" };
  if (has(t, ["tail light", "taillight", "tail", "டெயில்", "brake light", "टेल लाइट", "టెయిల్ లైట్", "ടെയിൽ ലൈറ്റ്", "ಟೇಲ್ ಲೈಟ್"])) return { kind: "part", part: "taillight" };

  if (has(t, ["light", "lamp", "லைட்", "விளக்கு", "vilakku", "लाइट", "बत्ती", "లైట్", "ലൈറ്റ്", "ಲೈಟ್"])) {
    if (has(t, FRONT) || has(t, ["आगे", "ముందు", "മുൻ", "ಮುಂಭಾಗ"])) return { kind: "part", part: "headlight" };
    if (has(t, REAR) || has(t, ["पीछे", "వెనుక", "പിൻ", "ಹಿಂಭಾಗ"])) return { kind: "part", part: "taillight" };
    return { kind: "part", part: worstIn(GROUP_PARTS.light, condition) };
  }
  if (has(t, ["tyre", "tire", "tyer", "tayar", "taayar", "wheel", "puncture", "air pressure", "டயர்", "டையர்", "சக்கரம்", "பஞ்சர்", "टायर", "టైర్", "ടയർ", "ಟೈರ್"])) {
    if (has(t, FRONT) || has(t, ["आगे", "ముందు", "മുൻ", "ಮುಂಭಾಗ"])) return { kind: "part", part: "tyreFront" };
    if (has(t, REAR) || has(t, ["पीछे", "వెనుక", "പിൻ", "ಹಿಂಭಾಗ"])) return { kind: "part", part: "tyreRear" };
    return { kind: "part", part: worstIn(GROUP_PARTS.tyre, condition) };
  }
  if (has(t, ["brake", "break", "பிரேக்", "பிரேக", "ப்ரேக்", "ப்ரேக", "ब्रेक", "బ్రేక్", "ബ്രേക്ക്", "ಬ್ರೇಕ್"])) {
    if (has(t, FRONT) || has(t, ["आगे", "ముందు", "മുൻ", "ಮುಂಭಾಗ"])) return { kind: "part", part: "brakeFront" };
    if (has(t, REAR) || has(t, ["पीछे", "వెనుక", "പിൻ", "ಹಿಂಭಾಗ"])) return { kind: "part", part: "brakeRear" };
    return { kind: "part", part: worstIn(GROUP_PARTS.brake, condition) };
  }
  if (has(t, ["battery", "battry", "charge", "பேட்டரி", "பேட்ரி", "சார்ஜ்", "बैटरी", "బ్యాటరీ", "ബാറ്ററി", "ಬ್ಯಾಟರಿ"])) return { kind: "part", part: "battery" };
  if (has(t, ["horn", "ஹார்ன்", "ஹாரன்", "हॉर्न", "హారన్", "ഹോൺ", "ಹಾರ್ನ್"])) return { kind: "part", part: "horn" };
  if (has(t, ["mirror", "kannadi", "kannaadi", "கண்ணாடி", "மிரர்", "शीशा", "शीशे", "मिरर", "అద్ద", "കണ്ണാടി", "ಕನ್ನಡಿ"])) return { kind: "part", part: "mirrors" };

  if (
    !isContextualReference(raw) &&
    has(t, [
      "which components", "which parts", "what components", "what parts", "have problems", "has problems",
      "any problem", "any issue", "any fault", "faulty parts", "needs service", "need service",
      "what is wrong with my scooter", "scooter health", "overall health", "பிரச்சனை", "pirachinai",
    ])
  ) {
    return { kind: "scan" };
  }

  return { kind: "unknown" };
}
