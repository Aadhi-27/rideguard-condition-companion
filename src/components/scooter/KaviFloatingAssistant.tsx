import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Mic, MicOff, RefreshCw, Send, Volume2, VolumeX } from "lucide-react";
import { isContextualReference, matchQuestion } from "@/lib/scooter/intent";
import {
  PART_BY_ID,
  PARTS,
  STATUS_WORD,
  URGENCY_TEXT,
  buildConversationalFallback,
  buildFullScanReport,
  buildScooterHealthReports,
  buildScooterSummary,
  buildSelectedPartContext,
  demoCondition,
  readScooterCondition,
  report,
  rideSafetyForUrgency,
  sanitizeForSpeech,
  summarizeCondition,
  type PartId,
} from "@/lib/scooter/parts";
import {
  VOICE_LANGUAGES,
  canListen,
  getVoiceLanguageMeta,
  isVoiceLangCode,
  listenOnce,
  loadSpeechVoices,
  pickBestVoice,
  speakWithBrowserVoice,
  stopSpeaking,
  subscribeVoicesChanged,
  toPartsLang,
  type VoiceLangCode,
} from "@/lib/scooter/voice";

const KAVI_AVATAR_WEBP =
  "data:image/webp;base64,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";

interface AskResponse {
  part: string;
  scope: "part" | "engine" | "all" | "none";
  whatIsWrong?: string;
  why?: string;
  whatToDo?: string;
  rideSafety?: string;
  answer: string;
}

const QUESTION_PLACEHOLDER: Record<VoiceLangCode, string> = {
  en: "Ask about tyre, brakes, tail light, engine…",
  ta: "டயர், பிரேக், விளக்கு பற்றி கேளுங்கள்…",
  hi: "टायर, ब्रेक, टेल लाइट या इंजन के बारे में पूछें…",
  te: "టైర్, బ్రేక్, లైట్ లేదా ఇంజిన్ గురించి అడగండి…",
  ml: "ടയർ, ബ്രേക്ക്, ലൈറ്റ്, എൻജിൻ എന്നിവയെ കുറിച്ച് ചോദിക്കൂ…",
  kn: "ಟೈರ್, ಬ್ರೇಕ್, ಲೈಟ್ ಅಥವಾ ಎಂಜಿನ್ ಬಗ್ಗೆ ಕೇಳಿ…",
};

export function KaviFloatingAssistant({
  triggerClassName = "left-3 bottom-28",
}: {
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [aiMode, setAiMode] = useState<"live" | "builtin">("live");
  const [fallbackActive, setFallbackActive] = useState(false);
  const [lang, setLang] = useState<VoiceLangCode>("en");
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [voiceSource, setVoiceSource] = useState<string | null>(null);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [installedVoices, setInstalledVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState<PartId | "">("");
  const [resultMode, setResultMode] = useState<"question" | "part" | "scan">("question");
  const [responseSource, setResponseSource] = useState<"GEMINI" | "BUILT_IN_FALLBACK" | null>(null);
  const [debugStage, setDebugStage] = useState<string | null>(null);
  const [debugRequestId, setDebugRequestId] = useState<string | null>(null);
  const [debugHttpStatus, setDebugHttpStatus] = useState<number | null>(null);
  const [result, setResult] = useState<AskResponse | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stopListenRef = useRef<(() => void) | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const requestAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const lastDiscussedPartRef = useRef<PartId | null>(null);
  const historyRef = useRef<Array<{ role: "user" | "assistant"; text: string; partId: PartId | null }>>([]);

  const [hydrated, setHydrated] = useState(false);

  const langMeta = useMemo(() => getVoiceLanguageMeta(lang), [lang]);
  const partsLang = useMemo(() => toPartsLang(lang), [lang]);

  const condition = useMemo(() => {
    void open;
    return hydrated ? readScooterCondition() : demoCondition();
  }, [hydrated, open]);
  const summary = useMemo(() => summarizeCondition(condition), [condition]);

  useEffect(() => {
    setHydrated(true);
    const saved = window.localStorage.getItem("rgLang");
    if (isVoiceLangCode(saved)) {
      setLang(saved);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    return subscribeVoicesChanged((voices) => {
      setInstalledVoices(voices);
    });
  }, [open]);

  const bestBrowserVoice = useMemo(
    () => pickBestVoice(langMeta.bcp, installedVoices),
    [installedVoices, langMeta.bcp],
  );

  const stopAllAudio = useCallback(() => {
    stopSpeaking();
    const current = audioRef.current;
    if (current) {
      current.onended = null;
      current.onerror = null;
      try {
        current.pause();
      } catch {
        // already stopped
      }
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeaking(false);
  }, []);

  const closePanel = useCallback(() => {
    stopListenRef.current?.();
    stopListenRef.current = null;
    setListening(false);
    requestSeqRef.current++;
    requestAbortRef.current?.abort();
    requestAbortRef.current = null;
    setStatus((prev) => (prev === "loading" ? "idle" : prev));
    setDebugStage(null);
    stopAllAudio();
    setOpen(false);
    triggerRef.current?.focus();
  }, [stopAllAudio]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closePanel]);

  useEffect(() => {
    return () => {
      requestSeqRef.current++;
      stopListenRef.current?.();
      requestAbortRef.current?.abort();
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const playServerTts = useCallback(
    async (text: string, targetLangMeta: ReturnType<typeof getVoiceLanguageMeta>) => {
      const res = await fetch("/api/public/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, 900),
          lang: targetLangMeta.name,
        }),
      });
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || `TTS HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      await new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          setSpeaking(false);
          resolve();
        };
        audio.onerror = () => {
          setSpeaking(false);
          reject(new Error("Audio playback failed"));
        };
        audio.play().catch((err: unknown) => {
          setSpeaking(false);
          reject(err instanceof Error ? err : new Error("Audio playback blocked"));
        });
      });
    },
    [],
  );

  const playVoice = useCallback(
    async (
      text: string,
      targetLang: VoiceLangCode,
      options?: { refreshVoices?: boolean },
    ) => {
      if (!text || muted) return;
      const targetMeta = getVoiceLanguageMeta(targetLang);
      stopAllAudio();
      setVoiceUnavailable(false);
      setVoiceNote(null);
      setVoiceSource(null);
      setSpeaking(true);

      // Step 1: Detect browser speech synthesis voices (waiting for voiceschanged if needed)
      const voices = await loadSpeechVoices({
        forceRefresh: options?.refreshVoices ?? false,
        timeoutMs: options?.refreshVoices ? 1200 : 800,
      });
      setInstalledVoices(voices);
      const matchedVoice = pickBestVoice(targetMeta.bcp, voices);

      // Step 2: Try strict language-matched browser voice if one is installed
      if (matchedVoice) {
        try {
          const browserRes = await speakWithBrowserVoice(text, targetMeta.bcp, {
            forceRefresh: false,
            timeoutMs: 800,
          });
          if (browserRes.ok && browserRes.matchedVoice) {
            setVoiceSource(`Browser voice (${browserRes.matchedVoice.name} · ${browserRes.bcp})`);
            setVoiceUnavailable(false);
            setVoiceNote(null);
            setSpeaking(false);
            return;
          }
        } catch {
          // Fall through cleanly to Gemini server-side TTS fallback
        }
      }

      // Step 3: Preserve and use Gemini server-side TTS (/api/public/tts) as fallback
      try {
        await playServerTts(text, targetMeta);
        setVoiceSource(`Gemini server voice (${targetMeta.name})`);
        setVoiceUnavailable(false);
        setVoiceNote(null);
        return;
      } catch (serverErr) {
        const reason =
          serverErr instanceof Error && serverErr.message ? serverErr.message : "unavailable";
        // Step 4: Retain text, never silently switch to an unrelated language, and offer Retry/Refresh
        setSpeaking(false);
        setVoiceUnavailable(true);
        setVoiceSource(null);
        setVoiceNote(
          `Voice not available on this device for ${targetMeta.name} (${targetMeta.bcp}), and Gemini server TTS fallback could not play (${reason}). The text response is shown above.`,
        );
      }
    },
    [muted, playServerTts, stopAllAudio],
  );

  const askKavi = useCallback(
    async (
      rawText: string,
      opts?: { mode?: "question" | "part" | "scan"; selectedPart?: PartId | null; forceLive?: boolean },
    ) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const latestCondition = readScooterCondition();
      const reports = buildScooterHealthReports(latestCondition);
      const scooterSummary = buildScooterSummary(latestCondition);
      const fullScan = buildFullScanReport(latestCondition);
      const intent = matchQuestion(trimmed, latestCondition);

      const requestMode: "question" | "part" | "scan" =
        opts?.mode ?? (intent.kind === "scan" ? "scan" : "question");

      const explicitPartFromOpts = opts && "selectedPart" in opts ? (opts.selectedPart ?? null) : undefined;
      const isFollowUpQuestion = intent.kind === "unknown" && isContextualReference(trimmed);

      const resolvedSelectedPart: PartId | null =
        requestMode === "scan"
          ? null
          : explicitPartFromOpts !== undefined
            ? explicitPartFromOpts
            : intent.kind === "part"
              ? intent.part
              : intent.kind === "engine"
                ? "engine"
                : isFollowUpQuestion
                  ? selectedPartId || lastDiscussedPartRef.current
                  : null;

      if (requestMode !== "scan") {
        if (resolvedSelectedPart) {
          if (resolvedSelectedPart !== selectedPartId) setSelectedPartId(resolvedSelectedPart);
        } else if (selectedPartId) {
          setSelectedPartId("");
        }
      }

      const selectedComponent = resolvedSelectedPart
        ? buildSelectedPartContext(resolvedSelectedPart, latestCondition, "en")
        : null;

      const hint =
        resolvedSelectedPart ??
        (intent.kind === "part"
          ? intent.part
          : intent.kind === "engine"
            ? "engine"
            : null);

      const pushHistory = (role: "user" | "assistant", text: string, partId: PartId | null) => {
        const clean = text.trim().slice(0, 580);
        if (!clean) return;
        historyRef.current = [...historyRef.current, { role, text: clean, partId }].slice(-8);
      };

      const recentHistory = requestMode === "question" ? historyRef.current.slice(-8) : [];
      if (requestMode === "question") {
        pushHistory("user", trimmed, resolvedSelectedPart);
      }

      const buildFallbackResponse = (): AskResponse => {
        if (requestMode === "scan") {
          const topId = scooterSummary.highestPriorityPartId ?? "engine";
          const topRep = buildSelectedPartContext(topId, latestCondition, partsLang);
          const whatIsWrong =
            scooterSummary.faultCount === 0 && scooterSummary.warningCount === 0
              ? "All 17 monitored parts are healthy."
              : `${scooterSummary.okCount} parts OK, ${scooterSummary.warningCount} warnings (${scooterSummary.warningParts.join(", ") || "none"}), ${scooterSummary.faultCount} faults (${scooterSummary.faultParts.join(", ") || "none"}). Top issue: ${topRep.issue}`;
          const why = topRep.cause;
          const whatToDo = topRep.action;
          const rideSafety = fullScan.recommendedRideSafety;
          return {
            part: topId,
            scope: "all",
            whatIsWrong,
            why,
            whatToDo,
            rideSafety,
            answer: [whatIsWrong, why, whatToDo, rideSafety].filter(Boolean).join(" "),
          };
        }

        const targetPart =
          resolvedSelectedPart ??
          (intent.kind === "part"
            ? intent.part
            : intent.kind === "engine"
              ? "engine"
              : null);

        if (requestMode === "question") {
          const conv = buildConversationalFallback(targetPart, trimmed, latestCondition, partsLang);
          if (targetPart) {
            lastDiscussedPartRef.current = targetPart;
            const rep = buildSelectedPartContext(targetPart, latestCondition, partsLang);
            return {
              part: rep.id,
              scope: "part",
              whatIsWrong: rep.issue,
              why: rep.cause,
              whatToDo: rep.action,
              ...(conv.safetyWarning ? { rideSafety: conv.safetyWarning } : { rideSafety: rep.rideSafety }),
              answer: conv.answer,
            };
          }
          return {
            part: "none",
            scope: "none",
            ...(conv.safetyWarning ? { rideSafety: conv.safetyWarning } : {}),
            answer: conv.answer,
          };
        }

        const fallbackPart = targetPart ?? scooterSummary.highestPriorityPartId ?? "engine";
        const rep = buildSelectedPartContext(fallbackPart, latestCondition, partsLang);
        const answer = [rep.issue, rep.cause, rep.action, rep.rideSafety].filter(Boolean).join(" ");
        return {
          part: rep.id,
          scope: "part",
          whatIsWrong: rep.issue,
          why: rep.cause,
          whatToDo: rep.action,
          rideSafety: rep.rideSafety,
          answer,
        };
      };

      stopAllAudio();
      setVoiceNote(null);
      setVoiceUnavailable(false);
      setVoiceSource(null);
      setLastQuestion(trimmed);

      const seq = ++requestSeqRef.current;
      const requestId = `kavi-${seq}`;
      requestAbortRef.current?.abort();
      requestAbortRef.current = null;
      setDebugRequestId(requestId);
      setDebugHttpStatus(null);
      setDebugStage("Sending question...");

      const logSource = (
        source: "GEMINI" | "BUILT_IN_FALLBACK",
        extra?: Record<string, unknown>,
      ) => {
        setResponseSource(source);
        console.info("[Kavi]", {
          requestId,
          source,
          mode: requestMode,
          lang: langMeta.name,
          ...extra,
        });
      };

      const useLive = opts?.forceLive ? true : aiMode === "live";
      if (!useLive) {
        const fb = buildFallbackResponse();
        if (requestMode === "question") {
          pushHistory("assistant", fb.answer, fb.part !== "none" && fb.part in PART_BY_ID ? (fb.part as PartId) : null);
        }
        setDebugStage("Displaying answer...");
        logSource("BUILT_IN_FALLBACK", { part: fb.part, reason: "manual-builtin-mode", finalRenderedAnswer: fb.answer });
        setFallbackActive(true);
        setErrorMessage(null);
        setResultMode(requestMode);
        setResult(fb);
        setStatus("success");
        void playVoice(sanitizeForSpeech(fb.answer), lang);
        return;
      }

      const controller = new AbortController();
      requestAbortRef.current = controller;
      let timedOut = false;
      const REQUEST_TIMEOUT_MS = 28_000;
      let hardTimeoutId: number | null = null;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        console.warn("[Kavi][timeout:abort]", { requestId, timeoutMs: REQUEST_TIMEOUT_MS });
        controller.abort();
      }, REQUEST_TIMEOUT_MS);

      setFallbackActive(false);
      setStatus("loading");
      setDebugStage("Waiting for Gemini...");
      setErrorMessage(null);

      const extractAskPayload = (rawPayload: unknown): (Partial<AskResponse> & { error?: string }) | null => {
        const first = Array.isArray(rawPayload) ? rawPayload[0] : rawPayload;
        if (!first || typeof first !== "object") return null;
        const obj = first as Record<string, unknown>;
        if (
          typeof obj["answer"] !== "string" &&
          obj["data"] &&
          typeof obj["data"] === "object" &&
          !Array.isArray(obj["data"])
        ) {
          return obj["data"] as Partial<AskResponse> & { error?: string };
        }
        return obj as Partial<AskResponse> & { error?: string };
      };

      try {
        const requestPayload = {
          question: trimmed,
          lang: langMeta.name,
          hint,
          mode: requestMode,
          selectedPart: resolvedSelectedPart,
          selectedComponent,
          scooterSummary,
          ...(recentHistory.length > 0 ? { history: recentHistory } : {}),
          ...(requestMode === "scan" ? { fullScan } : {}),
          reports,
        };
        let bodyJson: string;
        try {
          bodyJson = JSON.stringify(requestPayload);
        } catch (serErr) {
          console.error("[Kavi][serialize-error]", {
            requestId,
            error: serErr instanceof Error ? serErr.message : String(serErr),
          });
          throw new Error("Failed to serialize Kavi request payload.");
        }

        if (controller.signal.aborted) {
          throw new Error("Request controller was aborted before fetch.");
        }

        console.info("[Kavi][request]", {
          requestId,
          mode: requestMode,
          question: trimmed,
          part: resolvedSelectedPart ?? "none",
        });
        console.info("[Kavi][pre-fetch]", {
          requestId,
          url: "/api/public/ask",
          method: "POST",
          seq,
          activeSeq: requestSeqRef.current,
          mode: requestMode,
          part: resolvedSelectedPart ?? "none",
          bodyBytes: bodyJson.length,
          signalAborted: controller.signal.aborted,
        });

        const fetchPromise = fetch("/api/public/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: bodyJson,
          signal: controller.signal,
        }).then(
          (response) => {
            console.info("[Kavi][fetch-resolved]", {
              requestId,
              status: response.status,
              ok: response.ok,
            });
            return response;
          },
          (fetchErr) => {
            console.error("[Kavi][fetch-rejected]", {
              requestId,
              name: fetchErr instanceof Error ? fetchErr.name : "Error",
              message: fetchErr instanceof Error ? fetchErr.message : String(fetchErr),
              timedOut,
              seq,
              activeSeq: requestSeqRef.current,
            });
            throw fetchErr;
          },
        );

        const timeoutPromise = new Promise<Response>((_, reject) => {
          hardTimeoutId = window.setTimeout(() => {
            timedOut = true;
            const err = new Error("Live AI timed out.");
            err.name = "TimeoutError";
            reject(err);
          }, REQUEST_TIMEOUT_MS + 100);
        });

        const res = await Promise.race([fetchPromise, timeoutPromise]);

        console.info("[Kavi][json-parse:start]", { requestId, status: res.status });
        let rawJson: unknown = null;
        let rawBodyText = "";
        if (typeof res.text === "function") {
          rawBodyText = await res.text().catch((textErr) => {
            console.warn("[Kavi][json-parse:error]", {
              requestId,
              error: textErr instanceof Error ? textErr.message : String(textErr),
            });
            return "";
          });
          if (rawBodyText) {
            try {
              rawJson = JSON.parse(rawBodyText);
            } catch (jsonErr) {
              console.warn("[Kavi][json-parse:error]", {
                requestId,
                error: jsonErr instanceof Error ? jsonErr.message : String(jsonErr),
              });
            }
          }
        } else if (typeof res.json === "function") {
          rawJson = (await res.json().catch((jsonErr) => {
            console.warn("[Kavi][json-parse:error]", {
              requestId,
              error: jsonErr instanceof Error ? jsonErr.message : String(jsonErr),
            });
            return null;
          })) as unknown;
        }
        console.info("[Kavi][json-parse:done]", { requestId, hasJson: Boolean(rawJson) });
        console.info("[Kavi][response]", {
          requestId,
          httpStatus: res.status,
          rawResponse: rawJson,
        });
        if (requestSeqRef.current !== seq) {
          console.warn("[Kavi][stale-ignored]", { requestId, seq, activeSeq: requestSeqRef.current });
          return;
        }
        setDebugHttpStatus(res.status);

        const payload = extractAskPayload(rawJson);
        const whatIsWrong = typeof payload?.whatIsWrong === "string" ? payload.whatIsWrong.trim() : "";
        const why = typeof payload?.why === "string" ? payload.why.trim() : "";
        const whatToDo = typeof payload?.whatToDo === "string" ? payload.whatToDo.trim() : "";
        const rideSafety = typeof payload?.rideSafety === "string" ? payload.rideSafety.trim() : "";
        const rawAnswer = typeof payload?.answer === "string" ? payload.answer.trim() : "";
        const normalizedAnswer =
          rawAnswer || [whatIsWrong, why, whatToDo, rideSafety].filter(Boolean).join(" ").trim();
        console.info("[Kavi][parsed]", {
          requestId,
          httpStatus: res.status,
          parsedAnswer: normalizedAnswer,
        });

        if (!res.ok || !payload || !normalizedAnswer) {
          const msg =
            (payload && typeof payload.error === "string" && payload.error) ||
            (!res.ok
              ? `Kavi could not answer right now (HTTP ${res.status}${rawBodyText && !rawJson ? ", non-JSON error response" : ""}).`
              : rawBodyText && !rawJson
                ? "Kavi received a non-JSON response. Showing built-in fallback answer."
                : "Kavi received an empty or unexpected response. Showing built-in fallback answer.");
          const fb = buildFallbackResponse();
          if (requestMode === "question") {
            pushHistory("assistant", fb.answer, fb.part !== "none" && fb.part in PART_BY_ID ? (fb.part as PartId) : null);
          }
          setDebugStage(`Error: ${msg}`);
          logSource("BUILT_IN_FALLBACK", {
            httpStatus: res.status,
            part: fb.part,
            reason: msg,
            finalRenderedAnswer: fb.answer,
          });
          setFallbackActive(true);
          setResultMode(requestMode);
          setResult(fb);
          setStatus("error");
          setErrorMessage(msg);
          return;
        }

        setDebugStage("Gemini response received...");

        const rawPart = typeof payload.part === "string" ? payload.part : "none";
        const isGeneralAnswer =
          requestMode === "question" &&
          (rawPart === "none" || !(rawPart in PART_BY_ID)) &&
          payload.scope === "none";

        const resolvedResponsePart =
          requestMode === "part" && resolvedSelectedPart
            ? resolvedSelectedPart
            : isGeneralAnswer
              ? "none"
              : rawPart in PART_BY_ID
                ? rawPart
                : resolvedSelectedPart ?? "none";

        if (resolvedResponsePart !== "none" && resolvedResponsePart in PART_BY_ID) {
          lastDiscussedPartRef.current = resolvedResponsePart as PartId;
          setSelectedPartId(resolvedResponsePart as PartId);
        } else if (isGeneralAnswer) {
          lastDiscussedPartRef.current = null;
        }

        if (requestMode === "question") {
          pushHistory(
            "assistant",
            normalizedAnswer,
            resolvedResponsePart !== "none" && resolvedResponsePart in PART_BY_ID
              ? (resolvedResponsePart as PartId)
              : null,
          );
        }

        const cleanResult: AskResponse = {
          part: resolvedResponsePart,
          scope: payload.scope ?? (requestMode === "scan" ? "all" : "part"),
          ...(whatIsWrong ? { whatIsWrong } : {}),
          ...(why ? { why } : {}),
          ...(whatToDo ? { whatToDo } : {}),
          ...(rideSafety ? { rideSafety } : {}),
          answer: normalizedAnswer,
        };
        setDebugStage("Displaying answer...");
        logSource("GEMINI", {
          httpStatus: res.status,
          part: cleanResult.part,
          parsedAnswer: cleanResult.answer,
          finalRenderedAnswer: cleanResult.answer,
        });
        setFallbackActive(false);
        setResultMode(requestMode);
        setResult(cleanResult);
        setStatus("success");
        void playVoice(sanitizeForSpeech(cleanResult.answer), lang);
      } catch (err) {
        if (requestSeqRef.current !== seq) {
          console.warn("[Kavi][catch:stale-ignored]", {
            requestId,
            seq,
            activeSeq: requestSeqRef.current,
            name: err instanceof Error ? err.name : "Error",
            message: err instanceof Error ? err.message : String(err),
          });
          return;
        }
        const fb = buildFallbackResponse();
        if (requestMode === "question") {
          pushHistory("assistant", fb.answer, fb.part !== "none" && fb.part in PART_BY_ID ? (fb.part as PartId) : null);
        }
        const isAbort = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
        const reason =
          timedOut || isAbort
            ? "Live AI timed out."
            : err instanceof Error && err.message
              ? err.message
              : "Could not reach Kavi live AI.";
        setDebugStage(`Error: ${reason}`);
        logSource("BUILT_IN_FALLBACK", { part: fb.part, reason, finalRenderedAnswer: fb.answer });
        setFallbackActive(true);
        setResultMode(requestMode);
        setResult(fb);
        setStatus("error");
        setErrorMessage(
          timedOut || isAbort
            ? "Live AI timed out. Showing built-in fallback answer."
            : err instanceof Error && err.message
              ? `${err.message} Showing built-in fallback answer.`
              : "Could not reach Kavi live AI. Showing built-in fallback answer.",
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (hardTimeoutId !== null) window.clearTimeout(hardTimeoutId);
        if (requestAbortRef.current === controller) {
          requestAbortRef.current = null;
        }
        if (requestSeqRef.current === seq) {
          setStatus((prev) => (prev === "loading" ? "error" : prev));
        }
      }
    },
    [aiMode, lang, langMeta.name, partsLang, playVoice, selectedPartId, stopAllAudio],
  );

  const handleTalkClick = () => {
    if (listening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setListening(false);
      return;
    }

    setVoiceNote(null);

    if (!canListen()) {
      if (question.trim()) {
        void askKavi(question);
        return;
      }
      setVoiceNote(
        "Voice input needs Chrome or Edge. Type your question in your chosen language or Tanglish below.",
      );
      inputRef.current?.focus();
      return;
    }

    stopAllAudio();
    try {
      const session = listenOnce(lang, () => {
        setListening(true);
      });
      stopListenRef.current = session.stop;
      void session.done
        .then((transcript) => {
          setListening(false);
          stopListenRef.current = null;
          if (transcript) {
            setQuestion(transcript);
            void askKavi(transcript);
          } else {
            setVoiceNote("Didn't catch that. Tap Talk again or type your question.");
          }
        })
        .catch(() => {
          setListening(false);
          stopListenRef.current = null;
          setVoiceNote("Microphone permission denied or unavailable. Type your question below.");
          inputRef.current?.focus();
        });
    } catch {
      setListening(false);
      setVoiceNote("Microphone could not start. Type your question below.");
      inputRef.current?.focus();
    }
  };

  const handleLangChange = (next: VoiceLangCode) => {
    setLang(next);
    window.localStorage.setItem("rgLang", next);
    setVoiceUnavailable(false);
    setVoiceNote(null);
    setVoiceSource(null);
  };

  const handleRefreshVoices = async () => {
    const voices = await loadSpeechVoices({ forceRefresh: true, timeoutMs: 1200 });
    setInstalledVoices(voices);
    if (result?.answer) {
      await playVoice(sanitizeForSpeech(result.answer), lang, { refreshVoices: true });
    } else {
      const match = pickBestVoice(langMeta.bcp, voices);
      setVoiceNote(
        match
          ? `Detected voice: ${match.name} (${match.lang})`
          : `No browser voice installed yet for ${langMeta.name} (${langMeta.bcp}). Server Gemini TTS fallback will be used when available.`,
      );
    }
  };

  const matchedPartInfo =
    result && result.part !== "none" && result.part in PART_BY_ID
      ? report(result.part as PartId, condition, partsLang)
      : null;

  const offlineFallbackReport = useMemo(() => {
    if (!lastQuestion) return null;
    const intent = matchQuestion(lastQuestion, condition);
    if (intent.kind === "part") {
      return report(intent.part, condition, partsLang);
    }
    return null;
  }, [lastQuestion, condition, partsLang]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`avatar-walk fixed z-40 block h-36 w-28 ${triggerClassName}`}
        aria-label="Open Kavi assistant"
        aria-expanded={open}
        aria-controls="kavi-panel"
        onClick={() => setOpen(true)}
      >
        <div className="absolute inset-0">
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              overflow: "hidden",
              pointerEvents: "auto",
            }}
          >
            <div style={{ width: "100%", height: "100%" }}>
              <picture style={{ display: "contents" }}>
                <source media="(max-width: 767px)" srcSet={KAVI_AVATAR_WEBP} />
                <img
                  style={{ display: "block", width: "112px", height: "144px" }}
                  width="112"
                  height="144"
                  src={KAVI_AVATAR_WEBP}
                  data-site-import-static-fallback="canvas"
                  alt=""
                />
              </picture>
            </div>
          </div>
        </div>
      </button>

      {open && (
        <div
          id="kavi-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Kavi assistant"
          data-testid="kavi-fullscreen-dialog"
          className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-y-auto overscroll-contain bg-background text-foreground"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b pb-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-[family-name:var(--font-display)] text-base font-bold sm:text-lg">
                  Kavi · Voice &amp; AI
                </p>
                <button
                  type="button"
                  data-testid="kavi-ai-mode-badge"
                  onClick={() => {
                    const next = aiMode === "live" ? "builtin" : "live";
                    setAiMode(next);
                    setFallbackActive(next === "builtin");
                  }}
                  title="Toggle Live AI or Built-in fallback mode"
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    aiMode === "live" && !fallbackActive
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-warning/50 bg-warning/15 text-warning"
                  }`}
                >
                  {aiMode === "live" && !fallbackActive ? "Live AI" : "Built-in fallback"}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground sm:text-xs">
                Ask in {langMeta.name} ({langMeta.bcp}) or Tanglish
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={muted ? "Unmute Kavi voice" : "Mute Kavi voice"}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (next) stopAllAudio();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border text-muted-foreground hover:text-foreground"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-full border hover:bg-muted"
                onClick={closePanel}
              >
                <svg
                  className="h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* 6-Language Selector Bar */}
          <div
            role="group"
            aria-label="Assistant language"
            className="mt-2.5 flex flex-wrap gap-1 rounded-xl border bg-background/50 p-1 text-[11px]"
          >
            {VOICE_LANGUAGES.map((l) => {
              const shortLabel = l.code === "en" ? "EN" : l.native;
              return (
                <button
                  key={l.code}
                  type="button"
                  aria-pressed={lang === l.code}
                  title={`${l.name} (${l.bcp})`}
                  onClick={() => handleLangChange(l.code)}
                  className={`rounded-lg px-2 py-1 font-medium transition-colors ${
                    lang === l.code
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span data-testid="kavi-voice-availability" className="truncate">
              {bestBrowserVoice
                ? `Device voice: ${bestBrowserVoice.name} (${langMeta.bcp})`
                : `No device voice for ${langMeta.name} (${langMeta.bcp}) · Gemini fallback`}
            </span>
            <button
              type="button"
              onClick={() => void handleRefreshVoices()}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Refresh voices
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/60 px-2.5 py-1.5 text-xs">
            <span className="text-muted-foreground">
              Scooter health:{" "}
              <strong className="text-foreground">
                {summary.faults} issue{summary.faults === 1 ? "" : "s"},{" "}
                {summary.warnings} check{summary.warnings === 1 ? "" : "s"}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              {summary.topProblem && (
                <button
                  type="button"
                  onClick={() => {
                    const topId = summary.topProblem!.id;
                    setSelectedPartId(topId);
                    const q =
                      lang === "ta"
                        ? `${PART_BY_ID[topId].name.ta} எப்படி இருக்கு?`
                        : `What is wrong with ${summary.topProblem!.name}?`;
                    setQuestion(q);
                    void askKavi(q, { mode: "part", selectedPart: topId });
                  }}
                  className="shrink-0 font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Check {summary.topProblem.name}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedPartId("");
                  const q = "Full scan across all 17 monitored parts";
                  setQuestion(q);
                  void askKavi(q, { mode: "scan", selectedPart: null });
                }}
                className="shrink-0 rounded-md border bg-card px-2 py-0.5 text-[11px] font-semibold hover:bg-muted"
              >
                Full scan
              </button>
            </div>
          </div>

          <div className="mt-2">
            <label htmlFor="kavi-part-select" className="sr-only">
              Selected scooter component
            </label>
            <select
              id="kavi-part-select"
              aria-label="Selected scooter component"
              value={selectedPartId}
              onChange={(e) => setSelectedPartId((e.target.value as PartId | "") || "")}
              className="w-full rounded-xl border bg-background px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Component: Auto-detect / Whole scooter (17 parts)</option>
              {PARTS.map((p) => {
                const st = condition[p.id];
                return (
                  <option key={p.id} value={p.id}>
                    {p.name[partsLang]} · {STATUS_WORD[st][partsLang]}
                  </option>
                );
              })}
            </select>
          </div>

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const nextQ = question.trim();
              if (!nextQ) return;
              setQuestion("");
              void askKavi(nextQ);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={QUESTION_PLACEHOLDER[lang]}
              aria-label="Ask Kavi a question"
              className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={!question.trim()}
              aria-label="Send question"
              className="inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {status === "loading" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>

          <div className="mt-2.5 flex gap-2">
            <button
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
              type="button"
              onClick={handleTalkClick}
            >
              {listening ? (
                <>
                  <MicOff className="h-4 w-4" /> Listening… Tap to stop
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" /> Talk to Kavi
                </>
              )}
            </button>
          </div>

          {status === "loading" && (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 rounded-xl border bg-background/60 p-3 text-xs text-muted-foreground"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              <span>Kavi is thinking...</span>
            </div>
          )}

          {status === "error" && (
            <div
              role="alert"
              className="mt-3 space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs"
            >
              <p className="font-medium text-destructive">{errorMessage}</p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void askKavi(lastQuestion, { forceLive: true })}
                  className="inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1 font-semibold hover:bg-muted"
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </button>
                {offlineFallbackReport && (
                  <button
                    type="button"
                    onClick={() => {
                      const safety = rideSafetyForUrgency(offlineFallbackReport.urgency, partsLang);
                      setFallbackActive(true);
                      setResponseSource("BUILT_IN_FALLBACK");
                      setResult({
                        part: offlineFallbackReport.id,
                        scope: "part",
                        whatIsWrong: offlineFallbackReport.issue,
                        why: offlineFallbackReport.cause,
                        whatToDo: offlineFallbackReport.action,
                        rideSafety: safety,
                        answer: [
                          offlineFallbackReport.issue,
                          offlineFallbackReport.cause,
                          offlineFallbackReport.action,
                          safety,
                        ]
                          .filter(Boolean)
                          .join(" "),
                      });
                      setStatus("success");
                      setErrorMessage(null);
                    }}
                    className="rounded-lg border bg-card px-2.5 py-1 font-semibold hover:bg-muted"
                  >
                    Use offline check
                  </button>
                )}
              </div>
            </div>
          )}

          {(status === "success" || status === "error") && result && (
            <div
              className="mt-3 rounded-xl border bg-background/70 p-3 text-sm"
              role="status"
              data-response-source={responseSource ?? undefined}
            >
              {lastQuestion && (
                <p
                  data-testid="kavi-user-question"
                  className="mb-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-foreground"
                >
                  <span className="font-bold text-primary">You:</span> {lastQuestion}
                </p>
              )}
              {matchedPartInfo && (
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">{matchedPartInfo.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      matchedPartInfo.status === "fault"
                        ? "bg-destructive/15 text-destructive"
                        : matchedPartInfo.status === "warn"
                          ? "bg-warning/15 text-warning"
                          : "bg-success/15 text-success"
                    }`}
                  >
                    {STATUS_WORD[matchedPartInfo.status][partsLang]} ·{" "}
                    {URGENCY_TEXT[matchedPartInfo.urgency][partsLang]}
                  </span>
                </div>
              )}
              {result.whatIsWrong ||
              result.why ||
              result.whatToDo ||
              result.rideSafety ? (
                <div className="space-y-2 text-xs leading-relaxed">
                  {resultMode === "question" &&
                    matchedPartInfo &&
                    (matchedPartInfo.status === "fault" || matchedPartInfo.urgency === "stop") && (
                      <div
                        data-testid="kavi-safety-warning"
                        className="rounded-lg border border-destructive/40 bg-destructive/15 px-2.5 py-1.5 text-xs font-medium text-destructive"
                      >
                        <p className="text-[10px] font-bold tracking-wider uppercase">
                          SAFETY WARNING
                        </p>
                        <p className="text-foreground">
                          {result.rideSafety ||
                            rideSafetyForUrgency(matchedPartInfo.urgency, partsLang)}
                        </p>
                      </div>
                    )}
                  {result.whatIsWrong && (
                    <div>
                      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        WHAT IS WRONG?
                      </p>
                      <p className="text-sm text-foreground">{result.whatIsWrong}</p>
                    </div>
                  )}
                  {result.why && (
                    <div>
                      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        WHY DOES IT MATTER?
                      </p>
                      <p className="text-sm text-foreground">{result.why}</p>
                    </div>
                  )}
                  {result.whatToDo && (
                    <div>
                      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        WHAT SHOULD THE RIDER DO?
                      </p>
                      <p className="text-sm text-foreground">{result.whatToDo}</p>
                    </div>
                  )}
                  {(result.rideSafety || matchedPartInfo || resultMode === "scan" || result.scope === "all") && (
                    <div>
                      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        RIDE SAFETY
                      </p>
                      <p className="text-sm text-foreground">
                        {result.rideSafety ||
                          (matchedPartInfo
                            ? rideSafetyForUrgency(matchedPartInfo.urgency, partsLang)
                            : buildScooterSummary(condition).overallRideSafety)}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {matchedPartInfo &&
                    (matchedPartInfo.status === "fault" || matchedPartInfo.urgency === "stop") && (
                      <div
                        data-testid="kavi-safety-warning"
                        className="rounded-lg border border-destructive/40 bg-destructive/15 px-2.5 py-1.5 text-xs font-medium text-destructive"
                      >
                        <p className="text-[10px] font-bold tracking-wider uppercase">
                          SAFETY WARNING
                        </p>
                        <p className="text-foreground">
                          {result.rideSafety ||
                            rideSafetyForUrgency(matchedPartInfo.urgency, partsLang)}
                        </p>
                      </div>
                    )}
                  <p className="leading-relaxed whitespace-pre-line">{result.answer}</p>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() =>
                    speaking
                      ? stopAllAudio()
                      : void playVoice(sanitizeForSpeech(result.answer), lang, {
                          refreshVoices: true,
                        })
                  }
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  {speaking ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" /> Stop voice
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" /> Play voice
                    </>
                  )}
                </button>
                <span className="truncate">
                  {voiceSource ?? `${langMeta.native} (${langMeta.bcp})`}
                </span>
              </div>
            </div>
          )}

          {voiceNote && (
            <div
              data-testid="kavi-voice-note"
              role="status"
              className="mt-2.5 space-y-2 rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs text-foreground"
            >
              <p>{voiceNote}</p>
              {result && voiceUnavailable && (
                <button
                  type="button"
                  onClick={() => void handleRefreshVoices()}
                  className="inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1 font-semibold hover:bg-muted"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry voice
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      )}
    </>
  );
}
