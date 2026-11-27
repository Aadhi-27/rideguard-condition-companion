import { createFileRoute } from "@tanstack/react-router";
import { generateChatCompletion, GatewayError } from "@lovable.dev/ai-gateway";
import { SYSTEM, cfg, json, limited, readJson } from "@/lib/kavi.server";

export const Route = createFileRoute("/api/public/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const c = cfg();
        if (limited(request, c.limit)) return json(429, { error: "too many requests, wait a minute" });
        const body = await readJson(request);
        if (!body) return json(400, { error: "bad request" });
        const question = String(body["question"] || "").slice(0, 400);
        const lang = String(body["lang"] || "English").slice(0, 30);
        const reports = Array.isArray(body["reports"]) ? (body["reports"] as unknown[]).slice(0, 40) : [];
        const prompt = `Language for the answer: ${lang}\nOwner's question: ${question}\nLikely part (a hint, may be wrong): ${String(body["hint"] || "none")}\nScooter health report (JSON):\n${JSON.stringify(reports)}`;
        try {
          const r = await generateChatCompletion({
            model: "google/gemini-3.8-flash",
            messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.3,
            max_tokens: 2000, // 600 was cut off by the model's thinking; answer itself is still capped at 800 chars
          });
          const text = String(r.choices?.[0]?.message?.content ?? "");
          const out = JSON.parse(text.replace(/^```json\s*|```$/g, ""));
          return json(200, { part: String(out.part || "none"), scope: String(out.scope || "part"), answer: String(out.answer || "").slice(0, 800) });
        } catch (e) {
          console.warn("AI request failed:", e instanceof GatewayError ? `${e.code} ${e.message}` : (e as Error).message);
          return json(502, { error: "AI request failed" });
        }
      },
    },
  },
});
