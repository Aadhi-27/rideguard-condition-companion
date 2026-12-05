import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw, ShieldAlert, ShieldCheck, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FaceVerificationCardProps {
  accessToken: string | null;
  faceEnrolled: boolean;
  faceVerifiedAt: string | null;
  onVerificationUpdated: () => Promise<void> | void;
}

interface FrameQualityResult {
  ok: boolean;
  reason?: string;
}

function checkCanvasFrameQuality(ctx: CanvasRenderingContext2D, width: number, height: number): FrameQualityResult {
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  let sum = 0;
  let sqSum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 16) {
    const lum = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    sum += lum;
    sqSum += lum * lum;
    count++;
  }
  if (count === 0) {
    return { ok: false, reason: "Camera returned an empty video frame." };
  }
  const mean = sum / count;
  const variance = sqSum / count - mean * mean;
  if (mean < 16) {
    return { ok: false, reason: "Camera image is too dark or covered. Improve lighting and uncover lens." };
  }
  if (variance < 18) {
    return { ok: false, reason: "Camera frame lacks facial detail. Position your face clearly in front of the lens." };
  }
  return { ok: true };
}

export function FaceVerificationCard({
  accessToken,
  faceEnrolled,
  faceVerifiedAt,
  onVerificationUpdated,
}: FaceVerificationCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [verifiedNow, setVerifiedNow] = useState(false);

  const stopCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  async function startCamera() {
    setErrorMsg(null);
    setResultMsg(null);
    setVerifiedNow(false);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Camera access (getUserMedia) is unavailable in this browser or requires HTTPS.");
      return;
    }

    setStartingCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
    } catch (err) {
      stopCamera();
      const domErr = err as { name?: string; message?: string };
      if (domErr?.name === "NotAllowedError" || domErr?.name === "PermissionDeniedError") {
        setErrorMsg("Camera permission was denied. Allow camera access in browser settings to verify your face.");
      } else if (domErr?.name === "NotFoundError") {
        setErrorMsg("No front-facing camera was found on this device.");
      } else {
        setErrorMsg(domErr?.message || "Could not open device camera.");
      }
    } finally {
      setStartingCamera(false);
    }
  }

  async function captureAndSubmit(mode: "enroll" | "verify") {
    if (!accessToken) {
      setErrorMsg("Sign in to your RideGuard account before running camera face verification.");
      return;
    }
    const video = videoRef.current;
    if (!video || !cameraActive || video.videoWidth === 0 || video.videoHeight === 0) {
      setErrorMsg("Start the camera and wait for the live video preview before capturing.");
      return;
    }

    setErrorMsg(null);
    setResultMsg(null);
    setSubmitting(true);

    try {
      const canvas = document.createElement("canvas");
      const targetWidth = 480;
      const targetHeight = Math.round((video.videoHeight / video.videoWidth) * targetWidth) || 360;
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setErrorMsg("Unable to process camera canvas frame.");
        return;
      }

      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
      const quality = checkCanvasFrameQuality(ctx, targetWidth, targetHeight);
      if (!quality.ok) {
        setErrorMsg(quality.reason || "Camera frame did not pass quality check.");
        return;
      }

      // Use native FaceDetector when supported by browser for early framing check.
      const maybeFaceDetector = (
        window as unknown as {
          FaceDetector?: new (opts?: { maxDetectedFaces?: number }) => {
            detect: (img: HTMLCanvasElement) => Promise<unknown[]>;
          };
        }
      ).FaceDetector;
      if (typeof maybeFaceDetector === "function") {
        try {
          const detector = new maybeFaceDetector({ maxDetectedFaces: 2 });
          const faces = await detector.detect(canvas);
          if (faces.length === 0) {
            setErrorMsg("No face detected in frame. Center your face inside the guide circle.");
            return;
          }
          if (faces.length > 1) {
            setErrorMsg("Multiple faces detected. Ensure only the rider is in front of the camera.");
            return;
          }
        } catch {
          // Proceed to server vision verification if browser FaceDetector fails cleanly
        }
      }

      const imageDataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setSnapshotUrl(imageDataUrl);

      const res = await fetch("/api/auth/face/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ mode, imageDataUrl }),
      });

      const data = (await res.json().catch(() => null)) as {
        verified?: boolean;
        enrolled?: boolean;
        confidence?: number;
        reason?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setVerifiedNow(false);
        setErrorMsg(data?.error || `Face verification request failed (HTTP ${res.status}).`);
        return;
      }

      if (!data?.verified) {
        setVerifiedNow(false);
        setErrorMsg(data?.reason || "Live face did not match your enrolled profile.");
        return;
      }

      setVerifiedNow(true);
      setResultMsg(
        data.reason ||
          (mode === "enroll"
            ? "Face reference enrolled and linked to your rider profile."
            : "Rider face identity verified."),
      );
      stopCamera();
      await onVerificationUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Camera verification error.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="face-verification-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Camera className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Camera Face Verification</h3>
            <p className="text-xs text-muted-foreground">
              {faceEnrolled
                ? faceVerifiedAt
                  ? "Face ID enrolled and verified"
                  : "Face ID enrolled"
                : "Enroll a live camera reference for rider identity verification"}
            </p>
          </div>
        </div>
        {verifiedNow || faceEnrolled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {verifiedNow ? "Verified" : "Enrolled"}
          </span>
        ) : null}
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border bg-muted/40">
        <div className="relative aspect-video w-full overflow-hidden bg-slate-950/90">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full -scale-x-100 object-cover ${cameraActive ? "block" : "hidden"}`}
          />
          {cameraActive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="h-36 w-28 rounded-full border-2 border-dashed border-primary/80 shadow-[0_0_0_999px_rgba(0,0,0,0.28)]" />
            </div>
          )}
          {!cameraActive && snapshotUrl && (
            <img
              src={snapshotUrl}
              alt="Last captured face verification frame"
              className="h-full w-full -scale-x-100 object-cover"
            />
          )}
          {!cameraActive && !snapshotUrl && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-slate-300">
              <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
              <span>Front camera stays off until you click Start Camera</span>
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {resultMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{resultMsg}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!cameraActive ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] flex-1"
            onClick={() => void startCamera()}
            disabled={startingCamera || submitting}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            {startingCamera ? "Opening camera…" : snapshotUrl ? "Retake with Camera" : "Start Camera"}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              className="min-h-[44px] flex-1"
              onClick={() => void captureAndSubmit(faceEnrolled ? "verify" : "enroll")}
              disabled={submitting}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {submitting
                ? "Verifying face…"
                : faceEnrolled
                  ? "Capture & Verify Face"
                  : "Capture & Enroll Face ID"}
            </Button>
            {faceEnrolled && (
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px]"
                onClick={() => void captureAndSubmit("enroll")}
                disabled={submitting}
                title="Update stored face reference photo"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Re-enroll
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              className="min-h-[44px]"
              onClick={stopCamera}
              disabled={submitting}
            >
              <VideoOff className="h-4 w-4" aria-hidden="true" />
              Stop
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
