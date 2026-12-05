import crypto from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RiderAccountSection } from "@/components/auth/RiderAccountSection";
import * as useAuthModule from "@/hooks/useAuth";
import type { AuthContextValue } from "@/hooks/useAuth";
import {
  coseKeyToSpkiPem,
  parseAuthenticatorData,
  verifyWebAuthnSignature,
} from "@/lib/auth/cbor.server";
import {
  consumeChallengeToken,
  issueChallengeToken,
  verifyClientDataJson,
  verifyRpIdHash,
} from "@/lib/auth/webauthn.server";
import { Route as FaceVerifyRoute } from "@/routes/api/auth/face/verify";
import { Route as IndexRoute } from "@/routes/index";

function createHomeRouter(initialEntry = "/") {
  const IndexComponent = IndexRoute.options.component!;
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = (path: string) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => <div>{path}</div>,
    });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/", component: IndexComponent }),
      stub("/tracking"),
      stub("/security"),
      stub("/cameras"),
      stub("/family"),
      stub("/nearby"),
      stub("/sos"),
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    context: { queryClient: new QueryClient() },
  });

  return router;
}

describe("Home Page, Rider Account, WebAuthn cryptography & Face verification API", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("hides 3D Kavi and other options before sign-in, then reveals them and opens 3D Kavi in full screen after sign-in", async () => {
    const baseAuth: AuthContextValue = {
      status: "unconfigured",
      configured: false,
      missingVars: ["VITE_SUPABASE_URL"],
      session: null,
      user: null,
      accessToken: null,
      profile: null,
      profileLoading: false,
      profileError: null,
      schemaMissing: false,
      signInWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      signUpWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      completeOtpTokenHash: vi.fn().mockResolvedValue({ ok: true }),
      signOut: vi.fn().mockResolvedValue(undefined),
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      updateProfile: vi.fn().mockResolvedValue({ ok: true }),
    };

    const spy = vi.spyOn(useAuthModule, "useAuth").mockReturnValue(baseAuth);

    const router = createHomeRouter("/");
    await router.load();

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: /Your scooter, guarded & explained/i }),
    ).toBeInTheDocument();

    // Before sign-in: 3D Kavi, bottom nav, and other route options must NOT be visible
    expect(screen.queryByRole("button", { name: /3D Kavi/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Open Full 3D & Kavi/i })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Primary sections" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Track/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Security/i })).toBeNull();
    expect(screen.queryByTitle("RideGuard Ask Kavi")).toBeNull();

    // In default unconfigured env, shows clear setup card instead of fake auth
    expect(screen.getByTestId("rider-account-unconfigured")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Connect Supabase Authentication/i }),
    ).toBeInTheDocument();

    // After sign-in: 3D Kavi and all other options become visible
    cleanup();
    spy.mockReturnValue({
      ...baseAuth,
      status: "authenticated",
      configured: true,
      missingVars: [],
      accessToken: "header.payload.sig",
      user: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        app_metadata: {},
        user_metadata: { full_name: "Karthik" },
        aud: "authenticated",
        created_at: new Date().toISOString(),
      },
      profile: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        full_name: "Karthik",
        phone: "+91 98765 43210",
        vehicle_model: "Activa 125",
        vehicle_number: "TN09AB1234",
        emergency_contact: "",
        nearby_sharing_enabled: false,
        biometric_enabled: false,
        face_enrolled: false,
        face_verified_at: null,
        updated_at: new Date().toISOString(),
      },
    });

    const authRouter = createHomeRouter("/");
    await authRouter.load();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={authRouter} />
      </QueryClientProvider>,
    );

    const homeBtn = await screen.findByRole("button", { name: /^Home$/i });
    const kavi3dBtn = screen.getByRole("button", { name: /3D Kavi/i });
    expect(homeBtn).toHaveAttribute("aria-pressed", "true");
    expect(kavi3dBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /Open Full 3D & Kavi/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Primary sections" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Track/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /Security/i }).length).toBeGreaterThanOrEqual(1);

    // Switch to 3D Kavi and verify full-screen view mounts
    fireEvent.click(kavi3dBtn);
    expect(screen.getByTestId("kavi-3d-fullscreen")).toBeInTheDocument();
    const iframe = screen.getByTitle("RideGuard Ask Kavi");
    expect(iframe).toHaveAttribute("src", "/rideguard/index.html");

    // Back to Home returns cleanly
    fireEvent.click(screen.getByRole("button", { name: /Back to Home/i }));
    expect(screen.queryByTestId("kavi-3d-fullscreen")).toBeNull();

    // Ensure no broken /auth links, external Lovable links, or leftover debug trace strips exist
    const anchors = Array.from(document.querySelectorAll("a"));
    expect(anchors.some((a) => a.getAttribute("href") === "/auth")).toBe(false);
    expect(anchors.some((a) => (a.getAttribute("href") || "").includes("lovable"))).toBe(false);
    expect(screen.queryByTestId("kavi-debug-trace")).toBeNull();
  });

  it("renders Sign In, Create Account, Fingerprint Auth, and Authenticated Biometric cards when configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ credentials: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const baseAuth: AuthContextValue = {
      status: "unauthenticated",
      configured: true,
      missingVars: [],
      session: null,
      user: null,
      accessToken: null,
      profile: null,
      profileLoading: false,
      profileError: null,
      schemaMissing: false,
      signInWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      signUpWithPassword: vi.fn().mockResolvedValue({ ok: true }),
      completeOtpTokenHash: vi.fn().mockResolvedValue({ ok: true }),
      signOut: vi.fn().mockResolvedValue(undefined),
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      updateProfile: vi.fn().mockResolvedValue({ ok: true }),
    };

    const spy = vi.spyOn(useAuthModule, "useAuth").mockReturnValue(baseAuth);

    const { rerender } = render(<RiderAccountSection />);

    expect(screen.getByRole("heading", { name: /Rider Sign In/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Email Address")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sign in with Fingerprint/i })).toBeInTheDocument();

    // Switch to Sign Up mode
    fireEvent.click(screen.getByRole("button", { name: /^Sign Up$/i }));
    expect(screen.getByLabelText("Full Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Scooter Model")).toBeInTheDocument();
    expect(screen.getByLabelText("Registration Number")).toBeInTheDocument();
    expect(screen.getByLabelText(/Emergency Contact/i)).toBeInTheDocument();

    // Authenticated state shows Rider Profile, WebAuthn Fingerprint card & Camera Face Verification card
    const signedInAuth: AuthContextValue = {
      ...baseAuth,
      status: "authenticated",
      accessToken: "header.payload.sig",
      user: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        app_metadata: {},
        user_metadata: { full_name: "Karthik" },
        aud: "authenticated",
        created_at: new Date().toISOString(),
      },
      profile: {
        id: "11111111-1111-1111-1111-111111111111",
        email: "karthik@rideguard.test",
        full_name: "Karthik",
        phone: "+91 98765 43210",
        vehicle_model: "Activa 125",
        vehicle_number: "TN09AB1234",
        emergency_contact: "Amma +91 98765 00001",
        nearby_sharing_enabled: false,
        biometric_enabled: false,
        face_enrolled: false,
        face_verified_at: null,
        updated_at: new Date().toISOString(),
      },
    };

    spy.mockReturnValue(signedInAuth);
    rerender(<RiderAccountSection />);

    expect(await screen.findByTestId("rider-profile-card")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Karthik" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Fingerprint & Device Biometrics/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Camera Face Verification/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start Camera/i })).toBeInTheDocument();
  });

  it("verifies real P-256 WebAuthn signatures and rejects tampered signatures, replays, and wrong origins", () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const xBytes = Buffer.from(jwk.x, "base64url");
    const yBytes = Buffer.from(jwk.y, "base64url");

    const coseKey = new Map<unknown, unknown>([
      [1, 2], // EC2
      [3, -7], // ES256
      [-1, 1], // P-256
      [-2, xBytes],
      [-3, yBytes],
    ]);

    const { spkiPem, algorithm } = coseKeyToSpkiPem(coseKey);
    expect(algorithm).toBe(-7);
    expect(spkiPem).toContain("BEGIN PUBLIC KEY");

    const issued = issueChallengeToken({
      action: "authenticate",
      userId: "user-123",
      email: "rider@example.com",
      rpId: "localhost",
      origin: "http://localhost:3000",
    });

    const consumed = consumeChallengeToken(issued.challengeToken, "authenticate");
    expect(consumed.challenge).toBe(issued.challenge);
    expect(consumed.email).toBe("rider@example.com");

    // Replay of the same challenge token must throw
    expect(() => consumeChallengeToken(issued.challengeToken, "authenticate")).toThrow(
      /already used/i,
    );

    const clientDataObj = {
      type: "webauthn.get",
      challenge: issued.challenge,
      origin: "http://localhost:3000",
    };
    const clientDataB64Url = Buffer.from(JSON.stringify(clientDataObj), "utf8").toString(
      "base64url",
    );

    const clientDataBytes = verifyClientDataJson({
      clientDataJSONB64Url: clientDataB64Url,
      expectedType: "webauthn.get",
      expectedChallenge: issued.challenge,
      expectedOrigin: "http://localhost:3000",
    });

    expect(() =>
      verifyClientDataJson({
        clientDataJSONB64Url: clientDataB64Url,
        expectedType: "webauthn.get",
        expectedChallenge: issued.challenge,
        expectedOrigin: "https://evil.example",
      }),
    ).toThrow(/origin mismatch/i);

    // Build real authenticatorData (rpIdHash + flags(UP|UV = 0x05) + signCount(1))
    const rpIdHash = crypto.createHash("sha256").update("localhost").digest();
    const flags = Buffer.from([0x05]);
    const signCount = Buffer.alloc(4);
    signCount.writeUInt32BE(1, 0);
    const authData = Buffer.concat([rpIdHash, flags, signCount]);

    const parsedAuth = parseAuthenticatorData(authData);
    expect(parsedAuth.userPresent).toBe(true);
    expect(parsedAuth.userVerified).toBe(true);
    expect(parsedAuth.signCount).toBe(1);
    verifyRpIdHash(parsedAuth.rpIdHash, "localhost");

    // Sign authenticatorData || sha256(clientDataJSON)
    const clientDataHash = crypto.createHash("sha256").update(clientDataBytes).digest();
    const signedData = Buffer.concat([authData, clientDataHash]);
    const signature = crypto.sign("sha256", signedData, privateKey);

    expect(
      verifyWebAuthnSignature({
        spkiPem,
        algorithm: -7,
        authenticatorData: authData,
        clientDataJSON: clientDataBytes,
        signature,
      }),
    ).toBe(true);

    // Flipping a byte in the signature must fail verification
    const tampered = Buffer.from(signature);
    tampered[0] = (tampered[0]! ^ 0xff) & 0xff;
    expect(
      verifyWebAuthnSignature({
        spkiPem,
        algorithm: -7,
        authenticatorData: authData,
        clientDataJSON: clientDataBytes,
        signature: tampered,
      }),
    ).toBe(false);
  });

  it("enforces origin and authentication checks on /api/auth/face/verify", async () => {
    const postHandler = (
      FaceVerifyRoute.options as unknown as {
        server: { handlers: { POST: (ctx: { request: Request }) => Promise<Response> } };
      }
    ).server.handlers.POST;

    const crossOriginReq = new Request("http://localhost:3000/api/auth/face/verify", {
      method: "POST",
      headers: { origin: "https://attacker.example", "content-type": "application/json" },
      body: JSON.stringify({ mode: "verify", imageDataUrl: "data:image/jpeg;base64,AAA" }),
    });
    const crossOriginRes = await postHandler({ request: crossOriginReq });
    expect(crossOriginRes.status).toBe(403);

    const unauthReq = new Request("http://localhost:3000/api/auth/face/verify", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ mode: "verify", imageDataUrl: "data:image/jpeg;base64,AAA" }),
    });
    const unauthRes = await postHandler({ request: unauthReq });
    expect(unauthRes.status).toBe(401);
  });
});
