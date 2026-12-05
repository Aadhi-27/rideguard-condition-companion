import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkOrigin, extractJsonObject, limited } from "@/lib/kavi.server";
import { SCOOTER_CONDITION_STORAGE_KEY } from "@/lib/scooter/parts";
import { Route as CamerasRoute } from "@/routes/cameras";
import { Route as FamilyRoute } from "@/routes/family";
import { Route as NearbyRoute } from "@/routes/nearby";
import { Route as SosRoute } from "@/routes/sos";
import { Route as TrackingRoute } from "@/routes/tracking";

function renderRoute(path: "/cameras" | "/tracking" | "/nearby" | "/sos" | "/family") {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Home</div> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/cameras",
      component: CamerasRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/tracking",
      component: TrackingRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/nearby",
      component: NearbyRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/sos",
      component: SosRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/family",
      component: FamilyRoute.options.component!,
    }),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient() },
  });

  const rendered = render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { router, ...rendered };
}

describe("Phase 1 integration: navigation, Kavi subpage assistant, and API security", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("removes broken /auth links and Lovable badges while preserving subpage navigation links", async () => {
    for (const path of ["/cameras", "/tracking", "/nearby", "/sos", "/family"] as const) {
      renderRoute(path);
      await waitFor(() => {
        expect(screen.getByRole("navigation", { name: "Primary sections" })).toBeInTheDocument();
      });

      const anchors = Array.from(document.querySelectorAll("a"));
      expect(anchors.some((a) => a.getAttribute("href") === "/auth")).toBe(false);
      expect(anchors.some((a) => a.getAttribute("href") === "/condition")).toBe(false);
      expect(document.getElementById("lovable-badge")).toBeNull();
      cleanup();
    }

    renderRoute("/family");
    expect(await screen.findByText(/Local device family safety mode|Sign in on Home to link your rider profile/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open Rider Home/i })).toHaveAttribute("href", "/");
    cleanup();

    renderRoute("/nearby");
    expect(await screen.findByText(/Sign in to see nearby riders/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign In on Home/i })).toHaveAttribute("href", "/");
  });

  it("wires Talk to Kavi with 17-part scooter health, EN/TA/Tanglish support, loading, error and retry states", async () => {
    window.localStorage.setItem(
      SCOOTER_CONDITION_STORAGE_KEY,
      JSON.stringify({ tyreRear: "fault", taillight: "fault" }),
    );

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Temporary AI failure" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "tyreRear",
            scope: "part",
            answer: "பின் டயர் பஞ்சர் ஆகியுள்ளது. உடனே சரி செய்யவும்.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array([82, 73, 70, 70]), { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-audio");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    class MockAudio {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
    }
    vi.stubGlobal("Audio", MockAudio);

    for (const path of ["/cameras", "/tracking", "/nearby", "/sos"] as const) {
      renderRoute(path);
      const trigger = await screen.findByRole("button", { name: "Open Kavi assistant" });
      fireEvent.click(trigger);
      expect(await screen.findByRole("dialog", { name: "Kavi assistant" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Talk to Kavi/i })).toBeInTheDocument();
      cleanup();
    }

    renderRoute("/tracking");
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));
    const dialog = await screen.findByRole("dialog", { name: "Kavi assistant" });
    expect(dialog).toHaveTextContent("2 issues");

    // Switch to Tamil and ask in Tanglish
    fireEvent.click(screen.getByRole("button", { name: "தமிழ்" }));
    const input = screen.getByLabelText("Ask Kavi a question");
    fireEvent.change(input, { target: { value: "pin tyre eppadi iruku?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    // First attempt returns 502 -> displays error + Retry button
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Temporary AI failure");
    const retryBtn = screen.getByRole("button", { name: /Retry/i });

    // Retry succeeds -> displays answer using 17-part report payload and invokes /api/public/tts
    fireEvent.click(retryBtn);
    await waitFor(() => {
      expect(screen.getByText(/பின் டயர் பஞ்சர் ஆகியுள்ளது/)).toBeInTheDocument();
    });

    const firstAskCall = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(firstAskCall.lang).toBe("Tamil");
    expect(firstAskCall.hint).toBe("tyreRear");
    expect(firstAskCall.reports).toHaveLength(17);
    expect(firstAskCall.reports.find((r: { id: string }) => r.id === "tyreRear")?.status).toBe(
      "fault",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/public/tts",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("validates request origins strictly and resists spoofable X-Forwarded-For rate-limit bypass", () => {
    const crossOriginReq = new Request("http://localhost:3000/api/public/ask", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(checkOrigin(crossOriginReq)?.status).toBe(403);

    const secFetchCrossSite = new Request("http://localhost:3000/api/public/tts", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(checkOrigin(secFetchCrossSite)?.status).toBe(403);

    const sameOriginReq = new Request("http://localhost:3000/api/public/ask", {
      method: "POST",
      headers: {
        origin: "https://ais-dev-preview.run.app",
        "x-forwarded-host": "ais-dev-preview.run.app",
        "x-forwarded-proto": "https",
      },
    });
    expect(checkOrigin(sameOriginReq)).toBeNull();

    // Rotating X-Forwarded-For headers must NOT bypass rate limits
    const scope = `test-scope-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      const req = new Request("http://localhost:3000/api/public/ask", {
        headers: {
          "user-agent": "VitestClient/1.0",
          "x-forwarded-for": `203.0.113.${i + 10}`,
          "cf-connecting-ip": `198.51.100.${i + 10}`,
        },
      });
      expect(limited(req, 3, scope)).toBe(false);
    }
    const fourthSpoofed = new Request("http://localhost:3000/api/public/ask", {
      headers: {
        "user-agent": "VitestClient/1.0",
        "x-forwarded-for": "1.2.3.4",
        "cf-connecting-ip": "5.6.7.8",
      },
    });
    expect(limited(fourthSpoofed, 3, scope)).toBe(true);
  });

  it("extracts JSON safely from fenced or noisy Gemini text", () => {
    expect(extractJsonObject('```json\n{"part":"battery","scope":"part","answer":"OK"}\n```')).toEqual(
      { part: "battery", scope: "part", answer: "OK" },
    );
    expect(extractJsonObject('Sure! {"part":"oil","scope":"part","answer":"Good"} Hope this helps')).toEqual(
      { part: "oil", scope: "part", answer: "Good" },
    );
    expect(extractJsonObject("not json at all")).toBeNull();
  });
});
