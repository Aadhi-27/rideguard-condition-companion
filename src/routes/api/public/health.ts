import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/kavi.server";

export const Route = createFileRoute("/api/public/health")({
  server: { handlers: { GET: async () => json(200, { ai: true, tts: true }) } },
});
