// RideGuard assistant ("Kavi"): the owner asks by voice or text, in any of six languages. The scooter
// explodes by itself, the asked-about part lights up, a line points from the part to an explanation
// card, and the same explanation is shown as text and spoken. Built-in answers work offline; when the
// local server has a GEMINI_API_KEY the AI writes the answer (any language) from the same sensor data.
import { Voice, speakLang, cancelSpeech } from '../features.js';
import {
  LANGS, WORDS, PARTS, PART_BY_ID, PART_BY_LABEL, STATUS_COL, condition, nextStatus, report, problems, match, applyHealth,
} from './health.js';

const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class RideAssistant {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.lang = LANGS.some((l) => l.code === localStorage.getItem('rgLang')) ? localStorage.getItem('rgLang') : 'en';
    this.current = null;            // part id whose card is open
    this.aiText = null;             // AI-written text for the open card (or null = built-in text)
    this.ai = false;                // true when the local server has an AI key
    this.tts = false;               // true when the server can also speak (Gemini speech)
    this.audio = null;              // audio element for server speech
    this.audioCache = new Map();    // text + language -> audio URL (no second request on replay)
    this.scanToken = 0;
    this.noVoice = false;
    this.side = 'right';            // which side of the screen the card is on (the side nearest the part)
    try { window.speechSynthesis?.getVoices(); } catch { /* voices load lazily in Chrome */ }
    this.build();
    fetch('/api/public/health').then((r) => r.json()).then((j) => { this.ai = !!j.ai; this.tts = !!j.tts; this.$('rgAi').textContent = this.ai ? 'AI on' : 'built-in answers'; }).catch(() => { this.ai = false; });
  }

  get bcp() { return LANGS.find((l) => l.code === this.lang).bcp; }
  get langName() { return LANGS.find((l) => l.code === this.lang).name; }
  get ready() { const a = this.app; return !!a.model && a.model.def?.category === 'RideGuard' && a.uploaded === a.ctl.state.index && !a.ctl.state.targetDirty; }
  labelIndex(id) { return this.app.model.labels.findIndex((L) => L.label === PART_BY_ID[id].label); }

  // ------------------------------------------------------------ UI wiring
  build() {
    const $ = this.$;
    const sel = $('rgLang');
    sel.innerHTML = LANGS.map((l) => `<option value="${l.code}">${l.native}</option>`).join('');
    sel.value = this.lang;
    sel.onchange = () => { this.lang = sel.value; localStorage.setItem('rgLang', this.lang); this.resetVoice(); this.aiText = null; if (this.current) this.showPart(this.current, { speak: true, explode: false }); };
    $('rgAsk').onclick = () => { this.ask($('rgInput').value); $('rgInput').value = ''; };
    $('rgInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('rgAsk').click(); } });
    $('rgMic').onclick = () => this.toggleMic();
    $('rgScan').onclick = () => this.scan();
    $('rgSpeak').onclick = () => { if (this.current) this.speakNow(this.textFor(this.current)); };
    $('rgClose').onclick = () => this.close();
    // hooks for the main RideGuard app: when this page is embedded, tell the parent page what the owner chose
    const notify = (type) => { const id = this.current; if (!id) return; const r = report(id, 'en'); window.parent?.postMessage({ type, part: id, name: r.name, status: r.status, issue: r.issue, action: r.action, urgency: r.urgency }, '*'); };
    $('rgFamily').onclick = () => { notify('rideguard:family'); this.app.toast('👪 Shared with family (demo)'); };
    $('rgBook').onclick = () => { notify('rideguard:book'); this.app.toast('🔧 Service request sent (demo)'); };
    // demo panel: change the simulated faults (hidden behind the gear)
    $('rgGear').onclick = () => { $('rgDemo').hidden = !$('rgDemo').hidden; this.renderDemo(); };
    this.resetVoice();
  }
  resetVoice() {
    this.voice?.stop();
    this.voice = new Voice((text) => { this.$('rgInput').value = text; this.ask(text); this.$('rgMic').classList.remove('on'); }, { lang: this.bcp, continuous: false });
    this.voice.onEnd = () => this.$('rgMic').classList.remove('on');
  }
  toggleMic() {
    if (!this.voice.supported) { this.app.toast('Voice input needs Chrome or Edge. You can type your question instead.'); return; }
    if (this.voice.on) { this.voice.stop(); this.$('rgMic').classList.remove('on'); return; }
    cancelSpeech(); this.stopAudio();
    this.voice.start();
    this.$('rgMic').classList.add('on');
    this.app.toast(`🎤 ${this.langName}…`);
  }
  renderDemo() {
    const box = this.$('rgDemo');
    if (box.hidden) return;
    box.innerHTML = '<div class="rg-demo-t">Simulated sensors (click to change)</div>' + PARTS.map((p) =>
      `<button data-id="${p.id}" class="rg-s ${condition[p.id]}"><i></i>${p.label}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => { b.onclick = () => { condition[b.dataset.id] = nextStatus(condition[b.dataset.id]); this.refreshHealth(); this.renderDemo(); }; });
  }
  /** Condition changed: recolour the particles without rebuilding the model. */
  refreshHealth() {
    const a = this.app;
    if (this.ready) { applyHealth(a.model); a.renderer.setTint(a.model.tint); }
    if (this.current) this.renderCard(this.current);
  }

  // ------------------------------------------------------------ asking
  whenReady(fn) {
    if (this.ready && this.app.ctl.state.state === 'formed') { fn(); return; }
    if (this.ready || this.app.ctl.state.state === 'idle') this.app.selectModel(0, true);
    let tries = 0;
    const iv = setInterval(() => {
      if (this.ready && this.app.ctl.state.state === 'formed') { clearInterval(iv); fn(); }
      else if (++tries > 60) clearInterval(iv);
    }, 150);
  }

  ask(text) {
    text = String(text || '').trim();
    if (!text) return;
    cancelSpeech(); this.stopAudio(); this.scanToken++;
    this.app.toast(`💬 ${text}`);
    const m = match(text);
    if (m?.kind === 'scan') { this.scan(); return; }
    if (m) {
      const useAi = this.ai;
      this.whenReady(() => {
        this.showPart(m.id, { speak: !useAi, explode: true });      // instant built-in answer (spoken now only when no AI)
        if (useAi) this.askAI(text, m.id);
      });
    } else if (this.ai) this.whenReady(() => this.askAI(text, null));
    else this.app.toast('I can answer about the lights, tyres, brakes, battery, engine, belt, spark plug, air filter, oil, horn and mirrors.');
  }

  async askAI(text, hintId) {
    const reports = PARTS.map((p) => { const r = report(p.id, 'en'); return { id: p.id, name: r.name, status: r.status, issue: r.issue, cause: r.cause, action: r.action, urgency: r.urgency }; });
    try {
      const res = await fetch('/api/public/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, lang: this.langName, hint: hintId, reports }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      const id = PART_BY_ID[j.part] ? j.part : hintId;
      if (id) {
        this.aiText = j.answer || null;
        this.showPart(id, { speak: true, explode: j.scope !== 'none', keepAi: true });
      } else if (j.answer) { this.app.toast(j.answer); this.speakNow(j.answer); }
    } catch (e) {
      console.warn('AI request failed, using built-in text', e);
      if (hintId) this.speakNow(this.textFor(hintId));
    }
  }

  // ------------------------------------------------------------ showing a part
  /** Select the part on the model, explode the scooter, open the card, optionally read it aloud. */
  showPart(id, { speak = true, explode = true, keepAi = false } = {}) {
    const a = this.app;
    if (!this.ready) { this.whenReady(() => this.showPart(id, { speak, explode, keepAi })); return; }
    const li = this.labelIndex(id);
    if (li < 0) return;
    if (!keepAi) this.aiText = null;
    a.sel = li; a.pulled = false;
    if (explode) a.manualExplode = 1;
    this.current = id;
    this.renderCard(id);
    if (speak) this.speakNow(this.textFor(id));
  }
  textFor(id) { return this.aiText || report(id, this.lang).text; }
  close() { this.current = null; this.aiText = null; this.app.deselect(); cancelSpeech(); this.stopAudio(); this.scanToken++; }

  renderCard(id) {
    const $ = this.$, r = report(id, this.lang), col = STATUS_COL[r.status], L = this.lang;
    $('rgName').textContent = r.name;
    const badge = $('rgBadge'); badge.textContent = r.statusWord; badge.style.background = css(col, 0.22); badge.style.color = css(col); badge.style.borderColor = css(col, 0.6);
    const urg = $('rgUrg'); urg.textContent = r.urgencyWord; urg.dataset.u = r.urgency;
    $('rgSwatch').style.background = css(col);
    const rows = [];
    if (this.aiText) rows.push(['', this.aiText]);
    else {
      if (r.issue) rows.push([WORDS.what[L], r.issue]);
      if (r.cause) rows.push([WORDS.why[L], r.cause]);
      if (r.action) rows.push([WORDS.todo[L], r.action]);
    }
    $('rgBody').innerHTML = rows.map(([k, v]) => `<div class="rg-row">${k ? `<b>${k}</b>` : ''}<span></span></div>`).join('');
    [...$('rgBody').querySelectorAll('.rg-row span')].forEach((el, i) => { el.textContent = rows[i][1]; });
    const note = [];
    if (!r.translated && !this.aiText) note.push(this.ai ? '…' : 'Full details in this language need the AI key (see README).');
    if (this.noVoice) note.push('Voice not available on this device for this language. The text is shown above.' + (/Edg\//.test(navigator.userAgent) ? '' : ' Tip: Microsoft Edge usually has natural Tamil, Hindi, Telugu, Malayalam and Kannada voices.'));
    $('rgNote').textContent = note.join(' ');
    $('rgNote').hidden = !note.length;
    $('rgActions').hidden = r.status === 'ok';
    $('rgCard').hidden = false;
  }

  /** Read text aloud. English uses the browser voice. Other languages use the server voice when it is available
   *  (works on every device), otherwise the browser voice for that language if the device has one. */
  async speakNow(text) {
    if (!text) return;
    this.stopAudio();
    let done = false, voiceOk = true;
    if (this.lang !== 'en' && this.tts && !new URLSearchParams(location.search).has('browservoice')) {
      try { await this.speakServer(text); done = true; } catch (e) { console.warn('Server voice failed, trying the browser voice', e); }
    }
    if (!done) { const r = await speakLang(text, this.bcp); voiceOk = r.voice || this.lang === 'en'; }
    const miss = !voiceOk;
    if (miss !== this.noVoice) { this.noVoice = miss; if (this.current) this.renderCard(this.current); }
  }
  async speakServer(text) {
    const key = `${this.lang}|${text}`, btn = this.$('rgSpeak');
    let url = this.audioCache.get(key);
    if (!url) {
      btn.textContent = '⏳';
      try {
        const res = await fetch('/api/public/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang: this.langName }) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        url = URL.createObjectURL(await res.blob());
        this.audioCache.set(key, url);
      } finally { btn.textContent = '🔊'; }
    }
    await new Promise((resolve, reject) => {
      const a = this.audio = new Audio(url);
      a.onended = resolve; a.onpause = resolve; a.onerror = () => reject(new Error('audio error'));
      a.play().catch(reject);
    });
  }
  stopAudio() { if (this.audio) { const a = this.audio; this.audio = null; a.onended = a.onpause = a.onerror = null; try { a.pause(); } catch { /* already stopped */ } } }

  // ------------------------------------------------------------ full scan
  scan() {
    this.whenReady(async () => {
      const token = ++this.scanToken;
      cancelSpeech(); this.stopAudio();
      const ids = problems();
      if (!ids.length) { this.app.toast(WORDS.allOk[this.lang]); this.speakNow(WORDS.allOk[this.lang]); return; }
      this.app.manualExplode = 1;
      this.app.toast(`🔍 ${ids.length}`);
      await sleep(900);
      for (const id of ids) {
        if (token !== this.scanToken) return;
        this.aiText = null;
        this.showPart(id, { speak: false, explode: true });
        await Promise.race([this.speakNow(this.textFor(id)), sleep(14000)]);
        await sleep(700);
      }
    });
  }

  // ------------------------------------------------------------ called by the app
  /** The owner clicked a part on the model. Return true to stop WonderSnap's own English read-out. */
  handlesPick(li) {
    const a = this.app, L = a.model?.labels[li];
    if (!this.ready || !L || !PART_BY_LABEL[L.label]) return false;
    this.scanToken++; cancelSpeech(); this.stopAudio();
    this.showPart(PART_BY_LABEL[L.label].id, { speak: true, explode: false });
    return true;
  }
  /** Per HUD tick: keep the card in step with the selection. */
  sync() {
    const a = this.app, card = this.$('rgCard');
    const L = a.sel >= 0 && a.model?.labels[a.sel];
    const id = L && PART_BY_LABEL[L.label]?.id;
    if (!this.current || !id || id !== this.current || a.model?.def?.category !== 'RideGuard') {
      if (this.current && a.sel < 0) this.current = null;
      card.hidden = true;
    }
  }
  /** A glowing line from the selected part to its explanation card (overlay canvas, device pixels). */
  drawPointer(g, dpr) {
    const a = this.app, card = this.$('rgCard');
    if (!this.current || card.hidden || a.sel < 0) return;
    const it = a.anchors.find((q) => q.li === a.sel);
    if (!it) return;
    // the card sits on the side of the screen nearest the part, so the line never crosses the whole model
    const cx = a.anchors.reduce((s, q) => s + q.px, 0) / a.anchors.length;
    if (it.px < cx - 40 * dpr) this.side = 'left'; else if (it.px > cx + 40 * dpr) this.side = 'right';
    card.classList.toggle('left', this.side === 'left');
    const r = card.getBoundingClientRect(), col = STATUS_COL[report(this.current, 'en').status];
    const dir = this.side === 'left' ? 1 : -1;
    const x1 = (this.side === 'left' ? r.right : r.left) * dpr, y1 = (r.top + 26) * dpr;
    g.save();
    g.strokeStyle = css(col, 0.9); g.lineWidth = 2 * dpr; g.shadowColor = css(col); g.shadowBlur = 10 * dpr;
    g.beginPath(); g.moveTo(it.px, it.py); g.lineTo(x1 + dir * 18 * dpr, y1); g.lineTo(x1, y1); g.stroke();
    g.shadowBlur = 0; g.fillStyle = css(col, 0.95);
    g.beginPath(); g.arc(x1, y1, 4 * dpr, 0, Math.PI * 2); g.fill();
    const pulse = (performance.now() % 1400) / 1400;                       // pulsing ring on the part
    g.strokeStyle = css(col, 1 - pulse); g.lineWidth = 2 * dpr;
    g.beginPath(); g.arc(it.px, it.py, (10 + 22 * pulse) * dpr, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
}
