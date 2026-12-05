import { createFileRoute } from "@tanstack/react-router";
import { Type } from "@google/genai";
import { z } from "zod";
import {
  formatGeminiError,
  getGeminiClient,
  hasGeminiApiKey,
  withGeminiTimeout,
} from "@/lib/gemini.server";
import { checkOrigin, extractJsonObject, json, limited, readJson } from "@/lib/kavi.server";
import { getSafeSupabaseAdmin, verifyBearerUser } from "@/lib/supabase/serverAuth.server";
import { isMissingProfileTableError } from "@/lib/supabase/profiles";

const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const faceRequestSchema = z.object({
  mode: z.enum(["enroll", "verify"]),
  imageDataUrl: z.string().min(200).max(950_000),
});

function parseImageDataUrl(url: string): { mimeType: string; base64: string } | null {
  const m = DATA_URL_RE.exec(url.trim());
  if (!m) return null;
  const ext = m[1] === "jpg" ? "jpeg" : m[1]!;
  return { mimeType: `image/${ext}`, base64: m[2]! };
}

interface DynamicFaceDb {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        maybeSingle: () => Promise<{
          data: { id: string; face_reference_image?: string | null } | null;
          error: { message?: string } | null;
        }>;
      };
    };
    upsert: (
      payload: Record<string, unknown>,
      opts?: { onConflict?: string },
    ) => Promise<{ error: { message?: string } | null }>;
  };
}

export const Route = createFileRoute("/api/auth/face/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const originDenied = checkOrigin(request);
        if (originDenied) return originDenied;

        if (limited(request, 20, "face-verify")) {
          return json(429, { error: "Too many camera verification requests. Wait a minute." });
        }

        const auth = await verifyBearerUser(request);
        if (!auth) {
          return json(401, { error: "Sign in first to enroll or verify camera Face ID." });
        }

        if (!hasGeminiApiKey()) {
          return json(503, {
            error:
              "GEMINI_API_KEY is required on the server for real camera face detection and comparison.",
          });
        }

        const parsed = faceRequestSchema.safeParse(await readJson(request, 1_100_000));
        if (!parsed.success) {
          return json(400, { error: "Invalid camera image payload." });
        }

        const liveImg = parseImageDataUrl(parsed.data.imageDataUrl);
        if (!liveImg) {
          return json(400, { error: "Unsupported camera image format. Capture JPEG or PNG." });
        }

        const dbClient = (getSafeSupabaseAdmin() ?? auth.supabase) as unknown as DynamicFaceDb;
        const ai = getGeminiClient();

        if (parsed.data.mode === "enroll") {
          try {
            const response = await withGeminiTimeout(
              ai.models.generateContent({
                model: "gemini-3.1-flash-lite",
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        text: "Inspect this webcam capture for rider biometric enrollment. Confirm whether there is exactly one clear, unobstructed, real live human face facing the camera (not blank, not a blank wall, not a screen/printed photo edge, not too dark to see facial features). Reply JSON only.",
                      },
                      { inlineData: { mimeType: liveImg.mimeType, data: liveImg.base64 } },
                    ],
                  },
                ],
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      validSingleLiveFace: { type: Type.BOOLEAN },
                      reason: { type: Type.STRING },
                    },
                    required: ["validSingleLiveFace", "reason"],
                  },
                },
              }),
              15_000,
              "Face enrollment vision check",
            );

            const verdict = extractJsonObject(response.text ?? "") as {
              validSingleLiveFace?: unknown;
              reason?: unknown;
            } | null;

            if (!verdict || verdict.validSingleLiveFace !== true) {
              return json(422, {
                verified: false,
                error:
                  typeof verdict?.reason === "string" && verdict.reason.trim()
                    ? verdict.reason.trim()
                    : "Could not detect a clear single live face. Look directly at the camera in good light.",
              });
            }

            const nowIso = new Date().toISOString();
            const { error: saveErr } = await dbClient.from("profiles").upsert(
              {
                id: auth.user.id,
                email: auth.user.email ?? "",
                face_reference_image: parsed.data.imageDataUrl,
                face_verified_at: nowIso,
                updated_at: nowIso,
              },
              { onConflict: "id" },
            );

            if (saveErr) {
              return json(503, {
                error: isMissingProfileTableError(saveErr.message)
                  ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
                  : saveErr.message || "Failed to store enrolled face reference.",
              });
            }

            return json(200, {
              verified: true,
              enrolled: true,
              verifiedAt: nowIso,
              reason:
                typeof verdict.reason === "string" && verdict.reason.trim()
                  ? verdict.reason.trim()
                  : "Live face enrolled and saved to your rider profile.",
            });
          } catch (err) {
            const formatted = formatGeminiError(err, "Face enrollment check failed");
            return json(formatted.status, { error: formatted.message });
          }
        }

        // mode === "verify"
        const { data: profileRow, error: fetchErr } = await dbClient
          .from("profiles")
          .select("id,face_reference_image")
          .eq("id", auth.user.id)
          .maybeSingle();

        if (fetchErr) {
          return json(503, {
            error: isMissingProfileTableError(fetchErr.message)
              ? "Supabase profiles table is not created yet. Run docs/supabase-schema.sql in your Supabase SQL editor."
              : fetchErr.message || "Failed to load enrolled face reference.",
          });
        }

        const enrolledRef = profileRow?.face_reference_image
          ? parseImageDataUrl(profileRow.face_reference_image)
          : null;

        if (!enrolledRef) {
          return json(404, {
            error: "No enrolled Face ID found for this rider. Capture and enroll your face first.",
          });
        }

        try {
          const response = await withGeminiTimeout(
            ai.models.generateContent({
              model: "gemini-3.1-flash-lite",
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: "Compare Image 1 (enrolled rider reference photo) and Image 2 (live camera capture). Determine whether Image 2 shows the SAME person as Image 1 and shows a real live face (not blank, covered, or a clearly different person). Be strict on identity mismatch. Reply JSON only.",
                    },
                    { inlineData: { mimeType: enrolledRef.mimeType, data: enrolledRef.base64 } },
                    { inlineData: { mimeType: liveImg.mimeType, data: liveImg.base64 } },
                  ],
                },
              ],
              config: {
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    samePerson: { type: Type.BOOLEAN },
                    liveFaceVisible: { type: Type.BOOLEAN },
                    confidence: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ["samePerson", "liveFaceVisible", "confidence", "reason"],
                },
              },
            }),
            15_000,
            "Face identity comparison",
          );

          const result = extractJsonObject(response.text ?? "") as {
            samePerson?: unknown;
            liveFaceVisible?: unknown;
            confidence?: unknown;
            reason?: unknown;
          } | null;

          const confidence =
            typeof result?.confidence === "number" && Number.isFinite(result.confidence)
              ? Math.max(0, Math.min(1, result.confidence))
              : 0;
          const verified =
            result?.samePerson === true && result?.liveFaceVisible === true && confidence >= 0.7;

          if (!verified) {
            return json(200, {
              verified: false,
              confidence,
              reason:
                typeof result?.reason === "string" && result.reason.trim()
                  ? result.reason.trim()
                  : "Live camera frame did not match your enrolled rider face.",
            });
          }

          const nowIso = new Date().toISOString();
          await dbClient.from("profiles").upsert(
            {
              id: auth.user.id,
              email: auth.user.email ?? "",
              face_verified_at: nowIso,
              updated_at: nowIso,
            },
            { onConflict: "id" },
          );

          return json(200, {
            verified: true,
            confidence,
            verifiedAt: nowIso,
            reason:
              typeof result?.reason === "string" && result.reason.trim()
                ? result.reason.trim()
                : "Camera face identity verified.",
          });
        } catch (err) {
          const formatted = formatGeminiError(err, "Face verification check failed");
          return json(formatted.status, { error: formatted.message });
        }
      },
    },
  },
});
