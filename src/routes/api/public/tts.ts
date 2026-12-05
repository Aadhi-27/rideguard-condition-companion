import { createFileRoute } from "@tanstack/react-router";
import {
  formatGeminiError,
  getGeminiClient,
  hasGeminiApiKey,
  isTransientGeminiError,
  withGeminiTimeout,
} from "@/lib/gemini.server";
import { cfg, checkOrigin, json, limited, pcmToWav, readJson, ttsSchema } from "@/lib/kavi.server";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const Route = createFileRoute("/api/public/tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;

        const c = cfg();
        if (limited(request, c.limit, "tts")) {
          return json(429, { error: "too many requests, wait a minute" });
        }
        if (!hasGeminiApiKey()) return json(503, { error: "GEMINI_API_KEY is not configured" });

        const raw = await readJson(request);
        const parsedBody = ttsSchema.safeParse(raw);
        if (!parsedBody.success) return json(400, { error: "bad request" });

        const { text } = parsedBody.data;
        const ai = getGeminiClient("v1beta");
        let lastError: unknown = null;

        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await withGeminiTimeout(
              ai.models.generateContent({
                model: "gemini-3.8-flash-lite-tts",
                contents: [{ role: "user", parts: [{ text }] }],
                config: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: c.ttsVoice },
                    },
                  },
                },
              }),
              20_000,
              "Gemini TTS request",
            );

            const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) {
              lastError = new Error("TTS returned no audio");
              if (attempt === 0) {
                await sleep(250);
                continue;
              }
              return json(502, { error: "TTS returned no audio" });
            }

            const decoded = new Uint8Array(Buffer.from(base64Audio, "base64"));
            const isRiff =
              decoded.length >= 4 &&
              String.fromCharCode(decoded[0], decoded[1], decoded[2], decoded[3]) === "RIFF";
            const audio = isRiff ? decoded : pcmToWav(decoded);

            return new Response(audio, {
              status: 200,
              headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
            });
          } catch (e) {
            lastError = e;
            console.warn("Gemini TTS request failed:", e instanceof Error ? e.message : e);
            if (attempt === 0 && isTransientGeminiError(e)) {
              await sleep(250);
              continue;
            }
            const formatted = formatGeminiError(e, "TTS request failed");
            return json(formatted.status, { error: formatted.message });
          }
        }

        const formatted = formatGeminiError(lastError, "TTS request failed");
        return json(formatted.status, { error: formatted.message });
      },
    },
  },
});

