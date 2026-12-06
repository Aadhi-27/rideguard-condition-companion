// RideGuard assistant ("Kavi"): the owner asks by voice or text, selects any of the 17 parts, or runs a
// Full scan across the 125 cc scooter in any of six languages. Live Gemini inference (/api/public/ask) is
// the primary diagnostic mode; built-in telemetry answers act as an automatic fallback when offline,
// when a live API call fails, or when no API key is configured on the server.
import { Voice, loadVoices, pickVoice, speakLang, cancelSpeech } from '../features.js';
import {
  LANGS, WORDS, PARTS, PART_BY_ID, PART_BY_LABEL, PLACEHOLDERS, STATUS_COL,
  condition, nextStatus, report, problems, match, applyHealth,
  isContextualReference, sanitizeForSpeech, buildConversationalFallback,
  buildPartContext, buildAllReports, buildScooterSummary, buildFullScanContext,
} from './health.js';

const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function xhrFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error('Network transport unavailable'));
      return;
    }
    const xhr = new XMLHttpRequest();
    const signal = options?.signal;
    if (signal?.aborted) {
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      reject(abortErr);
      return;
    }
    const method = (options?.method || 'GET').toUpperCase();
    xhr.open(method, url, true);
    if (String(url).includes('/api/public/tts')) {
      xhr.responseType = 'arraybuffer';
    }
    const headers = options?.headers;
    if (headers && typeof headers === 'object') {
      const entries = typeof headers.entries === 'function' ? [...headers.entries()] : Object.entries(headers);
      for (const [k, v] of entries) {
        if (v !== undefined && v !== null) xhr.setRequestHeader(k, String(v));
      }
    }
    const onAbort = () => {
      try { xhr.abort(); } catch { /* ignore */ }
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
    xhr.onload = () => {
      signal?.removeEventListener?.('abort', onAbort);
      const rawBody = xhr.responseType === 'arraybuffer' ? xhr.response : (xhr.responseText || '');
      const status = xhr.status || 200;
      resolve({
        ok: status >= 200 && status < 300,
        status,
        statusText: xhr.statusText || '',
        headers: {
          get(name) {
            return xhr.getResponseHeader(name);
          },
        },
        async text() {
          if (typeof rawBody === 'string') return rawBody;
          return new TextDecoder().decode(rawBody);
        },
        async json() {
          const str = typeof rawBody === 'string' ? rawBody : new TextDecoder().decode(rawBody);
          return JSON.parse(str);
        },
        async blob() {
          const type = xhr.getResponseHeader('Content-Type') || 'application/octet-stream';
          return new Blob([rawBody], { type });
        },
      });
    };
    xhr.onerror = () => {
      signal?.removeEventListener?.('abort', onAbort);
      reject(new TypeError('Failed to fetch'));
    };
    xhr.onabort = () => {
      signal?.removeEventListener?.('abort', onAbort);
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };
    xhr.send(options?.body ?? null);
  });
}

export function safeFetch(url, options) {
  if (typeof window !== 'undefined' && window.self !== window.top) {
    const currentFetch = globalThis.fetch;
    const isBlockedIframeShim =
      typeof currentFetch === 'function' && String(currentFetch).includes('bootstrapChannel');
    if (isBlockedIframeShim) {
      const nativeFetch = window.__rgNativeFetch;
      if (typeof nativeFetch === 'function' && !String(nativeFetch).includes('bootstrapChannel')) {
        return nativeFetch(url, options);
      }
      return xhrFetch(url, options);
    }
  }
  return fetch(url, options);
}

export function normalizeAiPayload(payload) {
  const clean = (s) => String(s || '').replace(/\*\*+/g, '').trim();
  const whatIsWrong = clean(payload?.whatIsWrong);
  const why = clean(payload?.why);
  const whatToDo = clean(payload?.whatToDo);
  const rideSafety = clean(payload?.rideSafety);
  const answer = clean(payload?.answer);
  if (whatIsWrong || why || whatToDo || rideSafety) {
    const spoken = answer || [whatIsWrong, why, whatToDo, rideSafety].filter(Boolean).join(' ');
    return {
      whatIsWrong: whatIsWrong || spoken,
      why: why || '',
      whatToDo: whatToDo || '',
      rideSafety: rideSafety || '',
      answer: spoken,
    };
  }
  if (payload?.scope === 'none') {
    return {
      whatIsWrong: '',
      why: '',
      whatToDo: '',
      rideSafety: '',
      answer,
    };
  }
  const sentences = answer.split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length >= 4) {
    return {
      whatIsWrong: sentences[0],
      why: sentences[1],
      whatToDo: sentences[2],
      rideSafety: sentences.slice(3).join(' '),
      answer,
    };
  }
  if (sentences.length >= 3) {
    return {
      whatIsWrong: sentences[0],
      why: sentences[1],
      whatToDo: sentences.slice(2).join(' '),
      rideSafety: '',
      answer,
    };
  }
  return {
    whatIsWrong: answer,
    why: '',
    whatToDo: '',
    rideSafety: '',
    answer,
  };
}

export class RideAssistant {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.lang = LANGS.some((l) => l.code === localStorage.getItem('rgLang')) ? localStorage.getItem('rgLang') : 'en';
    this.current = null;            // part id whose card is open
    this.generalCard = null;        // summary card metadata when no single part is selected
    this.cardMode = 'part';         // 'part' | 'scan' | 'question'
    this.lastDiscussedPartId = null;
    this.lastQuestion = '';
    this.history = [];              // rolling conversation turns [{ role, text, partId }]
    this.pendingModelPart = null;   // { id, explode } queued until WebGL model finishes uploading
    this.pendingModelExplode = false;
    this.healthSettled = false;
    this.aiMode = 'live';           // primary mode defaults to Live LLM on app load ('live' | 'builtin')
    this.aiData = null;             // structured live AI payload { whatIsWrong, why, whatToDo, rideSafety, answer }
    this.aiLoading = false;         // true while awaiting /api/public/ask
    this.ai = true;                 // true until /api/public/health reports key missing
    this.tts = true;                // true when the server can also speak (Gemini speech)
    this.fallbackReason = null;     // non-null when live AI fell back automatically
    this.aiSeq = 0;                 // guards against stale async responses
    this.activeController = null;   // tracks active /api/public/ask abort controller
    this.lastResponseSource = null; // 'GEMINI' | 'BUILT_IN_FALLBACK'
    this.lastRequestId = null;
    this.debugStage = '';           // 'Sending question...' | 'Waiting for Gemini...' | 'Gemini response received...' | 'Displaying answer...' | 'Error: ...'
    this.debugError = null;
    this.audio = null;              // audio element for server speech
    this.audioCache = new Map();    // text + language -> audio URL (no second request on replay)
    this.scanToken = 0;
    this.noVoice = false;
    this.voiceError = null;
    this.side = 'right';            // which side of the screen the card is on (the side nearest the part)
    try {
      window.speechSynthesis?.getVoices();
      window.speechSynthesis?.addEventListener?.('voiceschanged', () => {
        if ((this.current || this.generalCard) && this.noVoice && pickVoice(this.bcp)) {
          this.noVoice = false;
          this.voiceError = null;
          this.renderCard(this.current);
        }
      });
    } catch { /* voices load lazily in Chrome */ }
    this.build();
    this.updateAiStatusUi();
    this.healthPromise = this.checkServerHealth();
  }

  get usingLiveAi() {
    return this.aiMode === 'live' && this.ai && !this.fallbackReason;
  }

  getSelectedPartId() {
    if (this.current && PART_BY_ID[this.current]) return this.current;
    const a = this.app;
    const L = a.sel >= 0 && a.model?.labels?.[a.sel];
    const id = L && PART_BY_LABEL[L.label]?.id;
    return id && PART_BY_ID[id] ? id : null;
  }

  pushHistory(role, text, partId = null) {
    const clean = String(text || '').trim().slice(0, 580);
    if (!clean) return;
    this.history = [...this.history, { role, text: clean, partId: partId || null }].slice(-8);
  }

  logResponseSource(source, details = {}) {
    this.lastResponseSource = source;
    try {
      const card = this.$('rgCard');
      if (card) card.dataset.responseSource = source;
      console.info('[Kavi]', {
        requestId: this.lastRequestId,
        source,
        ...details,
      });
    } catch { /* ignore in minimal test environments */ }
  }

  setDebugState(stage, errorMsg = null) {
    this.debugStage = stage || '';
    this.debugError = errorMsg || null;
    const dbg = this.$('rgDebug');
    if (dbg) {
      dbg.hidden = !this.debugStage && !this.debugError;
      dbg.classList.toggle('err', Boolean(this.debugError));
      const parts = [];
      if (this.lastRequestId) parts.push(`[${this.lastRequestId}]`);
      if (this.debugStage) parts.push(this.debugStage);
      if (this.lastResponseSource) parts.push(`Source: ${this.lastResponseSource}`);
      if (this.debugError && !String(this.debugStage).startsWith('Error:')) {
        parts.push(`Error: ${this.debugError}`);
      }
      dbg.textContent = parts.join(' · ');
    }
  }

  checkServerHealth() {
    this.healthSettled = false;
    const healthController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const healthTimeout = healthController ? setTimeout(() => healthController.abort(), 5000) : null;
    console.info('[Kavi][health:start]', { url: '/api/public/health', aiMode: this.aiMode });
    this.healthPromise = safeFetch('/api/public/health', { signal: healthController?.signal })
      .then((r) => {
        console.info('[Kavi][health:resolved]', { status: r.status, ok: r.ok });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j) => {
        this.ai = !!j.ai;
        this.tts = !!j.tts;
        console.info('[Kavi][health:ok]', { ai: this.ai, tts: this.tts, mode: j.mode || null });
        if (!this.ai) {
          this.fallbackReason =
            j.message || 'GEMINI_API_KEY is not configured on the server. Using built-in fallback answers.';
        } else if (this.aiMode === 'live') {
          this.fallbackReason = null;
        }
        this.updateAiStatusUi();
        if (!this.$('rgDemo')?.hidden) this.renderDemo();
        if (this.current || this.generalCard) this.renderCard(this.current);
      })
      .catch((err) => {
        console.warn('[Kavi][health:error]', { message: err instanceof Error ? err.message : String(err) });
        this.ai = false;
        this.tts = false;
        this.fallbackReason = 'Could not reach the Live AI server endpoint. Using built-in fallback answers.';
        this.updateAiStatusUi();
        if (!this.$('rgDemo')?.hidden) this.renderDemo();
      })
      .finally(() => {
        if (healthTimeout) clearTimeout(healthTimeout);
        this.healthSettled = true;
        console.info('[Kavi][health:settled]', { ai: this.ai, tts: this.tts });
      });
    return this.healthPromise;
  }

  updateAiStatusUi() {
    const pill = this.$('rgAi');
    if (!pill) return;
    if (this.aiLoading) {
      pill.textContent = 'Live AI · asking…';
      pill.dataset.mode = 'live';
      pill.title = 'Requesting live Gemini diagnosis from scooter telemetry';
      return;
    }
    if (this.usingLiveAi) {
      pill.textContent = 'Live AI';
      pill.dataset.mode = 'live';
      pill.title = 'Live Gemini LLM diagnostics active (automatic built-in fallback if offline)';
      return;
    }
    pill.textContent = 'Built-in fallback';
    pill.dataset.mode = 'fallback';
    pill.title = this.aiMode === 'builtin'
      ? 'Manually switched to built-in fallback answers (open ⚙ to switch back to Live AI)'
      : (this.fallbackReason || 'Live AI unavailable; using built-in answers as fallback');
  }

  setAiMode(mode) {
    this.aiMode = mode === 'builtin' ? 'builtin' : 'live';
    if (this.aiMode === 'live') {
      this.fallbackReason = null;
      this.checkServerHealth();
    } else {
      this.aiSeq++;
      this.activeController?.abort();
      this.activeController = null;
      this.aiLoading = false;
      this.aiData = null;
      this.fallbackReason = null;
    }
    this.updateAiStatusUi();
    this.renderDemo();
    if (this.current) {
      if (this.aiMode === 'live') this.askPart(this.current, { explode: false });
      else this.showPart(this.current, { speak: false, explode: false });
    }
  }

  updatePlaceholder() {
    const input = this.$('rgInput');
    if (input) input.placeholder = PLACEHOLDERS[this.lang] || PLACEHOLDERS.en;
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
    this.updatePlaceholder();
    sel.onchange = () => {
      this.lang = sel.value;
      localStorage.setItem('rgLang', this.lang);
      this.updatePlaceholder();
      this.noVoice = false;
      this.voiceError = null;
      this.resetVoice();
      this.aiData = null;
      if (this.current) {
        if (this.aiMode === 'live') this.askPart(this.current, { explode: false });
        else this.showPart(this.current, { speak: true, explode: false });
      }
    };
    $('rgAsk').onclick = () => {
      const input = $('rgInput');
      const q = String(input?.value || '').trim();
      if (!q) return;
      input.value = '';
      this.ask(q);
    };
    $('rgInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('rgAsk').click(); } });
    $('rgMic').onclick = () => this.toggleMic();
    $('rgScan').onclick = () => this.scan();
    $('rgSpeak').onclick = () => {
      const txt = this.textFor(this.current);
      if (txt) this.speakNow(txt, { refreshVoices: true });
    };
    const retryBtn = $('rgRetryVoice');
    if (retryBtn) {
      retryBtn.onclick = () => {
        const txt = this.textFor(this.current);
        if (txt) this.speakNow(txt, { refreshVoices: true });
      };
    }
    $('rgClose').onclick = () => this.close();
    // hooks for the main RideGuard app: when this page is embedded, tell the parent page what the owner chose
    const targetOrigin = window.location.origin;
    const notify = (type) => {
      const id = this.current || buildScooterSummary().highestPriorityPartId;
      if (!id) return;
      const r = report(id, 'en');
      window.parent?.postMessage({ type, part: id, name: r.name, status: r.status, issue: r.issue, action: r.action, urgency: r.urgency }, targetOrigin);
    };
    $('rgFamily').onclick = () => { notify('rideguard:family'); this.app.toast('👪 Shared with family'); };
    $('rgBook').onclick = () => { notify('rideguard:book'); this.app.toast('🔧 Opening service booking…'); };
    // settings + demo panel: AI mode toggle + change the simulated faults (hidden behind the gear)
    $('rgGear').onclick = () => { $('rgDemo').hidden = !$('rgDemo').hidden; this.renderDemo(); };
    this.syncConditionSnapshot();
    this.resetVoice();
  }
  syncConditionSnapshot() {
    try { window.localStorage.setItem('rideguard.condition', JSON.stringify(condition)); } catch { /* ignore storage errors */ }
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
    const statusMsg = this.aiMode === 'builtin'
      ? 'Built-in fallback mode selected manually. Switch to Live AI for Gemini diagnostics.'
      : this.fallbackReason
        ? this.fallbackReason
        : 'Live AI (Gemini) primary mode is active for questions, part picks, and Full scan.';
    const statusWarn = this.aiMode === 'builtin' || !!this.fallbackReason;
    box.innerHTML =
      '<div class="rg-demo-ai">'
        + '<div class="rg-demo-t">AI Diagnostic Mode</div>'
        + '<div class="rg-mode-row">'
          + `<button type="button" data-ai-mode="live" class="rg-mode-btn${this.aiMode === 'live' ? ' active' : ''}">Live AI</button>`
          + `<button type="button" data-ai-mode="builtin" class="rg-mode-btn${this.aiMode === 'builtin' ? ' active' : ''}">Built-in fallback</button>`
        + '</div>'
        + `<div class="rg-demo-status${statusWarn ? ' warn' : ''}"></div>`
      + '</div>'
      + '<div class="rg-demo-t">Simulated sensors (click to change)</div>'
      + PARTS.map((p) => `<button data-id="${p.id}" class="rg-s ${condition[p.id]}"><i></i>${p.label}</button>`).join('');
    box.querySelector('.rg-demo-status').textContent = statusMsg;
    box.querySelectorAll('[data-ai-mode]').forEach((btn) => {
      btn.onclick = () => this.setAiMode(btn.dataset.aiMode);
    });
    box.querySelectorAll('[data-id]').forEach((b) => {
      b.onclick = () => {
        condition[b.dataset.id] = nextStatus(condition[b.dataset.id]);
        this.refreshHealth();
        this.renderDemo();
      };
    });
  }
  /** Condition changed: recolour the particles without rebuilding the model. */
  refreshHealth() {
    const a = this.app;
    this.syncConditionSnapshot();
    if (this.ready) { applyHealth(a.model); a.renderer.setTint(a.model.tint); }
    if (this.current) {
      this.aiData = null;
      if (this.aiMode === 'live') this.askPart(this.current, { explode: false });
      else this.renderCard(this.current);
    }
  }

  // ------------------------------------------------------------ asking
  buildFullScanFallback() {
    const summary = buildScooterSummary();
    const issueIds = problems();
    const topReport = issueIds[0] ? report(issueIds[0], this.lang) : null;
    const whatIsWrong = issueIds.length === 0
      ? WORDS.allOk[this.lang]
      : `${summary.okCount} parts OK, ${summary.warningCount} warning (${summary.warningParts.join(', ') || 'none'}), ${summary.faultCount} fault (${summary.faultParts.join(', ') || 'none'}). Top issue: ${topReport.issue}`;
    const why = issueIds.length === 0
      ? WORDS.noIssue[this.lang]
      : (topReport.cause || 'Wear or electrical fault detected in scooter telemetry.');
    const whatToDo = issueIds.length === 0
      ? WORDS.nothingTodo[this.lang]
      : (topReport.action || 'Service the flagged components.');
    const rideSafety = summary.overallRideSafety;
    const answer = [whatIsWrong, why, whatToDo, rideSafety].filter(Boolean).join(' ');
    return {
      whatIsWrong,
      why,
      whatToDo,
      rideSafety,
      answer,
    };
  }

  showGeneralCard(structured, { speak = true, title = '125 cc Scooter Summary', cardMode = null } = {}) {
    if (cardMode) this.cardMode = cardMode;
    const summary = buildScooterSummary();
    const isOffTopicOrGeneral =
      this.cardMode === 'question' &&
      !structured?.rideSafety &&
      !structured?.whatIsWrong;
    const worstId = isOffTopicOrGeneral ? null : summary.highestPriorityPartId;
    const worstStatus = worstId ? condition[worstId] : 'ok';
    const worstUrgency = worstId ? report(worstId, this.lang).urgency : 'ride';
    this.current = null;
    this.pendingModelPart = null;
    this.aiData = structured;
    this.generalCard = {
      title,
      status: worstStatus,
      statusWord: WORDS[worstStatus][this.lang],
      urgency: worstUrgency,
      urgencyWord: WORDS[worstUrgency][this.lang],
      col: STATUS_COL[worstStatus],
      ...structured,
    };
    this.renderCard(null);
    if (speak && structured.answer) this.speakNow(sanitizeForSpeech(structured.answer));
  }

  async ask(text) {
    text = String(text || '').trim();
    if (!text) return;
    cancelSpeech(); this.stopAudio(); this.scanToken++;
    this.lastQuestion = text;
    this.app.toast(`💬 ${text}`);
    const m = match(text);
    if (m?.kind === 'scan') { return this.scan(text); }

    this.cardMode = 'question';
    const opSeq = ++this.aiSeq;
    const requestId = `rg-${opSeq}`;
    this.activeController?.abort();
    this.activeController = null;

    // Only bind an active or remembered part when the question names one or is a contextual follow-up
    const activeSelectedId = this.getSelectedPartId();
    const explicitId = m?.id || null;
    const contextualFollowUp = !explicitId && isContextualReference(text);
    const targetId = explicitId || (contextualFollowUp ? (activeSelectedId || this.lastDiscussedPartId) : null) || null;

    console.info('[Kavi][ask:start]', {
      requestId,
      opSeq,
      question: text,
      targetId: targetId || 'none',
      aiMode: this.aiMode,
      ai: this.ai,
      healthSettled: this.healthSettled,
    });

    try {
      if (this.aiMode === 'live' && this.ai) {
        this.aiLoading = true;
        this.lastRequestId = requestId;
        this.setDebugState('Sending question...');
        this.updateAiStatusUi();
        if (targetId) {
          this.showPart(targetId, { speak: false, explode: !activeSelectedId || !!explicitId, cardMode: 'question' });
        } else {
          this.showGeneralCard(
            { whatIsWrong: '', why: '', whatToDo: '', rideSafety: '', answer: 'Kavi is thinking...' },
            { speak: false, title: 'Kavi · Companion', cardMode: 'question' },
          );
        }
      }

      if (!this.healthSettled && this.healthPromise) {
        console.info('[Kavi][health-wait:start]', { requestId, from: 'ask' });
        await Promise.race([this.healthPromise, sleep(3000)]);
        console.info('[Kavi][health-wait:end]', {
          requestId,
          from: 'ask',
          healthSettled: this.healthSettled,
          ai: this.ai,
          stillCurrent: opSeq === this.aiSeq,
        });
        if (opSeq !== this.aiSeq) {
          console.warn('[Kavi][ask:superseded]', { requestId, opSeq, activeSeq: this.aiSeq });
          return;
        }
      }

      if (this.aiMode === 'live' && this.ai) {
        await this.askAI(text, targetId, {
          mode: 'question',
          selectedPart: targetId,
          fallbackId: targetId,
          explode: true,
          seq: opSeq,
        });
        return;
      }

      this.aiLoading = false;
      this.lastRequestId = requestId;
      this.setDebugState(
        this.fallbackReason ? `Error: ${this.fallbackReason}` : 'Displaying answer...',
        this.fallbackReason || null,
      );
      this.updateAiStatusUi();
      this.logResponseSource('BUILT_IN_FALLBACK', {
        mode: 'question',
        part: targetId || 'none',
        reason: this.fallbackReason || `aiMode=${this.aiMode}`,
      });
      this.pushHistory('user', text, targetId);
      const fbAnswer = buildConversationalFallback(targetId, text, this.lang);
      this.pushHistory('assistant', fbAnswer, targetId);
      if (targetId) {
        this.lastDiscussedPartId = targetId;
        const r = report(targetId, this.lang);
        this.aiData = {
          whatIsWrong: r.issue,
          why: r.cause,
          whatToDo: r.action,
          rideSafety: r.rideSafety,
          answer: fbAnswer,
        };
        this.showPart(targetId, { speak: true, explode: !activeSelectedId || !!explicitId, keepAi: true, cardMode: 'question' });
      } else {
        this.showGeneralCard(
          { whatIsWrong: '', why: '', whatToDo: '', rideSafety: '', answer: fbAnswer },
          { speak: true, title: 'Kavi · Companion', cardMode: 'question' },
        );
      }
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : 'Unexpected error preparing question';
      console.error('[Kavi][ask:fatal]', { requestId, opSeq, activeSeq: this.aiSeq, error: msg });
      if (opSeq === this.aiSeq) {
        this.aiLoading = false;
        this.fallbackReason = `${msg}. Showing built-in fallback.`;
        this.setDebugState(`Error: ${msg}`, msg);
        this.updateAiStatusUi();
        const fbAnswer = buildConversationalFallback(targetId, text, this.lang);
        this.showGeneralCard(
          { whatIsWrong: '', why: '', whatToDo: '', rideSafety: '', answer: fbAnswer },
          { speak: false, title: 'Kavi · Companion', cardMode: 'question' },
        );
      }
    }
  }

  async askPart(id, { explode = false } = {}) {
    const part = PART_BY_ID[id];
    if (!part) return;

    this.cardMode = 'part';
    const opSeq = ++this.aiSeq;
    const requestId = `rg-${opSeq}`;
    this.activeController?.abort();
    this.activeController = null;
    this.lastDiscussedPartId = id;
    this.generalCard = null;

    console.info('[Kavi][askPart:start]', {
      requestId,
      opSeq,
      part: id,
      aiMode: this.aiMode,
      ai: this.ai,
      healthSettled: this.healthSettled,
    });

    try {
      if (this.aiMode === 'live' && this.ai) {
        this.aiLoading = true;
        this.lastRequestId = requestId;
        this.setDebugState('Sending question...');
        this.updateAiStatusUi();
        this.showPart(id, { speak: false, explode, cardMode: 'part' });
      }

      if (!this.healthSettled && this.healthPromise) {
        console.info('[Kavi][health-wait:start]', { requestId, from: 'askPart' });
        await Promise.race([this.healthPromise, sleep(3000)]);
        console.info('[Kavi][health-wait:end]', {
          requestId,
          from: 'askPart',
          healthSettled: this.healthSettled,
          ai: this.ai,
          stillCurrent: opSeq === this.aiSeq,
        });
        if (opSeq !== this.aiSeq) {
          console.warn('[Kavi][askPart:superseded]', { requestId, opSeq, activeSeq: this.aiSeq });
          return;
        }
      }

      if (this.aiMode === 'live' && this.ai) {
        const prompt = `Inspect the ${part.label} on my 125 cc scooter. Explain what is wrong, why, what to do, and ride safety.`;
        await this.askAI(prompt, id, {
          mode: 'part',
          selectedPart: id,
          fallbackId: id,
          explode,
          seq: opSeq,
        });
        return;
      }

      this.aiLoading = false;
      this.lastRequestId = requestId;
      this.setDebugState('Displaying answer...');
      this.updateAiStatusUi();
      this.logResponseSource('BUILT_IN_FALLBACK', {
        mode: 'part',
        part: id,
        reason: this.fallbackReason || `aiMode=${this.aiMode}`,
      });
      this.showPart(id, { speak: true, explode, cardMode: 'part' });
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : 'Unexpected error inspecting part';
      console.error('[Kavi][askPart:fatal]', { requestId, opSeq, activeSeq: this.aiSeq, error: msg });
      if (opSeq === this.aiSeq) {
        this.aiLoading = false;
        this.fallbackReason = `${msg}. Showing built-in fallback.`;
        this.setDebugState(`Error: ${msg}`, msg);
        this.updateAiStatusUi();
        this.showPart(id, { speak: false, explode, cardMode: 'part' });
      }
    }
  }

  async askAI(text, hintId, { mode = 'question', selectedPart = null, fallbackId = hintId, explode = true, fullScan = null, seq: passedSeq = null } = {}) {
    const seq = passedSeq ?? ++this.aiSeq;
    const requestId = `rg-${seq}`;
    this.lastRequestId = requestId;

    console.info('[Kavi][askAI:enter]', {
      requestId,
      seq,
      activeSeq: this.aiSeq,
      mode,
      selectedPart: selectedPart || 'none',
      hintId: hintId || 'none',
      aiMode: this.aiMode,
      ai: this.ai,
    });

    const reports = buildAllReports();
    const scooterSummary = buildScooterSummary();
    const effectiveSelectedId = selectedPart && PART_BY_ID[selectedPart] ? selectedPart : null;
    const selectedComponent = effectiveSelectedId ? buildPartContext(effectiveSelectedId, 'en') : null;
    const recentHistory = mode === 'question' ? this.history.slice(-8) : [];

    this.cardMode = mode === 'scan' ? 'scan' : mode === 'part' ? 'part' : 'question';
    if (mode === 'question') {
      this.lastQuestion = text;
      this.pushHistory('user', text, effectiveSelectedId);
    }

    this.aiLoading = true;
    this.fallbackReason = null;
    this.setDebugState('Waiting for Gemini...');
    this.updateAiStatusUi();
    if (this.current || this.generalCard) this.renderCard(this.current);

    this.activeController?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeController = controller;
    let timedOut = false;
    const REQUEST_TIMEOUT_MS = 28_000;
    let hardTimeoutId = null;
    const timeoutId = controller
      ? setTimeout(() => {
          timedOut = true;
          console.warn('[Kavi][timeout:abort]', { requestId, timeoutMs: REQUEST_TIMEOUT_MS });
          controller.abort();
        }, REQUEST_TIMEOUT_MS)
      : null;

    const unwrapAskJson = (raw) => {
      const first = Array.isArray(raw) ? raw[0] : raw;
      if (!first || typeof first !== 'object') return null;
      if (typeof first.answer !== 'string' && first.data && typeof first.data === 'object' && !Array.isArray(first.data)) {
        return first.data;
      }
      return first;
    };

    try {
      const requestPayload = {
        question: text,
        lang: this.langName,
        hint: hintId,
        mode,
        selectedPart: effectiveSelectedId,
        selectedComponent,
        scooterSummary,
        ...(recentHistory.length ? { history: recentHistory } : {}),
        ...(mode === 'scan' && fullScan ? { fullScan } : {}),
        reports,
      };
      let bodyJson;
      try {
        bodyJson = JSON.stringify(requestPayload);
      } catch (serErr) {
        console.error('[Kavi][serialize-error]', {
          requestId,
          error: serErr instanceof Error ? serErr.message : String(serErr),
        });
        throw new Error('Failed to serialize diagnostic request payload');
      }

      if (controller?.signal?.aborted) {
        throw new Error('Request controller was aborted before fetch');
      }

      console.info('[Kavi][request]', { requestId, mode, question: text, part: effectiveSelectedId || 'none' });
      console.info('[Kavi][pre-fetch]', {
        requestId,
        url: '/api/public/ask',
        method: 'POST',
        seq,
        activeSeq: this.aiSeq,
        mode,
        part: effectiveSelectedId || 'none',
        bodyBytes: bodyJson.length,
        signalAborted: Boolean(controller?.signal?.aborted),
      });

      const fetchPromise = safeFetch('/api/public/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: bodyJson,
      }).then(
        (response) => {
          console.info('[Kavi][fetch-resolved]', {
            requestId,
            status: response.status,
            ok: response.ok,
          });
          return response;
        },
        (fetchErr) => {
          console.error('[Kavi][fetch-rejected]', {
            requestId,
            name: fetchErr?.name || 'Error',
            message: fetchErr?.message || String(fetchErr),
            timedOut,
            seq,
            activeSeq: this.aiSeq,
          });
          throw fetchErr;
        },
      );

      const timeoutPromise = new Promise((_, reject) => {
        hardTimeoutId = setTimeout(() => {
          timedOut = true;
          const err = new Error('Live AI request timed out');
          err.name = 'TimeoutError';
          reject(err);
        }, REQUEST_TIMEOUT_MS + 100);
      });

      const res = await Promise.race([fetchPromise, timeoutPromise]);

      console.info('[Kavi][json-parse:start]', { requestId, status: res.status });
      let rawJson = null;
      let rawBodyText = '';
      if (typeof res.text === 'function') {
        rawBodyText = await res.text().catch((textErr) => {
          console.warn('[Kavi][json-parse:error]', {
            requestId,
            error: textErr instanceof Error ? textErr.message : String(textErr),
          });
          return '';
        });
        if (rawBodyText) {
          try {
            rawJson = JSON.parse(rawBodyText);
          } catch (jsonErr) {
            console.warn('[Kavi][json-parse:error]', {
              requestId,
              error: jsonErr instanceof Error ? jsonErr.message : String(jsonErr),
            });
          }
        }
      } else if (typeof res.json === 'function') {
        rawJson = await res.json().catch((jsonErr) => {
          console.warn('[Kavi][json-parse:error]', {
            requestId,
            error: jsonErr instanceof Error ? jsonErr.message : String(jsonErr),
          });
          return null;
        });
      }
      console.info('[Kavi][json-parse:done]', { requestId, hasJson: Boolean(rawJson) });
      console.info('[Kavi][response]', {
        requestId,
        httpStatus: res.status,
        rawResponse: rawJson,
      });
      if (seq !== this.aiSeq) {
        console.warn('[Kavi][stale-ignored]', { requestId, seq, activeSeq: this.aiSeq });
        return;
      }
      const j = unwrapAskJson(rawJson);
      const structured = j ? normalizeAiPayload(j) : null;
      console.info('[Kavi][parsed]', {
        requestId,
        httpStatus: res.status,
        parsedAnswer: structured?.answer || '',
      });
      if (!res.ok || !j || !structured?.answer) {
        const fallbackErr = !res.ok
          ? `HTTP ${res.status}${rawBodyText && !rawJson ? ' (non-JSON error response)' : ''}`
          : rawBodyText && !rawJson
            ? 'AI returned a non-JSON response'
            : 'AI returned an empty answer';
        throw new Error(j?.error || rawJson?.error || fallbackErr);
      }

      this.setDebugState('Gemini response received...');
      this.aiLoading = false;
      this.fallbackReason = null;
      this.updateAiStatusUi();

      const isGeneralAnswer =
        mode === 'question' && (j.part === 'none' || !PART_BY_ID[j.part]) && j.scope === 'none';
      const resolvedId =
        mode === 'part' && effectiveSelectedId
          ? effectiveSelectedId
          : isGeneralAnswer
            ? null
            : PART_BY_ID[j.part]
              ? j.part
              : (effectiveSelectedId || fallbackId);

      this.logResponseSource('GEMINI', {
        mode,
        part: resolvedId || 'none',
        lang: this.langName,
        parsedAnswer: structured.answer,
      });
      this.setDebugState('Displaying answer...');

      if (resolvedId) {
        this.lastDiscussedPartId = resolvedId;
        if (mode === 'question') this.pushHistory('assistant', structured.answer, resolvedId);
        this.generalCard = null;
        this.aiData = structured;
        this.showPart(resolvedId, { speak: true, explode: explode && j.scope !== 'none', keepAi: true, cardMode: this.cardMode });
      } else {
        if (mode === 'question') this.pushHistory('assistant', structured.answer, null);
        this.showGeneralCard(structured, {
          speak: true,
          title: mode === 'scan' ? 'Full 17-Part Scan' : 'Kavi · Companion',
          cardMode: this.cardMode,
        });
      }
      if (!this.$('rgDemo')?.hidden) this.renderDemo();
    } catch (e) {
      if (seq !== this.aiSeq) {
        console.warn('[Kavi][catch:stale-ignored]', {
          requestId,
          seq,
          activeSeq: this.aiSeq,
          name: e?.name || 'Error',
          message: e?.message || String(e),
        });
        return;
      }
      const isAbort = e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError');
      const reason = timedOut || isAbort
        ? 'Live AI request timed out'
        : (e instanceof Error && e.message ? e.message : 'Live AI unavailable');
      console.warn('[Kavi][error]', { requestId, mode, reason });
      console.warn('AI request failed, falling back to built-in answers:', reason);
      this.aiLoading = false;
      this.aiData = null;
      this.fallbackReason = `${reason}. Showing built-in fallback.`;
      this.setDebugState(`Error: ${reason}`, reason);
      this.logResponseSource('BUILT_IN_FALLBACK', {
        mode,
        part: effectiveSelectedId || fallbackId || 'none',
        reason,
      });
      this.updateAiStatusUi();
      if (!this.$('rgDemo')?.hidden) this.renderDemo();

      const targetId = effectiveSelectedId || fallbackId;
      if (mode === 'scan') {
        const scanFallback = this.buildFullScanFallback();
        if (targetId && PART_BY_ID[targetId]) {
          this.generalCard = null;
          this.aiData = scanFallback;
          this.showPart(targetId, { speak: true, explode, keepAi: true, cardMode: 'scan' });
        } else {
          this.showGeneralCard(scanFallback, { speak: true, title: 'Full 17-Part Scan', cardMode: 'scan' });
        }
      } else if (mode === 'question') {
        const convAnswer = buildConversationalFallback(targetId, text, this.lang);
        this.pushHistory('assistant', convAnswer, targetId);
        if (targetId && PART_BY_ID[targetId]) {
          this.lastDiscussedPartId = targetId;
          const r = report(targetId, this.lang);
          this.generalCard = null;
          this.aiData = {
            whatIsWrong: r.issue,
            why: r.cause,
            whatToDo: r.action,
            rideSafety: r.rideSafety,
            answer: convAnswer,
          };
          this.showPart(targetId, { speak: true, explode, keepAi: true, cardMode: 'question' });
        } else {
          this.showGeneralCard(
            { whatIsWrong: '', why: '', whatToDo: '', rideSafety: '', answer: convAnswer },
            { speak: true, title: 'Kavi · Companion', cardMode: 'question' },
          );
        }
      } else if (targetId) {
        this.generalCard = null;
        this.showPart(targetId, { speak: true, explode, cardMode: 'part' });
      } else {
        this.showGeneralCard(this.buildFullScanFallback(), { speak: true, cardMode: 'part' });
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (hardTimeoutId) clearTimeout(hardTimeoutId);
      if (this.activeController === controller) this.activeController = null;
      if (seq === this.aiSeq && this.aiLoading) {
        this.aiLoading = false;
        this.updateAiStatusUi();
        if (this.current || this.generalCard) this.renderCard(this.current);
      }
    }
  }

  // ------------------------------------------------------------ showing a part
  /** Select the part on the model (or queue until ready), open the card immediately, optionally read it aloud. */
  showPart(id, { speak = true, explode = true, keepAi = false, cardMode = null } = {}) {
    if (!PART_BY_ID[id]) return;
    if (cardMode) this.cardMode = cardMode;
    const a = this.app;
    this.generalCard = null;
    if (!keepAi) this.aiData = null;
    this.current = id;

    if (this.ready) {
      const li = this.labelIndex(id);
      if (li >= 0) {
        a.sel = li;
        a.pulled = false;
        if (explode) a.manualExplode = 1;
      }
      this.pendingModelPart = null;
    } else {
      this.pendingModelPart = { id, explode };
      if (a.ctl?.state?.state === 'idle' && typeof a.selectModel === 'function') {
        a.selectModel(0, true);
      }
    }

    this.renderCard(id);
    if (speak) this.speakNow(this.textFor(id));
  }
  textFor(id) {
    if (this.aiData?.answer) return sanitizeForSpeech(this.aiData.answer);
    if (this.generalCard?.answer) return sanitizeForSpeech(this.generalCard.answer);
    return id ? sanitizeForSpeech(report(id, this.lang).text) : '';
  }
  onDeselect() {
    if (this.cardMode === 'question' || this.aiLoading) return;
    if (this.current || this.generalCard) {
      this.close({ skipAppDeselect: true });
    }
  }
  close({ skipAppDeselect = false } = {}) {
    this.aiSeq++;
    this.activeController?.abort();
    this.activeController = null;
    this.aiLoading = false;
    this.current = null;
    this.generalCard = null;
    this.pendingModelPart = null;
    this.pendingModelExplode = false;
    this.aiData = null;
    this.debugStage = '';
    this.debugError = null;
    if (!skipAppDeselect) this.app.deselect();
    cancelSpeech();
    this.stopAudio();
    this.scanToken++;
    const card = this.$('rgCard');
    if (card) card.hidden = true;
    this.updateAiStatusUi();
  }

  renderCard(id) {
    const $ = this.$, L = this.lang;
    const isGeneral = !id && this.generalCard;
    const r = id ? report(id, L) : null;
    if (!r && !this.generalCard) return;
    const col = r ? STATUS_COL[r.status] : this.generalCard.col;
    const status = r ? r.status : this.generalCard.status;
    const statusWord = r ? r.statusWord : this.generalCard.statusWord;
    const urgency = r ? r.urgency : this.generalCard.urgency;
    const urgencyWord = r ? r.urgencyWord : this.generalCard.urgencyWord;

    $('rgName').textContent = r ? r.name : this.generalCard.title;
    const badge = $('rgBadge'); badge.textContent = statusWord; badge.style.background = css(col, 0.22); badge.style.color = css(col); badge.style.borderColor = css(col, 0.6);
    const urg = $('rgUrg'); urg.textContent = urgencyWord; urg.dataset.u = urgency;
    $('rgSwatch').style.background = css(col);

    const lblWhat = L === 'en' ? 'WHAT IS WRONG?' : `${WORDS.what[L]} · WHAT IS WRONG?`;
    const lblWhy = L === 'en' ? 'WHY DOES IT MATTER?' : `${WORDS.why[L]} · WHY DOES IT MATTER?`;
    const lblTodo = L === 'en' ? 'WHAT SHOULD THE RIDER DO?' : `${WORDS.todo[L]} · WHAT SHOULD THE RIDER DO?`;
    const lblSafety = L === 'en' ? 'RIDE SAFETY' : `${WORDS.safety[L]} · RIDE SAFETY`;

    if (this.cardMode === 'question') {
      const bodyEl = $('rgBody');
      bodyEl.innerHTML = '';
      if (this.lastQuestion) {
        const qBox = document.createElement('div');
        qBox.className = 'rg-user-q';
        const qLabel = document.createElement('b');
        qLabel.textContent = 'You: ';
        const qText = document.createElement('span');
        qText.textContent = this.lastQuestion;
        qBox.append(qLabel, qText);
        bodyEl.appendChild(qBox);
      }
      if (this.debugStage || this.debugError) {
        const dbgBox = document.createElement('div');
        dbgBox.id = 'rgDebug';
        dbgBox.className = `rg-debug${this.debugError ? ' err' : ''}`;
        const bits = [];
        if (this.lastRequestId) bits.push(`[${this.lastRequestId}]`);
        if (this.debugStage) bits.push(this.debugStage);
        if (!this.aiLoading && this.lastResponseSource) bits.push(`Source: ${this.lastResponseSource}`);
        if (this.debugError && !String(this.debugStage).startsWith('Error:')) bits.push(`Error: ${this.debugError}`);
        dbgBox.textContent = bits.join(' · ');
        bodyEl.appendChild(dbgBox);
      }
      if (this.aiLoading) {
        const row = document.createElement('div');
        row.className = 'rg-chat';
        row.textContent = 'Kavi is thinking...';
        bodyEl.appendChild(row);
      } else {
        const warningText =
          status === 'fault' || urgency === 'stop'
            ? (this.aiData?.rideSafety || r?.rideSafety || this.generalCard?.rideSafety || '')
            : '';
        if (warningText) {
          const warnBox = document.createElement('div');
          warnBox.className = 'rg-warn';
          const title = document.createElement('b');
          title.textContent = 'SAFETY WARNING';
          const span = document.createElement('span');
          span.textContent = warningText;
          warnBox.append(title, span);
          bodyEl.appendChild(warnBox);
        }
        const whatText = this.aiData?.whatIsWrong || this.generalCard?.whatIsWrong || '';
        const whyText = this.aiData?.why || this.generalCard?.why || '';
        const todoText = this.aiData?.whatToDo || this.generalCard?.whatToDo || '';
        const safetyText = this.aiData?.rideSafety || this.generalCard?.rideSafety || '';
        const convText =
          this.aiData?.answer ||
          this.generalCard?.answer ||
          buildConversationalFallback(id, this.lastQuestion, L);
        if (whatText || whyText || todoText || safetyText) {
          const rows = [
            [lblWhat, whatText || r?.issue || convText],
            [lblWhy, whyText || r?.cause || WORDS.noIssue[L]],
            [lblTodo, todoText || r?.action || WORDS.nothingTodo[L]],
            [lblSafety, safetyText || r?.rideSafety || WORDS.rideDetail[L]],
          ];
          for (const [label, value] of rows) {
            const rowEl = document.createElement('div');
            rowEl.className = 'rg-row';
            const b = document.createElement('b');
            b.textContent = label;
            const span = document.createElement('span');
            span.textContent = value;
            rowEl.append(b, span);
            bodyEl.appendChild(rowEl);
          }
          console.info('[Kavi][rendered]', {
            requestId: this.lastRequestId,
            source: this.lastResponseSource,
            finalRenderedAnswer: rows.map(([k, v]) => `${k} ${v}`).join(' | '),
          });
        } else {
          const chatBox = document.createElement('div');
          chatBox.className = 'rg-chat';
          chatBox.textContent = convText;
          bodyEl.appendChild(chatBox);
          console.info('[Kavi][rendered]', {
            requestId: this.lastRequestId,
            source: this.lastResponseSource,
            finalRenderedAnswer: chatBox.textContent,
          });
        }
      }
    } else {
      const rows = [];
      if (this.aiLoading) {
        rows.push(['LIVE AI', 'Analyzing 125 cc scooter telemetry…']);
        if (isGeneral) {
          if (this.generalCard.whatIsWrong) rows.push([lblWhat, this.generalCard.whatIsWrong]);
          if (this.generalCard.why) rows.push([lblWhy, this.generalCard.why]);
          if (this.generalCard.whatToDo) rows.push([lblTodo, this.generalCard.whatToDo]);
          if (this.generalCard.rideSafety) rows.push([lblSafety, this.generalCard.rideSafety]);
        } else if (r) {
          rows.push([lblWhat, r.issue]);
          rows.push([lblWhy, r.cause]);
          rows.push([lblTodo, r.action]);
          rows.push([lblSafety, r.rideSafety]);
        }
      } else if (this.aiData) {
        const whatText = this.aiData.whatIsWrong || r?.issue || this.aiData.answer;
        const whyText = this.aiData.why || r?.cause || WORDS.noIssue[L];
        const todoText = this.aiData.whatToDo || r?.action || WORDS.nothingTodo[L];
        const safetyText = this.aiData.rideSafety || r?.rideSafety || WORDS.rideDetail[L];
        if (whatText) rows.push([lblWhat, whatText]);
        if (whyText) rows.push([lblWhy, whyText]);
        if (todoText) rows.push([lblTodo, todoText]);
        if (safetyText) rows.push([lblSafety, safetyText]);
      } else if (isGeneral) {
        rows.push([lblWhat, this.generalCard.whatIsWrong]);
        rows.push([lblWhy, this.generalCard.why]);
        rows.push([lblTodo, this.generalCard.whatToDo]);
        rows.push([lblSafety, this.generalCard.rideSafety]);
      } else if (r) {
        rows.push([lblWhat, r.issue]);
        rows.push([lblWhy, r.cause]);
        rows.push([lblTodo, r.action]);
        rows.push([lblSafety, r.rideSafety]);
      }
      $('rgBody').innerHTML = rows.map(([k]) => `<div class="rg-row">${k ? `<b>${k}</b>` : ''}<span></span></div>`).join('');
      [...$('rgBody').querySelectorAll('.rg-row span')].forEach((el, i) => { el.textContent = rows[i][1]; });
      if (this.debugStage || this.debugError) {
        const dbgBox = document.createElement('div');
        dbgBox.id = 'rgDebug';
        dbgBox.className = `rg-debug${this.debugError ? ' err' : ''}`;
        const bits = [];
        if (this.lastRequestId) bits.push(`[${this.lastRequestId}]`);
        if (this.debugStage) bits.push(this.debugStage);
        if (!this.aiLoading && this.lastResponseSource) bits.push(`Source: ${this.lastResponseSource}`);
        if (this.debugError && !String(this.debugStage).startsWith('Error:')) bits.push(`Error: ${this.debugError}`);
        dbgBox.textContent = bits.join(' · ');
        $('rgBody').prepend(dbgBox);
      }
    }

    const note = [];
    if (!this.aiData && !this.aiLoading) {
      if (this.aiMode === 'builtin') {
        note.push('Built-in fallback active (switch back to Live AI in ⚙ settings).');
      } else if (this.fallbackReason) {
        note.push(this.fallbackReason);
      } else if (r && !r.translated) {
        note.push('Full details in this language use Live AI when available.');
      }
    } else if (this.fallbackReason && !this.aiLoading) {
      note.push(this.fallbackReason);
    }
    if (this.noVoice) {
      const serverNote = this.voiceError ? ` Server TTS fallback failed (${this.voiceError}).` : '';
      note.push(`Voice not available on this device for ${this.langName} (${this.bcp}).${serverNote} The text response is shown above. Click Retry voice after enabling voices or check server TTS.`);
    }
    $('rgNote').textContent = note.join(' ');
    $('rgNote').hidden = !note.length;
    const retryBtn = $('rgRetryVoice');
    if (retryBtn) retryBtn.hidden = !this.noVoice;
    $('rgActions').hidden = status === 'ok';
    $('rgCard').hidden = false;
  }

  /**
   * Read text aloud cleanly:
   * 1) Wait for speechSynthesis voices (getVoices + voiceschanged) and pick the best matching voice for this.bcp.
   * 2) Speak using matching browser voice when installed; never silently switch to an unrelated language.
   * 3) If no matching browser voice is installed (or playback fails) and server Gemini TTS is available (unless ?browservoice),
   *    fall back cleanly to /api/public/tts.
   * 4) If both are unavailable/fail, retain the text response, show a clear message, and enable Retry voice.
   */
  async speakNow(text, { refreshVoices = false } = {}) {
    if (!text) return;
    this.stopAudio();
    console.info('[Kavi][tts:start]', { lang: this.langName, bcp: this.bcp, refreshVoices, textLen: text.length });
    if (refreshVoices) await Promise.race([this.checkServerHealth(), sleep(2500)]);
    else if (this.healthPromise) await Promise.race([this.healthPromise, sleep(2000)]);

    const params = new URLSearchParams(location.search);
    const forceBrowserOnly = params.has('browservoice');
    const forceServerFirst = params.has('servervoice');
    let done = false;
    let serverErrMsg = null;

    if (forceServerFirst && this.tts && !forceBrowserOnly) {
      try { await this.speakServer(text); done = true; }
      catch (e) { serverErrMsg = e instanceof Error ? e.message : 'unavailable'; }
    }

    if (!done) {
      const voices = await loadVoices({ forceRefresh: refreshVoices, timeoutMs: refreshVoices ? 1200 : 800 });
      const matched = pickVoice(this.bcp, voices);
      if (matched) {
        const r = await speakLang(text, this.bcp, { forceRefresh: false, timeoutMs: 800 });
        if (r.voice && r.ok) done = true;
      }
    }

    if (!done && !forceBrowserOnly && this.tts) {
      try {
        await this.speakServer(text);
        done = true;
      } catch (e) {
        serverErrMsg = e instanceof Error ? e.message : 'unavailable';
        console.warn('Server voice fallback failed:', e);
      }
    }
    console.info('[Kavi][tts:end]', { lang: this.langName, done, serverErrMsg });

    const miss = !done;
    const nextErr = miss ? serverErrMsg : null;
    if (miss !== this.noVoice || nextErr !== this.voiceError) {
      this.noVoice = miss;
      this.voiceError = nextErr;
      if (this.current || this.generalCard) this.renderCard(this.current);
    }
  }
  async speakServer(text) {
    const key = `${this.lang}|${text}`, btn = this.$('rgSpeak');
    let url = this.audioCache.get(key);
    if (!url) {
      btn.textContent = '⏳';
      try {
        const res = await safeFetch('/api/public/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang: this.langName }) });
        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          throw new Error(payload?.error || `HTTP ${res.status}`);
        }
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
  async scan(userPrompt = '') {
    this.cardMode = 'scan';
    const token = ++this.scanToken;
    cancelSpeech(); this.stopAudio();
    const ids = problems();
    const fullScan = buildFullScanContext();
    if (this.ready) this.app.manualExplode = 1;
    else this.pendingModelExplode = true;

    const targetId = ids[0] || null;
    const opSeq = ++this.aiSeq;
    const requestId = `rg-${opSeq}`;
    this.activeController?.abort();
    this.activeController = null;

    console.info('[Kavi][scan:start]', {
      requestId,
      opSeq,
      token,
      flaggedCount: ids.length,
      aiMode: this.aiMode,
      ai: this.ai,
      healthSettled: this.healthSettled,
    });

    try {
      if (this.aiMode === 'live' && this.ai) {
        this.aiLoading = true;
        this.lastRequestId = requestId;
        this.setDebugState('Sending question...');
        this.updateAiStatusUi();
        this.app.toast(`🔍 Live AI full scan (${ids.length} flagged)…`);
        if (targetId) {
          this.showPart(targetId, { speak: false, explode: true, cardMode: 'scan' });
        } else {
          this.showGeneralCard(this.buildFullScanFallback(), { speak: false, title: 'Full 17-Part Scan', cardMode: 'scan' });
        }
      }

      if (!this.healthSettled && this.healthPromise) {
        console.info('[Kavi][health-wait:start]', { requestId, from: 'scan' });
        await Promise.race([this.healthPromise, sleep(3000)]);
        console.info('[Kavi][health-wait:end]', {
          requestId,
          from: 'scan',
          healthSettled: this.healthSettled,
          ai: this.ai,
          stillCurrent: token === this.scanToken && opSeq === this.aiSeq,
        });
      }
      if (token !== this.scanToken || opSeq !== this.aiSeq) {
        console.warn('[Kavi][scan:superseded]', { requestId, token, activeToken: this.scanToken, opSeq, activeSeq: this.aiSeq });
        return;
      }

      if (this.aiMode === 'live' && this.ai) {
        const prompt = String(userPrompt || '').trim()
          || 'Run a full diagnostic scan across all 17 monitored parts of my 125 cc scooter. Summarize healthy parts, warnings, faults, highest-priority issues, and overall ride safety.';
        await this.askAI(prompt, targetId, {
          mode: 'scan',
          selectedPart: null,
          fallbackId: targetId,
          explode: true,
          fullScan,
          seq: opSeq,
        });
        return;
      }

      this.aiLoading = false;
      this.lastRequestId = requestId;
      this.setDebugState('Displaying answer...');
      this.updateAiStatusUi();
      this.logResponseSource('BUILT_IN_FALLBACK', {
        mode: 'scan',
        part: targetId || 'none',
        reason: this.fallbackReason || `aiMode=${this.aiMode}`,
      });
      const scanFallback = this.buildFullScanFallback();
      if (!ids.length) {
        this.showGeneralCard(scanFallback, { speak: true, title: 'Full 17-Part Scan', cardMode: 'scan' });
        this.app.toast(WORDS.allOk[this.lang]);
        return;
      }
      this.app.toast(`🔍 ${ids.length} (Built-in fallback)`);
      this.aiData = scanFallback;
      this.showPart(ids[0], { speak: false, explode: true, keepAi: true, cardMode: 'scan' });
      await sleep(900);
      for (const id of ids) {
        if (token !== this.scanToken) return;
        this.aiData = null;
        this.showPart(id, { speak: false, explode: true, cardMode: 'scan' });
        await Promise.race([this.speakNow(this.textFor(id)), sleep(14000)]);
        await sleep(700);
      }
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : 'Unexpected scan error';
      console.error('[Kavi][scan:fatal]', { requestId, opSeq, activeSeq: this.aiSeq, error: msg });
      if (opSeq === this.aiSeq) {
        this.aiLoading = false;
        this.fallbackReason = `${msg}. Showing built-in fallback.`;
        this.setDebugState(`Error: ${msg}`, msg);
        this.updateAiStatusUi();
        this.showGeneralCard(this.buildFullScanFallback(), { speak: false, title: 'Full 17-Part Scan', cardMode: 'scan' });
      }
    }
  }

  // ------------------------------------------------------------ called by the app
  /** The owner clicked a part on the model. Return true to stop WonderSnap's own English read-out. */
  handlesPick(li) {
    const a = this.app, L = a.model?.labels[li];
    if (!this.ready || !L || !PART_BY_LABEL[L.label]) return false;
    this.scanToken++; cancelSpeech(); this.stopAudio();
    this.askPart(PART_BY_LABEL[L.label].id, { explode: false });
    return true;
  }
  /** Per HUD tick: keep the card in step with the selection. */
  sync() {
    const a = this.app, card = this.$('rgCard');
    if (this.ready && this.pendingModelPart) {
      const { id, explode } = this.pendingModelPart;
      this.pendingModelPart = null;
      if (this.current === id) {
        const li = this.labelIndex(id);
        if (li >= 0) {
          a.sel = li;
          a.pulled = false;
          if (explode) a.manualExplode = 1;
        }
      }
    }
    if (this.ready && this.pendingModelExplode) {
      this.pendingModelExplode = false;
      a.manualExplode = 1;
    }
    if (this.generalCard && !this.current) return;
    if (!this.current) {
      if (card) card.hidden = true;
      return;
    }
    if (this.cardMode === 'question' || this.aiLoading) {
      if (card) card.hidden = false;
      return;
    }
    if (!this.ready) return;
    const L = a.sel >= 0 && a.model?.labels[a.sel];
    const id = L && PART_BY_LABEL[L.label]?.id;
    if (!id || id !== this.current || a.model?.def?.category !== 'RideGuard') {
      if (a.sel < 0) {
        this.current = null;
        if (card) card.hidden = true;
      }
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
