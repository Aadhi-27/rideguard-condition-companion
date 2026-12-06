import { GoogleGenAI } from "@google/genai";

const SERVER_KEY_ENV_NAMES = [
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_GEMINI_API_KEY",
  "RIDEGUARD_GEMINI_API_KEY",
  "GEMINI_API_TOKEN",
] as const;

function normalizeKeyCandidate(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "";
  const unquoted = trimmed.replace(/^["']|["']$/g, "").trim();
  const normalized = unquoted
    .replace(/^(?:GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_GENERATIVE_AI_API_KEY|GOOGLE_GEMINI_API_KEY|RIDEGUARD_GEMINI_API_KEY|GEMINI_API_TOKEN)\s*=\s*/i, "")
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']|["']$/g, "")
    .trim();
  if (!normalized || /^(undefined|null|none|placeholder|your[_-]?api[_-]?key)$/i.test(normalized)) {
    return "";
  }
  return normalized;
}

function readApiKey(): string {
  for (const envName of SERVER_KEY_ENV_NAMES) {
    const candidate = normalizeKeyCandidate(process.env[envName]);
    if (candidate) return candidate;
  }
  return "";
}

export function hasGeminiApiKey(): boolean {
  return Boolean(readApiKey());
}

const cachedClients = new Map<string, { apiKey: string; client: GoogleGenAI }>();

export function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = readApiKey();
  if (!apiKey) {
    throw new Error(
      "Gemini API key is missing from the server environment (checked GEMINI_API_KEY and Settings > Secrets keys GOOGLE_API_KEY / RIDEGUARD_GEMINI_API_KEY).",
    );
  }
  const cacheKey = apiVersion ?? "default";
  const cached = cachedClients.get(cacheKey);
  if (!cached || cached.apiKey !== apiKey) {
    const client = new GoogleGenAI({
      apiKey,
      ...(apiVersion ? { apiVersion } : {}),
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedClients.set(cacheKey, { apiKey, client });
    return client;
  }
  return cached.client;
}

export function formatGeminiError(
  error: unknown,
  fallback: string,
): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return {
      status: 502,
      message: "Gemini API key is invalid. Please check your Gemini key in Settings > Secrets (e.g. GOOGLE_API_KEY).",
    };
  }
  if (raw.includes("PERMISSION_DENIED")) {
    return {
      status: 502,
      message:
        "Gemini API permission denied. Please check your Gemini key in Settings > Secrets (e.g. GOOGLE_API_KEY).",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini API quota exceeded. Please try again later or check your API key plan.",
    };
  }
  if (raw.includes("NOT_FOUND") || /\b404\b/.test(raw)) {
    return {
      status: 502,
      message: "Configured Gemini model is invalid or unavailable (404 NOT_FOUND).",
    };
  }
  if (raw.includes("INVALID_ARGUMENT") || /\b400\b/.test(raw)) {
    return {
      status: 502,
      message: "Gemini rejected the request configuration (400 INVALID_ARGUMENT).",
    };
  }
  if (raw.includes("UNAVAILABLE") || /\b503\b/.test(raw) || /high demand/i.test(raw)) {
    return {
      status: 503,
      message: "Gemini AI is temporarily busy (high demand). Please try again in a moment.",
    };
  }
  if (raw.includes("timed out") || raw.includes("DEADLINE_EXCEEDED")) {
    return {
      status: 504,
      message: "AI took too long to respond. Please try again.",
    };
  }
  const cleanDetail = raw.replace(/\s+/g, " ").trim().slice(0, 180);
  if (cleanDetail && !/AIza[0-9A-Za-z_-]+/.test(cleanDetail)) {
    return { status: 502, message: `${fallback}: ${cleanDetail}` };
  }
  return { status: 502, message: fallback };
}

export function isTransientGeminiError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  if (
    raw.includes("API_KEY_INVALID") ||
    raw.includes("API key not valid") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("RESOURCE_EXHAUSTED")
  ) {
    return false;
  }
  return /500|502|503|504|UNAVAILABLE|INTERNAL|DEADLINE_EXCEEDED|fetch failed|ECONNRESET|ETIMEDOUT|timed out|socket|network/i.test(
    raw,
  );
}

export async function withGeminiTimeout<T>(
  promise: Promise<T>,
  ms = 18_000,
  label = "Gemini request",
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

