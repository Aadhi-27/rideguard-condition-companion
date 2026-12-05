// Voice control (Web Speech API), spoken part descriptions, session recording (MediaRecorder) and the
// command parser that turns a sentence into app actions. Kept free of app state so it is easy to test.

/** Spoken nicknames -> catalog names. */
export const ALIASES = {
  heart: 'Human Heart', brain: 'Human Brain', kidney: 'Kidney', kidneys: 'Kidney', lung: 'Lungs', lungs: 'Lungs',
  eye: 'Human Eye', eyes: 'Human Eye', ear: 'Human Ear', ears: 'Human Ear', tooth: 'Tooth (Molar)', teeth: 'Tooth (Molar)', molar: 'Tooth (Molar)',
  skull: 'Skull', skeleton: 'Skeleton', bones: 'Skeleton', body: 'Human Body', human: 'Human Body', dna: 'DNA Double Helix', helix: 'DNA Double Helix',
  cell: 'Animal Cell', car: 'Sports Car', motorcycle: 'Motorcycle', motorbike: 'Motorcycle', bike: 'Motorcycle', plane: 'Airliner',
  airplane: 'Airliner', aeroplane: 'Airliner', airliner: 'Airliner', jet: 'Turbofan Jet Engine', turbofan: 'Turbofan Jet Engine', rocket: 'Saturn V Rocket',
  saturn: 'Saturn V Rocket', watch: 'Mechanical Watch', battery: 'EV Battery Pack', v8: 'Supercharged HEMI V8', hemi: 'Supercharged HEMI V8',
  engine: 'Inline-4 Engine', radial: 'Radial Aircraft Engine', eiffel: 'Eiffel Tower', pyramid: 'Great Pyramid', colosseum: 'Colosseum',
  pisa: 'Leaning Tower of Pisa', taj: 'Taj Mahal', ben: 'Big Ben', liberty: 'Statue of Liberty', burj: 'Burj Khalifa', christ: 'Christ the Redeemer',
  redeemer: 'Christ the Redeemer', opera: 'Sydney Opera House', turtle: 'Turtle Tower',
};
const STOP = new Set(['the', 'and', 'of', 'lobe', 'lobes', 'part', 'parts', 'show', 'me', 'with', 'what', 'this', 'that']);
const words = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

/**
 * Parse a spoken sentence. catalog: [{name}], labels: labels of the current model ([{label}]).
 * Returns a list of actions: {type: 'model', name} | {type: 'part', index} | {type: 'explode'|'assemble'|'next'|'prev'|
 * 'snap'|'dissolve'|'quiz'|'stopQuiz'|'cut'|'zoomIn'|'zoomOut'|'rotate'|'describe'|'record'}.
 */
export function parseCommand(text, catalog, labels = []) {
  const t = ` ${words(text).join(' ')} `, has = (...ws) => ws.some((w) => t.includes(` ${w} `));
  const acts = [];
  if (has('stop quiz', 'end quiz', 'quit quiz')) return [{ type: 'stopQuiz' }];
  if (has('quiz', 'test me')) return [{ type: 'quiz' }];
  if (has('what is this', 'what is that', 'tell me', 'explain', 'describe', 'what does it do')) acts.push({ type: 'describe' });
  // a part of the current model ("show me the hippocampus")
  let bestPart = -1, bestLen = 0;                          // score = total length of the label's words that were said
  labels.forEach((L, i) => {
    let score = 0;
    for (const w of new Set(words(L.label))) if (w.length >= 4 && !STOP.has(w) && t.includes(` ${w} `)) score += w.length;
    if (score > bestLen) { bestLen = score; bestPart = i; }
  });
  // a model: full name first, then a nickname
  let model = catalog.find((d) => t.includes(` ${words(d.name).join(' ')} `))?.name;
  if (!model) for (const [k, v] of Object.entries(ALIASES)) if (t.includes(` ${k} `)) { model = v; break; }
  if (bestPart >= 0 && (!model || bestLen >= 5)) acts.push({ type: 'part', index: bestPart });
  else if (model) acts.push({ type: 'model', name: model });
  if (has('explode', 'open', 'apart', 'inside', 'expand', 'break')) acts.push({ type: 'explode' });
  else if (has('assemble', 'close', 'together', 'contract', 'collapse', 'build')) acts.push({ type: 'assemble' });
  if (has('next')) acts.push({ type: 'next' });
  if (has('previous', 'go back', 'last one')) acts.push({ type: 'prev' });
  if (has('snap', 'summon', 'start')) acts.push({ type: 'snap' });
  if (has('dissolve', 'clear', 'vanish')) acts.push({ type: 'dissolve' });
  if (has('cut', 'slice', 'section')) acts.push({ type: 'cut' });
  if (has('zoom in', 'bigger', 'closer')) acts.push({ type: 'zoomIn' });
  if (has('zoom out', 'smaller', 'further')) acts.push({ type: 'zoomOut' });
  if (has('rotate', 'spin')) acts.push({ type: 'rotate' });
  if (has('record', 'recording')) acts.push({ type: 'record' });
  return acts;
}

/** Continuous speech recognition (Chrome / Edge: webkitSpeechRecognition). */
export class Voice {
  constructor(onText, { lang = 'en-US', continuous = true } = {}) {
    this.SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    this.supported = !!this.SR;
    this.onText = onText; this.on = false; this.rec = null; this.last = '';
    this.lang = lang; this.continuous = continuous; this.onEnd = null;
  }
  start() {
    if (!this.SR) return false;
    const rec = new this.SR();
    rec.continuous = this.continuous; rec.interimResults = false; rec.lang = this.lang;
    rec.onresult = (e) => { const r = e.results[e.results.length - 1]; if (r.isFinal !== false) { this.last = r[0].transcript; this.onText(this.last); } };
    rec.onend = () => { if (this.on && this.continuous) { try { rec.start(); } catch { /* already running */ } } else { this.on = false; this.onEnd?.(); } };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.on = false; };
    this.rec = rec; this.on = true;
    try { rec.start(); } catch { /* ignore double start */ }
    return true;
  }
  stop() { this.on = false; try { this.rec?.stop(); } catch { /* ignore */ } }
}

/** Read text aloud (Speech Synthesis). Returns false when the browser has no voice output. */
export function speak(text) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.02; u.pitch = 1.0;
  window.speechSynthesis.speak(u);
  return true;
}

function normalizeVoiceLang(tag) {
  return String(tag || '').trim().replace(/_/g, '-').toLowerCase();
}

export function scoreVoice(v, bcp) {
  const want = normalizeVoiceLang(bcp), base = want.split('-')[0], vLang = normalizeVoiceLang(v?.lang);
  if (!base || !vLang) return -1;
  if (vLang !== base && !vLang.startsWith(`${base}-`)) return -1;
  let score = vLang === want ? 100 : (vLang.endsWith('-in') ? 60 : 30);
  if (/natural|neural|online/i.test(v.name || '')) score += 25;
  if (/microsoft|google|siri|wavenet/i.test(v.name || '')) score += 15;
  if (v.localService) score += 5;
  if (v.default) score += 2;
  return score;
}

/** Wait briefly for speechSynthesis.getVoices() + voiceschanged when browsers populate voices asynchronously. */
export function loadVoices({ timeoutMs = 800 } = {}) {
  if (!('speechSynthesis' in window) || typeof window.speechSynthesis.getVoices !== 'function') {
    return Promise.resolve([]);
  }
  const synth = window.speechSynthesis;
  const current = synth.getVoices() || [];
  if (current.length > 0) return Promise.resolve(current);
  return new Promise((resolve) => {
    let settled = false, timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof synth.removeEventListener === 'function') synth.removeEventListener('voiceschanged', onChanged);
      resolve(synth.getVoices() || []);
    };
    const onChanged = () => { if ((synth.getVoices() || []).length > 0) finish(); };
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', onChanged);
    timer = setTimeout(finish, timeoutMs);
    if ((synth.getVoices() || []).length > 0) finish();
  });
}

/** Best installed voice for a BCP-47 tag such as 'ta-IN' (never returns an unrelated language), or null. */
export function pickVoice(bcp, voices) {
  if (!('speechSynthesis' in window) && !voices) return null;
  const vs = voices || window.speechSynthesis.getVoices() || [];
  let best = null, bestScore = -1;
  for (const v of vs) {
    const s = scoreVoice(v, bcp);
    if (s > bestScore) { bestScore = s; best = v; }
  }
  return bestScore >= 0 ? best : null;
}

/** Read text aloud in a given language. Resolves {ok, voice, matchedVoice, reason}; never substitutes an unrelated language. */
export async function speakLang(text, bcp = 'en-IN', { timeoutMs = 800, forceRefresh = false } = {}) {
  if (!text || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return { ok: false, voice: false, matchedVoice: null, reason: 'unsupported' };
  }
  const synth = window.speechSynthesis;
  const voices = await loadVoices({ timeoutMs, forceRefresh });
  const v = pickVoice(bcp, voices);
  if (!v) return { ok: false, voice: false, matchedVoice: null, reason: 'no-matching-voice' };

  return await new Promise((resolve) => {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = v.lang || bcp;
    u.voice = v;
    u.rate = normalizeVoiceLang(bcp).startsWith('ta') ? 0.95 : 0.98;
    let done = false;
    const fin = (ok, reason) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve({ ok, voice: true, matchedVoice: v.name, reason });
      }
    };
    u.onend = () => fin(true, 'spoken');
    u.onerror = () => fin(false, 'playback-error');
    const timer = setTimeout(() => fin(true, 'spoken'), Math.max(5000, text.length * 130));
    synth.speak(u);
  });
}
export const cancelSpeech = () => { try { window.speechSynthesis?.cancel(); } catch { /* no speech */ } };

/** Records the particle canvas + overlay (labels, hand skeleton) into a WebM video. */
export class Recorder {
  constructor(gl, overlay) { this.gl = gl; this.overlay = overlay; this.on = false; this.t0 = 0; }
  static supported() { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; }
  start() {
    const W = Math.min(this.gl.width, 1920), H = Math.round((W * this.gl.height) / this.gl.width);
    this.comp = document.createElement('canvas'); this.comp.width = W; this.comp.height = H;
    this.ctx = this.comp.getContext('2d');
    const stream = this.comp.captureStream(30);
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    this.type = type || 'video/webm';
    this.chunks = [];
    this.mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined);
    this.mr.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.mr.start(250);
    this.on = true; this.t0 = performance.now();
  }
  /** Call right after drawing a frame (the WebGL buffer is still valid in the same task). */
  frame() {
    if (!this.on) return;
    const { ctx, comp } = this;
    ctx.drawImage(this.gl, 0, 0, comp.width, comp.height);
    ctx.drawImage(this.overlay, 0, 0, comp.width, comp.height);
  }
  seconds() { return this.on ? (performance.now() - this.t0) / 1000 : 0; }
  stop() {
    return new Promise((resolve) => {
      if (!this.on) { resolve(null); return; }
      this.mr.onstop = () => resolve(new Blob(this.chunks, { type: this.type }));
      this.frame(); this.mr.stop(); this.on = false;
    });
  }
}
