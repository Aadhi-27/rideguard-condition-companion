import { createFileRoute } from "@tanstack/react-router";
import { generateSpeech, GatewayError } from "@lovable.dev/ai-gateway";
import { cfg, pcmToWav, json, limited, readJson } from "@/lib/kavi.server";

export const Route = createFileRoute("/api/public/tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const c = cfg();
        if (limited(request, c.limit)) return json(429, { error: "too many requests, wait a minute" });
        const body = await readJson(request);
        if (!body) return json(400, { error: "bad request" });
        const text = String(body["text"] || "").slice(0, 900);
        if (!text.trim()) return json(400, { error: "no text" });
        try {
          const r = await generateSpeech({
            model: "google/gemini-2.5-flash-tts",
            contents: [{ role: "user", parts: [{ text }] }],
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: c.ttsVoice } } } },
          });
          let audio = new Uint8Array(await (await r.blob()).arrayBuffer());
          const riff = String.fromCharCode(...audio.subarray(0, 4)) === "RIFF";
          if (!riff && !/mpeg|mp3|ogg|wav/i.test(r.contentType)) audio = pcmToWav(audio);
          const type = riff || !/mpeg|mp3|ogg/i.test(r.contentType) ? "audio/wav" : r.contentType;
          return new Response(audio, { status: 200, headers: { "Content-Type": type, "Cache-Control": "no-store" } });
        } catch (e) {
          console.warn("TTS request failed:", e instanceof GatewayError ? e.code : (e as Error).message);
          return json(502, { error: "TTS request failed" });
        }
      },
    },
  },
});
