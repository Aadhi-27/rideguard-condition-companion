import { createFileRoute } from "@tanstack/react-router";
import { ThinkingLevel, Type } from "@google/genai";
import {
  formatGeminiError,
  getGeminiClient,
  hasGeminiApiKey,
  isTransientGeminiError,
  withGeminiTimeout,
} from "@/lib/gemini.server";
import {
  SYSTEM,
  answerSchema,
  askSchema,
  cfg,
  checkOrigin,
  extractJsonObject,
  json,
  limited,
  readJson,
} from "@/lib/kavi.server";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const Route = createFileRoute("/api/public/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;

        const c = cfg();
        if (limited(request, c.limit, "ask")) {
          return json(429, { error: "too many requests, wait a minute" });
        }
        if (!hasGeminiApiKey()) return json(503, { error: "GEMINI_API_KEY is not configured" });

        const raw = await readJson(request);
        const parsedBody = askSchema.safeParse(raw);
        if (!parsedBody.success) return json(400, { error: "bad request" });

        const { question, lang, hint, mode, selectedPart, selectedComponent, scooterSummary, fullScan, history, reports } =
          parsedBody.data;
        const validReportIds = new Set(reports.map((r) => r.id));
        const reportById = new Map(reports.map((r) => [r.id, r]));
        const safeSelectedId =
          selectedPart && validReportIds.has(selectedPart)
            ? selectedPart
            : selectedComponent && validReportIds.has(selectedComponent.id)
              ? selectedComponent.id
              : null;
        const safeHint = safeSelectedId || (hint && validReportIds.has(hint) ? hint : null);
        const promptMode = mode || (safeSelectedId ? "part" : "question");

        const activeSelectedRecord =
          safeSelectedId
            ? selectedComponent && selectedComponent.id === safeSelectedId
              ? selectedComponent
              : reportById.get(safeSelectedId) ?? null
            : null;

        const computedSummary = scooterSummary ?? {
          totalParts: reports.length,
          okCount: reports.filter((r) => r.status === "ok").length,
          warningCount: reports.filter((r) => r.status === "warn").length,
          faultCount: reports.filter((r) => r.status === "fault").length,
          okParts: reports.filter((r) => r.status === "ok").map((r) => r.name),
          warningParts: reports.filter((r) => r.status === "warn").map((r) => r.name),
          faultParts: reports.filter((r) => r.status === "fault").map((r) => r.name),
        };

        const compactReports = reports.map((r) => ({
          id: r.id,
          name: r.name,
          status: r.status,
          urgency: r.urgency,
          issue: r.issue,
          cause: r.cause,
          action: r.action,
        }));

        const prompt = [
          `Language for the answer: ${lang}`,
          `Request mode: ${promptMode}`,
          `Selected scooter component ID: ${safeSelectedId || "none"}`,
          `Selected component full health data (JSON): ${activeSelectedRecord ? JSON.stringify(activeSelectedRecord) : "none"}`,
          `Likely target part hint: ${safeHint || "none"}`,
          `Scooter-wide health summary (JSON): ${JSON.stringify(computedSummary)}`,
          ...(promptMode === "scan" && fullScan
            ? [`Full scan summary across all 17 parts (JSON): ${JSON.stringify(fullScan)}`]
            : []),
          ...(history?.length
            ? [
                "Recent conversation history (oldest to newest):",
                ...history.map(
                  (h, idx) =>
                    `${idx + 1}. ${h.role === "user" ? "Rider" : "Kavi"}${h.partId ? ` [part:${h.partId}]` : ""}: ${h.text}`,
                ),
              ]
            : []),
          `Owner's question: ${question}`,
          `All 17 monitored parts telemetry (JSON):`,
          JSON.stringify(compactReports),
        ].join("\n");

        const ai = getGeminiClient();
        let lastError: unknown = null;
        const attempts: Array<{ model: string; timeoutMs: number; thinkingLevel?: ThinkingLevel }> = [
          { model: "gemini-3.1-flash-lite", timeoutMs: 9_000, thinkingLevel: ThinkingLevel.MINIMAL },
          { model: "gemini-4-hydrogen", timeoutMs: 9_000, thinkingLevel: ThinkingLevel.LOW },
          { model: "gemini-3.1-flash-lite", timeoutMs: 7_000, thinkingLevel: ThinkingLevel.MINIMAL },
        ];

        const unwrapResponseObject = (rawObj: unknown): Record<string, unknown> | null => {
          const first = Array.isArray(rawObj) ? rawObj[0] : rawObj;
          if (!first || typeof first !== "object") return null;
          const rec = first as Record<string, unknown>;
          if (
            typeof rec["answer"] !== "string" &&
            rec["data"] &&
            typeof rec["data"] === "object" &&
            !Array.isArray(rec["data"])
          ) {
            return rec["data"] as Record<string, unknown>;
          }
          return rec;
        };

        const cleanText = (v: unknown, max = 380) =>
          String(v || "")
            .replace(/\*\*+/g, "")
            .replace(
              /^\s*(?:WHAT IS WRONG\??|WHY DOES IT MATTER\??|WHY\??|WHAT SHOULD THE RIDER DO\??|WHAT TO DO\??|RIDE SAFETY)\s*[:?-]\s*/gim,
              "",
            )
            .trim()
            .slice(0, max);

        for (let attempt = 0; attempt < attempts.length; attempt++) {
          const { model, timeoutMs, thinkingLevel } = attempts[attempt]!;
          try {
            const response = await withGeminiTimeout(
              ai.models.generateContent({
                model,
                contents: prompt,
                config: {
                  systemInstruction: SYSTEM,
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      part: { type: Type.STRING },
                      scope: { type: Type.STRING, enum: ["part", "engine", "all", "none"] },
                      whatIsWrong: { type: Type.STRING },
                      why: { type: Type.STRING },
                      whatToDo: { type: Type.STRING },
                      rideSafety: { type: Type.STRING },
                      answer: { type: Type.STRING },
                    },
                    required: [
                      "part",
                      "scope",
                      "whatIsWrong",
                      "why",
                      "whatToDo",
                      "rideSafety",
                      "answer",
                    ],
                  },
                  ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
                },
              }),
              timeoutMs,
              `Gemini ask (${model})`,
            );

            const text = (response.text ?? "").trim();
            let out = unwrapResponseObject(extractJsonObject(text));

            if (!out && attempt === attempts.length - 1 && text && !/^[\s`]*[{[]/.test(text)) {
              const fallbackPlain = cleanText(text, 1200);
              if (fallbackPlain) {
                out = {
                  part: safeSelectedId || safeHint || "none",
                  scope: promptMode === "scan" ? "all" : safeSelectedId ? "part" : "none",
                  whatIsWrong: "",
                  why: "",
                  whatToDo: "",
                  rideSafety: "",
                  answer: fallbackPlain,
                };
              }
            }

            if (!out) {
              lastError = new Error("AI returned an invalid response format");
              if (attempt < attempts.length - 1) {
                await sleep(120);
                continue;
              }
              return json(502, { error: "AI returned an invalid response format" });
            }

            const rawPart = String(out["part"] || "none").trim();
            const rawScope = String(out["scope"] || "part").trim();
            const normalizedScope =
              promptMode === "scan"
                ? "all"
                : rawScope === "part" || rawScope === "engine" || rawScope === "all" || rawScope === "none"
                  ? rawScope
                  : "part";
            const isGeneralOrOffTopic =
              promptMode === "question" && rawPart === "none" && normalizedScope === "none";
            const normalizedPart =
              promptMode === "part" && safeSelectedId
                ? safeSelectedId
                : isGeneralOrOffTopic
                  ? "none"
                  : safeSelectedId && (rawPart === "none" || !validReportIds.has(rawPart))
                    ? safeSelectedId
                    : rawPart === "none" || validReportIds.has(rawPart)
                      ? rawPart
                      : safeHint || "none";

            const whatIsWrong = cleanText(out["whatIsWrong"]);
            const why = cleanText(out["why"]);
            const whatToDo = cleanText(out["whatToDo"]);
            const rideSafety = cleanText(out["rideSafety"], 300);
            const combinedFromSections = [whatIsWrong, why, whatToDo, rideSafety]
              .filter(Boolean)
              .join(" ")
              .trim();
            const answer = (cleanText(out["answer"], 1200) || combinedFromSections).slice(0, 1200);

            if (!answer) {
              lastError = new Error("AI returned an empty answer");
              if (attempt < attempts.length - 1) {
                await sleep(120);
                continue;
              }
              return json(502, { error: "AI returned an empty answer" });
            }

            const parsedOut = answerSchema.safeParse({
              part: normalizedPart,
              scope: normalizedScope,
              ...(whatIsWrong ? { whatIsWrong } : {}),
              ...(why ? { why } : {}),
              ...(whatToDo ? { whatToDo } : {}),
              ...(rideSafety ? { rideSafety } : {}),
              answer,
            });
            if (!parsedOut.success) {
              lastError = new Error("AI returned an invalid response format");
              if (attempt < attempts.length - 1) {
                await sleep(120);
                continue;
              }
              return json(502, { error: "AI returned an invalid response format" });
            }
            return json(200, parsedOut.data);
          } catch (e) {
            lastError = e;
            const errMsg = e instanceof Error ? e.message : String(e);
            console.warn(`Gemini ask (${model}) failed:`, errMsg);
            if (
              attempt < attempts.length - 1 &&
              (isTransientGeminiError(e) || /NOT_FOUND|404/i.test(errMsg))
            ) {
              await sleep(120);
              continue;
            }
            const formatted = formatGeminiError(e, "AI request failed");
            return json(formatted.status, { error: formatted.message });
          }
        }

        const formatted = formatGeminiError(lastError, "AI request failed");
        return json(formatted.status, { error: formatted.message });
      },
    },
  },
});

