import { z } from "zod";
import { shareWithFamily } from "./familyAlerts";

const rideguardPayloadSchema = z.object({
  type: z.enum(["rideguard:family", "rideguard:book"]),
  part: z.string().trim().min(1).max(60),
  name: z.string().trim().max(100).optional().default(""),
  status: z.enum(["ok", "warn", "fault"]).optional().default("warn"),
  issue: z.string().trim().max(500).optional().default(""),
  action: z.string().trim().max(500).optional().default(""),
  urgency: z.enum(["ride", "soon", "stop"]),
});

export type RideguardBridgePayload = z.infer<typeof rideguardPayloadSchema>;

export function isTrustedOrigin(
  origin: string | undefined | null,
  expectedOrigin: string,
): boolean {
  if (!origin || !expectedOrigin) return false;
  if (origin === "null") return false;
  return origin === expectedOrigin;
}

export function parseRideguardMessage(data: unknown): RideguardBridgePayload | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  const parsed = rideguardPayloadSchema.safeParse(data);
  if (!parsed.success) {
    return null;
  }
  return parsed.data;
}

export interface RideguardMessageHandlerOptions {
  expectedOrigin: string;
  getIframeWindow?: () => Window | null | undefined;
  getCurrentWindow?: () => Window | null | undefined;
  onFamily?: (payload: RideguardBridgePayload) => void;
  onBook?: (payload: RideguardBridgePayload) => void;
}

export function createRideguardMessageHandler(options: RideguardMessageHandlerOptions) {
  return (event: MessageEvent): boolean => {
    if (!isTrustedOrigin(event.origin, options.expectedOrigin)) {
      return false;
    }

    const iframeWin = options.getIframeWindow?.();
    const currentWin = options.getCurrentWindow?.();
    if (event.source && iframeWin && event.source !== iframeWin && event.source !== currentWin) {
      return false;
    }

    const payload = parseRideguardMessage(event.data);
    if (!payload) {
      return false;
    }

    if (payload.type === "rideguard:family") {
      shareWithFamily([
        {
          part: payload.name || payload.part,
          issue: payload.issue,
          action: payload.action,
          urgency: payload.urgency,
        },
      ]);
      options.onFamily?.(payload);
      return true;
    }

    if (payload.type === "rideguard:book") {
      options.onBook?.(payload);
      return true;
    }

    return false;
  };
}
