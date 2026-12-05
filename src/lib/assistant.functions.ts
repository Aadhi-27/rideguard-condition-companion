import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const item = z.object({
  name: z.string().max(60),
  status: z.enum(["ok", "warn", "fault"]),
  issue: z.string().max(200),
  cause: z.string().max(200),
  action: z.string().max(200),
  urgency: z.enum(["ride", "soon", "stop"]),
});

const input = z.object({
  lang: z.enum(["en", "ta"]),
  mode: z.enum(["part", "engine", "summary"]),
  question: z.string().max(300).optional(),
  items: z.array(item).min(1).max(20),
});

export type ExplainInput = z.infer<typeof input>;

const SYSTEM = `You are Kavi, the friendly voice helper inside the RideGuard scooter app.
The owner may not read well. Speak like a kind local mechanic to a first-time rider.
Rules:
- Use only the vehicle data given. Never invent readings or parts.
- Very simple words. No technical jargon, no numbers except tyre pressure or volts if given.
- "speech": at most 3 short sentences: what is wrong, why, what to do. For OK parts, one sentence saying it is fine.
- "line": at most 7 words, for a big screen label.
- mode "summary": list the worst problems first and say how urgent each is (ride / service soon / do not ride). Keep "speech" under 5 short sentences.
- mode "engine": talk about the engine and its small parts; explain only the ones with a problem.
- If language is "ta", answer in simple spoken Tamil (Tamil script, everyday words, English part names like டயர், பிரேக் are fine). If "en", simple Indian English.`;

export const explainCondition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }) => {
    try {
      const { ThinkingLevel, Type } = await import("@google/genai");
      const { getGeminiClient, hasGeminiApiKey } = await import("./gemini.server");
      if (!hasGeminiApiKey()) return { ok: false as const };
      const ai = getGeminiClient();
      const res = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Answer as JSON with keys "line" and "speech".\nlanguage: ${data.lang}\nmode: ${data.mode}\nowner asked: ${data.question ?? "(tapped a button)"}\nvehicle data (worst first):\n${JSON.stringify(data.items)}`,
        config: {
          systemInstruction: SYSTEM,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              line: { type: Type.STRING },
              speech: { type: Type.STRING },
            },
            required: ["line", "speech"],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const text = (res.text ?? "").trim();
      const parsed = JSON.parse(text) as { line?: unknown; speech?: unknown };
      if (typeof parsed.line !== "string" || typeof parsed.speech !== "string") {
        return { ok: false as const };
      }
      return {
        ok: true as const,
        line: parsed.line.slice(0, 80),
        speech: parsed.speech.slice(0, 900),
      };
    } catch (error) {
      console.error("explainCondition failed", error instanceof Error ? error.message : error);
      return { ok: false as const };
    }
  });
