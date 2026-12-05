import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Fingerprint, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  authenticateWithBiometric,
  checkWebAuthnSupport,
  listDeviceBiometrics,
  registerDeviceBiometric,
  removeDeviceBiometric,
  type StoredBiometricCredential,
  type WebAuthnSupportInfo,
} from "@/lib/auth/webauthnClient";

interface FingerprintAuthCardProps {
  accessToken: string | null;
  biometricEnabled: boolean;
  onUpdated: () => Promise<void> | void;
}

export function FingerprintAuthCard({
  accessToken,
  biometricEnabled,
  onUpdated,
}: FingerprintAuthCardProps) {
  const [support, setSupport] = useState<WebAuthnSupportInfo | null>(null);
  const [credentials, setCredentials] = useState<StoredBiometricCredential[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    const sup = await checkWebAuthnSupport();
    setSupport(sup);

    if (accessToken) {
      const list = await listDeviceBiometrics(accessToken);
      if (list.error) {
        setCredentials([]);
      } else {
        setCredentials(list.credentials);
      }
    }
  }, [accessToken]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  async function handleEnrollFingerprint() {
    if (!accessToken) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const platformLabel =
        typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform)
          ? "Apple Touch ID / Face ID"
          : typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent)
            ? "Android Device Fingerprint"
            : "Windows Hello / Device Biometrics";

      const res = await registerDeviceBiometric(accessToken, platformLabel);
      if (!res.ok) {
        setErrorMsg(res.error || "Could not enroll device biometrics.");
        return;
      }
      setSuccessMsg("Device fingerprint credential registered and verified.");
      await loadState();
      await onUpdated();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyStepUp() {
    if (!accessToken) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await authenticateWithBiometric({ accessToken });
      if (!res.ok) {
        setErrorMsg(res.error || "Fingerprint verification failed.");
        return;
      }
      setSuccessMsg("Device fingerprint verified cryptographically.");
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveCredential(credentialId: string) {
    if (!accessToken) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await removeDeviceBiometric(accessToken, credentialId);
      if (!res.ok) {
        setErrorMsg(res.error || "Failed to remove biometric key.");
        return;
      }
      setSuccessMsg("Removed enrolled biometric key.");
      await loadState();
      await onUpdated();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-testid="fingerprint-auth-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Fingerprint className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Fingerprint &amp; Device Biometrics</h3>
            <p className="text-xs text-muted-foreground">
              {credentials.length > 0 || biometricEnabled
                ? `${credentials.length || 1} hardware authenticator linked via WebAuthn`
                : "Windows Hello, Touch ID, or mobile fingerprint sensor"}
            </p>
          </div>
        </div>
        {(credentials.length > 0 || biometricEnabled) && (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            Active
          </span>
        )}
      </div>

      {support && !support.supported && (
        <p className="mt-3 rounded-xl border bg-muted/50 p-2.5 text-xs text-muted-foreground">
          {support.reason}
        </p>
      )}

      {support?.supported && !support.platformAvailable && (
        <p className="mt-3 rounded-xl border bg-muted/50 p-2.5 text-xs text-muted-foreground">
          {support.reason}
        </p>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 space-y-1.5 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          {support?.inIframe && typeof window !== "undefined" && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline"
            >
              Open RideGuard in new tab
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {successMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {credentials.length > 0 && (
        <ul className="mt-3 space-y-2">
          {credentials.map((cred) => (
            <li
              key={cred.credentialId}
              className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{cred.deviceName}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">
                  Key {cred.credentialId.slice(0, 14)}…
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-[36px] text-muted-foreground hover:text-destructive"
                aria-label={`Remove ${cred.deviceName}`}
                disabled={busy}
                onClick={() => void handleRemoveCredential(cred.credentialId)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-[44px] flex-1"
          disabled={busy || !support?.supported}
          onClick={() => void handleEnrollFingerprint()}
        >
          <Fingerprint className="h-4 w-4" aria-hidden="true" />
          {busy ? "Waiting for device sensor…" : "Register Device Fingerprint"}
        </Button>

        {credentials.length > 0 && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={busy || !support?.supported}
            onClick={() => void handleVerifyStepUp()}
          >
            Verify Now
          </Button>
        )}
      </div>
    </div>
  );
}
