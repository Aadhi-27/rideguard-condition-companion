import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Fingerprint,
  LogIn,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { authenticateWithBiometric, checkWebAuthnSupport } from "@/lib/auth/webauthnClient";
import { FaceVerificationCard } from "./FaceVerificationCard";
import { FingerprintAuthCard } from "./FingerprintAuthCard";

export function RiderAccountSection() {
  const {
    status,
    configured,
    missingVars,
    user,
    accessToken,
    profile,
    profileLoading,
    profileError,
    schemaMissing,
    signInWithPassword,
    signUpWithPassword,
    completeOtpTokenHash,
    signOut,
    updateProfile,
    refreshProfile,
  } = useAuth();

  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);

  // Editable profile fields when signed in
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editVehicleModel, setEditVehicleModel] = useState("");
  const [editVehicleNumber, setEditVehicleNumber] = useState("");
  const [editEmergency, setEditEmergency] = useState("");
  const [editNearbySharing, setEditNearbySharing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveNote, setProfileSaveNote] = useState<string | null>(null);

  useEffect(() => {
    void checkWebAuthnSupport().then((info) => {
      setWebAuthnSupported(info.supported);
    });
  }, []);

  useEffect(() => {
    if (profile) {
      setEditName(profile.full_name);
      setEditPhone(profile.phone);
      setEditVehicleModel(profile.vehicle_model);
      setEditVehicleNumber(profile.vehicle_number);
      setEditEmergency(profile.emergency_contact);
      setEditNearbySharing(profile.nearby_sharing_enabled);
    } else {
      setEditName("");
      setEditPhone("");
      setEditVehicleModel("");
      setEditVehicleNumber("");
      setEditEmergency("");
      setEditNearbySharing(false);
      setProfileSaveNote(null);
    }
  }, [profile]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (!email.trim() || !password) {
      setAuthError("Enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === "signin") {
        const res = await signInWithPassword(email, password);
        if (!res.ok) {
          setAuthError(res.error || "Sign in failed.");
          return;
        }
        setPassword("");
      } else {
        if (password.length < 6) {
          setAuthError("Password must be at least 6 characters.");
          return;
        }
        const res = await signUpWithPassword({
          email,
          password,
          fullName,
          phone,
          vehicleModel,
          vehicleNumber,
          emergencyContact,
        });
        if (!res.ok) {
          setAuthError(res.error || "Sign up failed.");
          return;
        }
        if (res.needsEmailConfirmation) {
          setAuthNotice(
            "Account created. Check your email inbox to confirm your address before signing in.",
          );
          setAuthMode("signin");
        }
        setPassword("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFingerprintSignIn() {
    setAuthError(null);
    setAuthNotice(null);
    if (!email.trim()) {
      setAuthError("Enter your account email above, then tap Sign in with Fingerprint.");
      return;
    }
    setBiometricBusy(true);
    try {
      const bioRes = await authenticateWithBiometric({ email });
      if (!bioRes.ok || !bioRes.tokenHash) {
        setAuthError(bioRes.error || "Fingerprint sign-in failed.");
        return;
      }
      const otpRes = await completeOtpTokenHash(bioRes.tokenHash);
      if (!otpRes.ok) {
        setAuthError(otpRes.error || "Biometric check succeeded, but session exchange failed.");
      }
    } finally {
      setBiometricBusy(false);
    }
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setProfileSaveNote(null);
    setAuthError(null);
    setSavingProfile(true);
    try {
      const res = await updateProfile({
        full_name: editName.trim(),
        phone: editPhone.trim(),
        vehicle_model: editVehicleModel.trim(),
        vehicle_number: editVehicleNumber.trim().toUpperCase(),
        emergency_contact: editEmergency.trim(),
        nearby_sharing_enabled: editNearbySharing,
      });
      if (!res.ok) {
        setAuthError(res.error || "Could not save profile.");
        return;
      }
      setProfileSaveNote("Rider profile saved and synced to your dashboard.");
    } finally {
      setSavingProfile(false);
    }
  }

  if (!configured || status === "unconfigured") {
    return (
      <section
        aria-label="Rider Account Setup"
        className="rounded-2xl border bg-card p-5 shadow-sm"
        data-testid="rider-account-unconfigured"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-foreground">Connect Supabase Authentication</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Rider sign-in, profile persistence, fingerprint credentials, and Face ID verification require your Supabase project credentials in environment variables:
            </p>
            <p className="font-mono text-[11px] text-foreground">
              Missing: {missingVars.length ? missingVars.join(", ") : "VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY"}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (status === "loading") {
    return (
      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">Restoring rider session…</p>
      </section>
    );
  }

  if (status === "authenticated" && user) {
    return (
      <section aria-label="Rider Profile and Security" className="space-y-4">
        {/* Authenticated Profile Card */}
        <div className="rounded-2xl border bg-card p-5 shadow-sm" data-testid="rider-profile-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                {(profile?.full_name || user.email || "RG").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">
                    {profile?.full_name || "RideGuard Rider"}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Signed In
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => void signOut()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </Button>
          </div>

          {profileLoading && !profile && (
            <div className="mt-3 rounded-xl border bg-muted/40 p-3 text-xs text-muted-foreground">
              Loading saved rider profile…
            </div>
          )}

          {profileError && (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-start justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground"
            >
              <div>
                <p className="font-semibold">{schemaMissing ? "Database table setup needed" : "Profile sync issue"}</p>
                <p className="mt-0.5 text-muted-foreground">{profileError}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={profileLoading}
                onClick={() => void refreshProfile()}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${profileLoading ? "animate-spin" : ""}`} aria-hidden="true" />
                Retry
              </Button>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              {authError}
            </div>
          )}

          {profileSaveNote && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileSaveNote}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleProfileSave(e)} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Rider Name</span>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setProfileSaveNote(null);
                  }}
                  placeholder="Karthik Subramanian"
                  className="min-h-[42px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Phone Number</span>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => {
                    setEditPhone(e.target.value);
                    setProfileSaveNote(null);
                  }}
                  placeholder="+91 98765 43210"
                  className="min-h-[42px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Scooter Model</span>
                <div className="relative">
                  <Bike
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={editVehicleModel}
                    onChange={(e) => {
                      setEditVehicleModel(e.target.value);
                      setProfileSaveNote(null);
                    }}
                    placeholder="125cc Scooter"
                    className="min-h-[42px] w-full rounded-xl border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Registration Plate</span>
                <input
                  type="text"
                  value={editVehicleNumber}
                  onChange={(e) => {
                    setEditVehicleNumber(e.target.value);
                    setProfileSaveNote(null);
                  }}
                  placeholder="TN 09 CD 4521"
                  className="min-h-[42px] w-full rounded-xl border bg-background px-3 text-sm uppercase outline-none focus:ring-2 focus:ring-primary"
                />
              </label>

              <label className="block space-y-1 text-xs sm:col-span-2">
                <span className="font-semibold text-foreground">Emergency Family Contact</span>
                <input
                  type="text"
                  value={editEmergency}
                  onChange={(e) => {
                    setEditEmergency(e.target.value);
                    setProfileSaveNote(null);
                  }}
                  placeholder="Priya (+91 98400 11223)"
                  className="min-h-[42px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
              </label>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border bg-muted/30 px-3 py-2 text-xs">
              <span>
                <strong className="block text-foreground">Show on Nearby Riders</strong>
                <span className="text-muted-foreground">
                  Allow signed-in RideGuard riders to see your scooter model on the Nearby tab.
                </span>
              </span>
              <input
                type="checkbox"
                checked={editNearbySharing}
                onChange={(e) => {
                  setEditNearbySharing(e.target.checked);
                  setProfileSaveNote(null);
                }}
                className="h-4 w-4 accent-primary"
              />
            </label>

            <Button
              type="submit"
              className="min-h-[44px] w-full sm:w-auto"
              disabled={savingProfile || profileLoading}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingProfile ? "Saving profile…" : "Save Rider Profile"}
            </Button>
          </form>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <FingerprintAuthCard
            accessToken={accessToken}
            biometricEnabled={Boolean(profile?.biometric_enabled)}
            onUpdated={refreshProfile}
          />
          <FaceVerificationCard
            accessToken={accessToken}
            faceEnrolled={Boolean(profile?.face_enrolled)}
            faceVerifiedAt={profile?.face_verified_at ?? null}
            onVerificationUpdated={refreshProfile}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Rider Sign In and Sign Up"
      className="rounded-2xl border bg-card p-5 shadow-sm"
      data-testid="rider-auth-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">
            {authMode === "signin" ? "Rider Sign In" : "Create Rider Account"}
          </h2>
          <p className="text-xs text-muted-foreground">
            Sync your scooter profile, enable hardware fingerprint sign-in, and verify identity via camera.
          </p>
        </div>
        <div className="inline-flex rounded-xl border bg-muted/50 p-1">
          <button
            type="button"
            aria-pressed={authMode === "signin"}
            onClick={() => {
              setAuthMode("signin");
              setAuthError(null);
            }}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              authMode === "signin"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            aria-pressed={authMode === "signup"}
            onClick={() => {
              setAuthMode("signup");
              setAuthError(null);
            }}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              authMode === "signup"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign Up
          </button>
        </div>
      </div>

      {authError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          {authError}
        </div>
      )}

      {authNotice && (
        <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
          {authNotice}
        </div>
      )}

      <form onSubmit={(e) => void handleAuthSubmit(e)} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-foreground">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rider@example.com"
              className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-foreground">Password</span>
            <input
              type="password"
              required
              autoComplete={authMode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
        </div>

        {authMode === "signup" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">Full Name</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Karthik Subramanian"
                className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">Phone (optional)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">Scooter Model</span>
              <input
                type="text"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                placeholder="125cc Scooter"
                className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">Registration Number</span>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="TN 09 CD 4521"
                className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm uppercase outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-foreground">Emergency Contact (optional)</span>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Family member name & number"
                className="min-h-[44px] w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="submit" className="min-h-[44px] flex-1" disabled={submitting || biometricBusy}>
            {authMode === "signin" ? (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Signing in…" : "Sign In"}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Creating account…" : "Create Account"}
              </>
            )}
          </Button>

          {authMode === "signin" && (
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              disabled={submitting || biometricBusy || !webAuthnSupported}
              onClick={() => void handleFingerprintSignIn()}
              title={
                webAuthnSupported
                  ? "Sign in using your registered fingerprint, Touch ID, or Windows Hello"
                  : "Hardware biometrics unavailable in this browser"
              }
            >
              <Fingerprint className="h-4 w-4" aria-hidden="true" />
              {biometricBusy ? "Verifying…" : "Sign in with Fingerprint"}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
