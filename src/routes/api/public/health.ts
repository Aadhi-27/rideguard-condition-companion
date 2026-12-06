import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/kavi.server";
import { hasGeminiApiKey } from "@/lib/gemini.server";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const hasAi = hasGeminiApiKey();
        return json(200, {
          ai: hasAi,
          tts: hasAi,
          mode: hasAi ? "live" : "fallback",
          ...(hasAi
            ? {}
            : {
                message:
                  "GEMINI_API_KEY is not configured in server environment variables (you can also set GOOGLE_API_KEY or RIDEGUARD_GEMINI_API_KEY in Settings > Secrets). Built-in fallback answers will be used automatically.",
              }),
        });
      },
    },
  },
});
