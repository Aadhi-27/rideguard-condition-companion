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
import { answerSchema, askSchema } from "@/lib/kavi.server";
import { Route as SecurityRoute } from "@/routes/security";
// @ts-expect-error WonderSnap plain JS modules under public/rideguard/src
import { RideAssistant, normalizeAiPayload } from "../../public/rideguard/src/ride/assistant.js";
// @ts-expect-error WonderSnap plain JS module under public/rideguard/src/ride/health.js
import { PARTS } from "../../public/rideguard/src/ride/health.js";

function setupWonderSnapDom() {
  document.body.innerHTML = `
    <section id="rgBar" class="rg-bar glass">
      <button id="rgMic" class="rg-mic" type="button"></button>
      <input id="rgInput" type="text" placeholder="Ask..." />
      <button id="rgAsk" class="rg-ask" type="button">Ask</button>
      <button id="rgScan" class="rg-scan" type="button">🔍 Full scan</button>
      <select id="rgLang"></select>
      <span id="rgAi" class="rg-ai" data-mode="live">Live AI</span>
      <button id="rgGear" class="rg-gear" type="button">⚙</button>
    </section>
    <section id="rgDemo" class="rg-demo glass" hidden></section>
    <section id="rgCard" class="rg-card glass" hidden>
      <div class="rg-head">
        <i id="rgSwatch" class="swatch"></i>
        <span id="rgName" class="rg-name"></span>
        <button id="rgClose" type="button">✕</button>
      </div>
      <div class="rg-tags">
        <span id="rgBadge" class="rg-badge"></span>
        <span id="rgUrg" class="rg-urg"></span>
      </div>
      <div id="rgBody" class="rg-body"></div>
      <div id="rgNote" class="rg-note" hidden></div>
      <div class="rg-actions">
        <button id="rgSpeak" type="button">🔊</button>
        <button id="rgRetryVoice" hidden type="button">🔄 Retry voice</button>
        <span id="rgActions">
          <button id="rgFamily" type="button">👪 Tell family</button>
          <button id="rgBook" type="button">🔧 Book service</button>
        </span>
      </div>
    </section>
  `;

  const tint = new Float32Array(PARTS.length * 3);
  const appMock = {
    sel: -1,
    pulled: false,
    manualExplode: 0,
    uploaded: 0,
    ctl: { state: { index: 0, targetDirty: false, state: "formed" } },
    model: {
      def: { category: "RideGuard" },
      labels: PARTS.map((p: { label: string }) => ({ label: p.label, color: [0.3, 1, 0.5], info: "" })),
      pick: new Int16Array(PARTS.length).map((_, i) => i),
      tint,
    },
    renderer: { setTint: vi.fn() },
    selectModel: vi.fn(),
    deselect: vi.fn(() => {
      appMock.sel = -1;
    }),
    toast: vi.fn(),
  };

  return appMock;
}

function renderSecurityWithKavi() {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Home</div> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/security",
      component: SecurityRoute.options.component!,
    }),
    createRoute({ getParentRoute: () => rootRoute, path: "/tracking", component: () => <div>Tracking</div> }),
    createRoute({ getParentRoute: () => rootRoute, path: "/cameras", component: () => <div>Cameras</div> }),
    createRoute({ getParentRoute: () => rootRoute, path: "/family", component: () => <div>Family</div> }),
    createRoute({ getParentRoute: () => rootRoute, path: "/nearby", component: () => <div>Nearby</div> }),
    createRoute({ getParentRoute: () => rootRoute, path: "/sos", component: () => <div>SOS</div> }),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/security"] }),
    context: { queryClient: new QueryClient() },
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("Live LLM primary mode with structured sections & automatic built-in fallback", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    // Provide a lightweight English-India browser speech synthesis voice so speakNow completes cleanly
    const mockVoice = {
      name: "Microsoft Ravi - English (India)",
      lang: "en-IN",
      localService: true,
      default: true,
      voiceURI: "ravi",
    } as SpeechSynthesisVoice;
    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        getVoices: vi.fn(() => [mockVoice]),
        cancel: vi.fn(),
        speak: vi.fn((u: MockUtterance) => {
          window.setTimeout(() => u.onend?.(), 0);
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("defaults WonderSnap to Live AI on load, displays status cleanly, and allows switching in gear settings", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);

    // Before/at load, defaults to Live AI (never "built-in answers")
    const statusPill = document.getElementById("rgAi")!;
    expect(statusPill.textContent).toBe("Live AI");
    expect(statusPill.dataset["mode"]).toBe("live");
    expect(rg.aiMode).toBe("live");

    await rg.healthPromise;
    expect(statusPill.textContent).toBe("Live AI");

    // Open gear settings and verify Live AI is active by default + 17 sensors preserved
    fireEvent.click(document.getElementById("rgGear")!);
    const demoBox = document.getElementById("rgDemo")!;
    expect(demoBox.hidden).toBe(false);
    expect(demoBox.querySelector('[data-ai-mode="live"]')?.classList.contains("active")).toBe(true);
    expect(demoBox.querySelectorAll('[data-id]')).toHaveLength(17);

    // Manually switch to Built-in fallback and back to Live AI
    fireEvent.click(demoBox.querySelector('[data-ai-mode="builtin"]')!);
    expect(statusPill.textContent).toBe("Built-in fallback");
    expect(statusPill.dataset["mode"]).toBe("fallback");

    fireEvent.click(demoBox.querySelector('[data-ai-mode="live"]')!);
    await rg.healthPromise;
    expect(statusPill.textContent).toBe("Live AI");
  });

  it("wires multilingual questions, 17-part picks, and Full scan to live /api/public/ask with WHAT IS WRONG / WHY / WHAT TO DO sections", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        const body = JSON.parse(String(init?.body));
        if (body.mode === "part") {
          return new Response(
            JSON.stringify({
              part: body.selectedPart,
              scope: "part",
              whatIsWrong: "Rear tyre pressure is low at 24 psi.",
              why: "Air slowly leaked from the valve or tread over time.",
              whatToDo: "Top up to 32 psi today; avoid high speed until refilled.",
              answer:
                "Rear tyre pressure is low at 24 psi. Air slowly leaked from the valve over time. Top up to 32 psi today.",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (body.mode === "scan") {
          return new Response(
            JSON.stringify({
              part: "taillight",
              scope: "all",
              whatIsWrong: "Tail light bulb has failed and 3 parts need service soon.",
              why: "Rear bulb failed while rear tyre, spark plug, and air filter show wear.",
              whatToDo: "Do not ride at night until tail light is replaced; book service soon.",
              answer:
                "Tail light bulb has failed and 3 parts need service soon. Do not ride at night until tail light is replaced.",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            part: "tyreRear",
            scope: "part",
            whatIsWrong: "వెనుక టైర్‌లో గాలి తక్కువగా ఉంది.",
            why: "కాలక్రమేణా గాలి తగ్గింది.",
            whatToDo: "ఈరోజే 32 psi గాలి నింపండి; నెమ్మదిగా నడపండి.",
            answer: "వెనుక టైర్‌లో గాలి తక్కువగా ఉంది. ఈరోజే గాలి నింపండి.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    // 1) Click one of the 17 parts on the 3D scooter (tyreRear index 5)
    const rearTyreIdx = PARTS.findIndex((p: { id: string }) => p.id === "tyreRear");
    expect(rg.handlesPick(rearTyreIdx)).toBe(true);

    await waitFor(() => {
      const bodyText = document.getElementById("rgBody")?.textContent || "";
      expect(bodyText).toContain("WHAT IS WRONG?");
      expect(bodyText).toContain("WHY DOES IT MATTER?");
      expect(bodyText).toContain("WHAT SHOULD THE RIDER DO?");
      expect(bodyText).toContain("Rear tyre pressure is low at 24 psi.");
    });

    // Verify /api/public/ask was called with mode:"part", selectedPart:"tyreRear", and 17 reports
    const partAskCall = fetchMock.mock.calls.find(
      ([u, i]) => u === "/api/public/ask" && JSON.parse(String(i?.body)).mode === "part",
    );
    expect(partAskCall).toBeDefined();
    expect(JSON.parse(String(partAskCall![1]?.body)).selectedPart).toBe("tyreRear");
    expect(JSON.parse(String(partAskCall![1]?.body)).reports).toHaveLength(17);

      // Verify 🔊 voice readout text uses the spoken answer cleanly
      expect(rg.textFor("tyreRear")).toContain("Rear tyre pressure is low at 24 psi.");

      // Verify all 4 required diagnostic sections render
      expect(document.getElementById("rgBody")?.textContent).toContain("RIDE SAFETY");

      // 2) Full scan button triggers live /api/public/ask with mode:"scan" & fullScan breakdown
      fireEvent.click(document.getElementById("rgScan")!);
      await waitFor(() => {
        const bodyText = document.getElementById("rgBody")?.textContent || "";
        expect(bodyText).toContain("Tail light bulb has failed");
        expect(bodyText).toContain("Do not ride at night");
      });
      expect(app.manualExplode).toBe(1);

      const scanCall = fetchMock.mock.calls.find(
        ([u, i]) => u === "/api/public/ask" && JSON.parse(String(i?.body)).mode === "scan",
      );
      expect(scanCall).toBeDefined();
      const scanBody = JSON.parse(String(scanCall![1]?.body));
      expect(scanBody.fullScan).toMatchObject({
        okParts: expect.any(Array),
        warningParts: expect.arrayContaining(["Rear tyre", "Spark plug", "Air filter"]),
        faultParts: expect.arrayContaining(["Tail light"]),
        recommendedRideSafety: expect.any(String),
      });
      expect(scanBody.fullScan.okParts).toHaveLength(13);
      expect(scanBody.fullScan.highestPriorityIssues).toHaveLength(4);

      // 3) Natural-language question in Telugu (తెలుగు)
      const sel = document.getElementById("rgLang") as HTMLSelectElement;
      fireEvent.change(sel, { target: { value: "te" } });
      const input = document.getElementById("rgInput") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "టైర్ ఎలా ఉంది?" } });
      fireEvent.click(document.getElementById("rgAsk")!);

      await waitFor(() => {
        const bodyText = document.getElementById("rgBody")?.textContent || "";
        expect(bodyText).toContain("వెనుక టైర్‌లో గాలి తక్కువగా ఉంది");
      });
  });

  it("supports selecting all 17 parts individually, preserves selected part on follow-up questions, and updates context when switching parts", async () => {
    interface AskPayloadBody {
      question?: string;
      selectedPart?: string | null;
      selectedComponent?: { id: string; name: string; status: string; severity?: string; rideSafety?: string } | null;
      scooterSummary?: { totalParts: number; okCount: number; warningCount: number; faultCount: number };
    }
    const askBodies: AskPayloadBody[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        const body = JSON.parse(String(init?.body)) as AskPayloadBody;
        askBodies.push(body);
        const comp = body.selectedComponent ?? null;
        return new Response(
          JSON.stringify({
            part: comp?.id ?? "none",
            scope: "part",
            whatIsWrong: `${comp?.name ?? "Part"} status is ${comp?.status ?? "ok"}.`,
            why: "Verified from live scooter telemetry.",
            whatToDo: "Follow standard inspection schedule.",
            rideSafety: comp?.status === "fault" ? "Do not ride until repaired." : "Safe to ride.",
            answer: `${comp?.name ?? "Part"} status is ${comp?.status ?? "ok"}. Verified from telemetry. Safe to ride.`,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    // 1) Verify every single one of the 17 parts can be picked and passes complete selectedComponent context
    expect(PARTS).toHaveLength(17);
    for (let i = 0; i < PARTS.length; i++) {
      const p = PARTS[i] as { id: string; label: string };
      expect(rg.handlesPick(i)).toBe(true);
      await waitFor(() => {
        expect(document.getElementById("rgName")?.textContent).toBe(p.label);
        const bodyText = document.getElementById("rgBody")?.textContent || "";
        expect(bodyText).toContain("WHAT IS WRONG?");
        expect(bodyText).toContain("WHY DOES IT MATTER?");
        expect(bodyText).toContain("WHAT SHOULD THE RIDER DO?");
        expect(bodyText).toContain("RIDE SAFETY");
      });
      const lastBody = askBodies[askBodies.length - 1];
      expect(lastBody.selectedPart).toBe(p.id);
      expect(lastBody.selectedComponent).toMatchObject({
        id: p.id,
        name: p.label,
        severity: expect.stringMatching(/normal|medium|high/),
        rideSafety: expect.any(String),
      });
      expect(lastBody.scooterSummary).toMatchObject({
        totalParts: 17,
        okCount: 13,
        warningCount: 3,
        faultCount: 1,
      });
    }

    // 2) Select Front brake (healthy "ok" part), then ask a follow-up question WITHOUT naming the part
    const frontBrakeIdx = PARTS.findIndex((p: { id: string }) => p.id === "brakeFront");
    rg.handlesPick(frontBrakeIdx);
    await waitFor(() => {
      expect(rg.current).toBe("brakeFront");
      expect(document.getElementById("rgBody")?.textContent).toContain("Front brake status is ok");
    });

    const input = document.getElementById("rgInput") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "is this safe to ride?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    await waitFor(() => {
      const last = askBodies[askBodies.length - 1];
      expect(last.question).toBe("is this safe to ride?");
      expect(last.selectedPart).toBe("brakeFront");
      expect((last.selectedComponent as { id: string }).id).toBe("brakeFront");
    });
    expect(rg.current).toBe("brakeFront");

    // 3) Switch selected part to Engine oil and ask another follow-up question
    const oilIdx = PARTS.findIndex((p: { id: string }) => p.id === "oil");
    rg.handlesPick(oilIdx);
    await waitFor(() => {
      expect(rg.current).toBe("oil");
    });

    fireEvent.change(input, { target: { value: "what should I check?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    await waitFor(() => {
      const last = askBodies[askBodies.length - 1];
      expect(last.question).toBe("what should I check?");
      expect(last.selectedPart).toBe("oil");
      expect((last.selectedComponent as { id: string }).id).toBe("oil");
    });

    // 4) Explicitly asking about "is engine oil ok?" resolves to "oil", not "engine"
    fireEvent.change(input, { target: { value: "is engine oil ok?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    await waitFor(() => {
      const last = askBodies[askBodies.length - 1];
      expect(last.selectedPart).toBe("oil");
      expect((last.selectedComponent as { id: string }).id).toBe("oil");
    });

    // 5) Clicking 🔊 speaks the 4-section diagnostic answer aloud
    fireEvent.click(document.getElementById("rgSpeak")!);
    await waitFor(() => {
      expect(window.speechSynthesis.speak).toHaveBeenCalled();
    });
  });

  it("shows a helpful message and falls back automatically to built-in answers when API key is missing or live call fails", async () => {
    // Missing key scenario from /api/public/health
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ai: false,
            tts: false,
            mode: "fallback",
            message: "GEMINI_API_KEY is not configured on the server. Using built-in fallback answers.",
          }),
          { status: 200 },
        ),
      ),
    );

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const pill = document.getElementById("rgAi")!;
    expect(pill.textContent).toBe("Built-in fallback");
    expect(pill.dataset["mode"]).toBe("fallback");

    // Clicking a part falls back to built-in 4-section card + displays helpful missing-key notice
    const tailIdx = PARTS.findIndex((p: { id: string }) => p.id === "taillight");
    await act(async () => {
      rg.handlesPick(tailIdx);
    });

    await waitFor(() => {
      const bodyText = document.getElementById("rgBody")?.textContent || "";
      expect(bodyText).toContain("Tail light is not working.");
      expect(bodyText).toContain("RIDE SAFETY");
      expect(document.getElementById("rgNote")?.textContent).toContain("GEMINI_API_KEY is not configured");
    });

    // Live API failure fallback scenario
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/public/health") {
          return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
        }
        return new Response(JSON.stringify({ error: "Gemini API quota exceeded" }), { status: 429 });
      }),
    );

    const rg2 = new RideAssistant(setupWonderSnapDom());
    await rg2.healthPromise;
    expect(document.getElementById("rgAi")?.textContent).toBe("Live AI");

    rg2.handlesPick(tailIdx);
    await waitFor(() => {
      expect(document.getElementById("rgAi")?.textContent).toBe("Built-in fallback");
      expect(document.getElementById("rgBody")?.textContent).toContain("Tail light is not working.");
      expect(document.getElementById("rgBody")?.textContent).toContain("RIDE SAFETY");
      expect(document.getElementById("rgNote")?.textContent).toContain("Gemini API quota exceeded");
    });
  });

  it("defaults KaviFloatingAssistant to Live AI, supports 17-part selection with follow-up questions, Full scan, and built-in fallback", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "taillight",
            scope: "all",
            whatIsWrong: "Tail light is out and rear tyre pressure is low.",
            why: "Bulb failed and rear tyre slowly lost air.",
            whatToDo: "Do not ride at night; replace bulb and top up tyre air to 32 psi.",
            rideSafety: "Do not ride at night until the tail light bulb is replaced.",
            answer:
              "Tail light is out and rear tyre pressure is low. Replace bulb and top up tyre air.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "battery",
            scope: "part",
            whatIsWrong: "Battery is full at 12.6 volts.",
            why: "No issue detected.",
            whatToDo: "No repair needed.",
            rideSafety: "Safe to ride.",
            answer: "Battery is full at 12.6 volts. Safe to ride.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "GEMINI_API_KEY is not configured" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    renderSecurityWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));
    expect(screen.getByTestId("kavi-fullscreen-dialog")).toBeInTheDocument();

    const modeBadge = screen.getByTestId("kavi-ai-mode-badge");
    expect(modeBadge).toHaveTextContent("Live AI");

    // 1) Full scan button sends fullScan across all 17 parts and shows structured sections
    fireEvent.click(screen.getByRole("button", { name: "Full scan" }));
    expect(await screen.findByText("WHAT IS WRONG?")).toBeInTheDocument();
    expect(screen.getByText("WHY DOES IT MATTER?")).toBeInTheDocument();
    expect(screen.getByText("WHAT SHOULD THE RIDER DO?")).toBeInTheDocument();
    expect(screen.getByText("RIDE SAFETY")).toBeInTheDocument();
    expect(screen.getByText("Tail light is out and rear tyre pressure is low.")).toBeInTheDocument();
    expect(screen.getByTestId("kavi-ai-mode-badge")).toHaveTextContent("Live AI");

    // 2) Select Battery from 17-part selector and ask a generic follow-up question
    const partSelect = screen.getByLabelText("Selected scooter component") as HTMLSelectElement;
    expect(partSelect.options).toHaveLength(18); // Auto + 17 parts
    fireEvent.change(partSelect, { target: { value: "battery" } });
    const input = screen.getByLabelText("Ask Kavi a question");
    fireEvent.change(input, { target: { value: "is this safe to ride?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText("Battery is full at 12.6 volts.")).toBeInTheDocument();
    expect(screen.getByText("WHAT IS WRONG?")).toBeInTheDocument();
    expect(screen.getByText("WHY DOES IT MATTER?")).toBeInTheDocument();
    expect(screen.getByText("WHAT SHOULD THE RIDER DO?")).toBeInTheDocument();
    const batteryBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(batteryBody.mode).toBe("question");
    expect(batteryBody.selectedPart).toBe("battery");
    expect(batteryBody.selectedComponent.id).toBe("battery");
    expect(batteryBody.selectedComponent.status).toBe("ok");

    // 3) Next live call returns 503 missing key -> shows alert + automatic built-in fallback + Built-in fallback badge
    fireEvent.change(partSelect, { target: { value: "" } });
    fireEvent.change(input, { target: { value: "how is the rear tyre?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("GEMINI_API_KEY is not configured");
    expect(screen.getByTestId("kavi-ai-mode-badge")).toHaveTextContent("Built-in fallback");
    expect(screen.getByText(/Rear tyre air is low, 24 psi/i)).toBeInTheDocument();
    expect(screen.getByText("RIDE SAFETY")).toBeInTheDocument();
  });

  it("validates structured askSchema and answerSchema payloads", () => {
    const validAsk = askSchema.safeParse({
      question: "Run full scan",
      lang: "Malayalam",
      mode: "scan",
      selectedPart: null,
      selectedComponent: null,
      scooterSummary: {
        totalParts: 17,
        okCount: 13,
        warningCount: 3,
        faultCount: 1,
      },
      reports: [
        {
          id: "taillight",
          name: "Tail light",
          status: "fault",
          severity: "high",
          issue: "Tail light is not working.",
          cause: "The bulb has failed.",
          action: "Change bulb before riding at night.",
          urgency: "stop",
          rideSafety: "Do not ride until repaired.",
        },
      ],
    });
    expect(validAsk.success).toBe(true);

    const validAnswer = answerSchema.safeParse({
      part: "taillight",
      scope: "all",
      whatIsWrong: "Tail light failed.",
      why: "Bulb burned out.",
      whatToDo: "Replace before riding at night.",
      rideSafety: "Do not ride at night until fixed.",
      answer: "Tail light failed. Bulb burned out. Replace before riding at night.",
    });
    expect(validAnswer.success).toBe(true);

    const normalized3 = normalizeAiPayload({ answer: "First. Second. Third." });
    expect(normalized3.whatIsWrong).toBe("First.");
    expect(normalized3.why).toBe("Second.");
    expect(normalized3.whatToDo).toBe("Third.");

    const normalized4 = normalizeAiPayload({ answer: "First. Second. Third. Fourth safety note." });
    expect(normalized4.rideSafety).toBe("Fourth safety note.");
  });
});

describe("Kavi submission, unformed 3D resilience, immediate health display, named/contextual queries, and timeout fallback", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    const mockVoice = {
      name: "Microsoft Ravi - English (India)",
      lang: "en-IN",
      localService: true,
      default: true,
      voiceURI: "ravi",
    } as SpeechSynthesisVoice;
    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        getVoices: vi.fn(() => [mockVoice]),
        cancel: vi.fn(),
        speak: vi.fn((u: MockUtterance) => {
          window.setTimeout(() => u.onend?.(), 0);
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("shows telemetry immediately upon 3D component pick while Live AI is loading and updates on AI completion", async () => {
    let resolveAsk!: (res: Response) => void;
    const askDeferred = new Promise<Response>((resolve) => {
      resolveAsk = resolve;
    });
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        return askDeferred;
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const tailIdx = PARTS.findIndex((p: { id: string }) => p.id === "taillight");
    expect(rg.handlesPick(tailIdx)).toBe(true);

    // Immediately (while AI call is still pending), #rgCard must open and render simulated health info
    const card = document.getElementById("rgCard")!;
    expect(card.hidden).toBe(false);
    expect(document.getElementById("rgName")?.textContent).toBe("Tail light");
    const loadingText = document.getElementById("rgBody")?.textContent || "";
    expect(loadingText).toContain("LIVE AI");
    expect(loadingText).toContain("Tail light is not working.");
    expect(loadingText).toContain("WHAT IS WRONG");
    expect(loadingText).toContain("RIDE SAFETY");

    // Once Gemini responds, card refines with the live answer
    resolveAsk(
      new Response(
        JSON.stringify({
          part: "taillight",
          scope: "part",
          whatIsWrong: "Live: Tail light bulb circuit is open.",
          why: "Filament burnt out.",
          whatToDo: "Replace the tail light bulb before night rides.",
          rideSafety: "Do not ride at night until replaced.",
          answer: "Live: Tail light bulb circuit is open. Replace the bulb before night rides.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(document.getElementById("rgBody")?.textContent).toContain("Live: Tail light bulb circuit is open.");
    });
  });

  it("handles Enter key submission, unformed 3D scene, named component queries, fleet problem query, and contextual follow-ups", async () => {
    const askBodies: Array<{ question?: string; mode?: string; selectedPart?: string | null; fullScan?: unknown }> = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        const body = JSON.parse(String(init?.body)) as {
          question?: string;
          mode?: string;
          selectedPart?: string | null;
          fullScan?: unknown;
        };
        askBodies.push(body);
        return new Response(
          JSON.stringify({
            part: body.selectedPart || "none",
            scope: body.mode === "scan" ? "all" : body.selectedPart ? "part" : "none",
            whatIsWrong: `Diagnosed: ${body.question}`,
            why: "Checked simulated scooter telemetry.",
            whatToDo: "Follow the component recommendation.",
            rideSafety: "See component status.",
            answer: `Diagnosed: ${body.question}`,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    // Simulate unformed 3D scene (!ready, model not yet uploaded)
    const app = setupWonderSnapDom();
    app.uploaded = -1;
    app.ctl.state.state = "sphere";
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;

    // 1) "How is my engine?" via Enter key while 3D scene is NOT formed
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(document.getElementById("rgCard")?.hidden).toBe(false);
      expect(document.getElementById("rgBody")?.textContent).toContain("Diagnosed: How is my engine?");
    });
    expect(askBodies[0]).toMatchObject({ question: "How is my engine?", selectedPart: "engine", mode: "question" });
    expect(input.value).toBe("");

    // Now scene finishes loading and sync() runs -> pending selection is applied without hiding card!
    app.uploaded = 0;
    app.ctl.state.state = "formed";
    rg.sync();
    expect(document.getElementById("rgCard")?.hidden).toBe(false);
    expect(app.sel).toBe(PARTS.findIndex((p: { id: string }) => p.id === "engine"));

    // 2) Contextual follow-up preserves "engine"
    fireEvent.change(input, { target: { value: "Is this part safe?" } });
    fireEvent.click(document.getElementById("rgAsk")!);
    await waitFor(() => expect(askBodies).toHaveLength(2));
    expect(askBodies[1]).toMatchObject({ question: "Is this part safe?", selectedPart: "engine" });

    // 3) Fleet problem overview question routes to mode:"scan" with fullScan summary
    fireEvent.change(input, { target: { value: "Which components have problems?" } });
    fireEvent.click(document.getElementById("rgAsk")!);
    await waitFor(() => expect(askBodies).toHaveLength(3));
    expect(askBodies[2]).toMatchObject({
      question: "Which components have problems?",
      mode: "scan",
      selectedPart: null,
    });
    expect(askBodies[2].fullScan).toBeTruthy();

    // 4) Named component queries: rear tyre, taillight, battery, spark plug
    const namedCases: Array<[string, string]> = [
      ["Is my rear tyre safe?", "tyreRear"],
      ["Why is my taillight faulty?", "taillight"],
      ["What is the condition of my battery?", "battery"],
      ["Should I service my spark plug?", "sparkPlug"],
    ];
    for (const [q, expectedId] of namedCases) {
      fireEvent.change(input, { target: { value: q } });
      fireEvent.click(document.getElementById("rgAsk")!);
      await waitFor(() => {
        const latest = askBodies[askBodies.length - 1];
        expect(latest.question).toBe(q);
        expect(latest.selectedPart).toBe(expectedId);
      });
    }
  });

  it("resets loading state and shows built-in fallback notice when /api/public/ask aborts or times out", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    await waitFor(() => {
      expect(rg.aiLoading).toBe(false);
      expect(document.getElementById("rgAi")?.textContent).toBe("Built-in fallback");
      expect(document.getElementById("rgBody")?.textContent).toContain("Engine is running well, 78 degrees.");
      expect(document.getElementById("rgNote")?.textContent).toContain("timed out");
    });
  });

  it("handles KaviFloatingAssistant named component queries, fleet problem query, and contextual follow-up", async () => {
    const askBodies: Array<{ question?: string; mode?: string; selectedPart?: string | null }> = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { question?: string; mode?: string; selectedPart?: string | null };
      askBodies.push(body);
      return new Response(
        JSON.stringify({
          part: body.selectedPart || "none",
          scope: body.mode === "scan" ? "all" : "part",
          whatIsWrong: `Status checked for ${body.selectedPart || "scooter"}.`,
          why: "Simulated telemetry read.",
          whatToDo: "Review recommendation.",
          rideSafety: "Check part status.",
          answer: `Status checked for ${body.selectedPart || "scooter"}.`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    renderSecurityWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));

    const input = screen.getByLabelText("Ask Kavi a question");

    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByText("Status checked for engine.")).toBeInTheDocument();
    expect(askBodies[0]).toMatchObject({ mode: "question", selectedPart: "engine" });

    // Contextual follow-up keeps engine selected
    fireEvent.change(input, { target: { value: "Why is this component showing an issue?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    await waitFor(() => expect(askBodies).toHaveLength(2));
    expect(askBodies[1].selectedPart).toBe("engine");

    // Fleet problem overview calls mode:"scan"
    fireEvent.change(input, { target: { value: "Which components have problems?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    await waitFor(() => expect(askBodies).toHaveLength(3));
    expect(askBodies[2].mode).toBe("scan");
  });
});

describe("Natural conversational Kavi responses, history memory, safety warnings, general advice, and voice sanitization", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    const mockEnVoice = {
      name: "Microsoft Ravi - English (India)",
      lang: "en-IN",
      localService: true,
      default: true,
      voiceURI: "ravi",
    } as SpeechSynthesisVoice;
    const mockTaVoice = {
      name: "Microsoft Valluvar - Tamil (India)",
      lang: "ta-IN",
      localService: true,
      default: false,
      voiceURI: "valluvar",
    } as SpeechSynthesisVoice;
    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        getVoices: vi.fn(() => [mockEnVoice, mockTaVoice]),
        cancel: vi.fn(),
        speak: vi.fn((u: MockUtterance) => {
          window.setTimeout(() => u.onend?.(), 0);
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("renders natural conversational chat in WonderSnap with history, follow-ups, fault warnings, general advice, and structured 3D picks", async () => {
    interface AskReq {
      question: string;
      lang: string;
      mode?: string;
      selectedPart?: string | null;
      history?: Array<{ role: string; text: string; partId?: string | null }>;
    }
    const calls: AskReq[] = [];
    const spokenTexts: string[] = [];
    const synthSpeak = window.speechSynthesis.speak as ReturnType<typeof vi.fn>;
    synthSpeak.mockImplementation((u: { text: string; onend?: () => void }) => {
      spokenTexts.push(u.text);
      window.setTimeout(() => u.onend?.(), 0);
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/public/health") {
          return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
        }
        if (url === "/api/public/ask") {
          const body = JSON.parse(String(init?.body)) as AskReq;
          calls.push(body);

          if (body.mode === "part" || body.mode === "scan") {
            return new Response(
              JSON.stringify({
                part: body.selectedPart || "taillight",
                scope: body.mode === "scan" ? "all" : "part",
                whatIsWrong: "Structured card issue text.",
                why: "Structured card cause text.",
                whatToDo: "Structured card action text.",
                rideSafety: "Structured card safety text.",
                answer: "Structured card spoken summary.",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }

          if (body.question.includes("fuel efficiency")) {
            return new Response(
              JSON.stringify({
                part: "none",
                scope: "none",
                whatIsWrong: "",
                why: "",
                whatToDo: "",
                rideSafety: "",
                answer:
                  "To boost fuel efficiency on your 125 cc scooter, keep tyre pressures topped up and clean the dirty air filter soon.",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }

          if (body.question.includes("cricket match")) {
            return new Response(
              JSON.stringify({
                part: "none",
                scope: "none",
                whatIsWrong: "",
                why: "",
                whatToDo: "",
                rideSafety: "",
                answer:
                  "I am Kavi, your RideGuard 125 cc scooter companion! I help with scooter health checks, maintenance, and road safety.",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }

          if (body.lang === "Tamil") {
            return new Response(
              JSON.stringify({
                part: body.selectedPart || "engine",
                scope: "part",
                whatIsWrong: "இன்ஜின் 78 டிகிரியில் நன்றாக உள்ளது.",
                why: "எந்த பிரச்சனையும் இல்லை.",
                whatToDo: "வழக்கமான சர்வீஸ் தொடரவும்.",
                rideSafety: "பாதுகாப்பாக ஓட்டலாம்.",
                answer: "உங்கள் இன்ஜின் 78 டிகிரியில் நன்றாக இயங்குகிறது! பாதுகாப்பாக ஓட்டலாம்.",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }

          if (body.selectedPart === "taillight") {
            return new Response(
              JSON.stringify({
                part: "taillight",
                scope: "part",
                whatIsWrong: "Tail light is not working.",
                why: "The bulb has failed.",
                whatToDo: "Replace the bulb before night riding.",
                rideSafety: "Do not ride at night until the tail light is fixed.",
                answer:
                  "**WHAT IS WRONG:** Your tail light bulb has failed, so vehicles behind may not see you after dark. Please replace the bulb before night rides.",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }

          return new Response(
            JSON.stringify({
              part: body.selectedPart || "engine",
              scope: "part",
              whatIsWrong: "Engine is running well, 78 degrees.",
              why: "No problem found.",
              whatToDo: "Follow your regular service schedule.",
              rideSafety: "Safe to ride.",
              answer:
                "Your engine is doing well! Its simulated temperature is 78 degrees with no detected issues.",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }),
    );

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;
    const askBtn = document.getElementById("rgAsk")!;
    const bodyEl = document.getElementById("rgBody")!;

    // 1) Normal engine question -> structured WHAT IS WRONG? / WHY DOES IT MATTER? / WHAT SHOULD THE RIDER DO? / RIDE SAFETY
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(askBtn);
    await waitFor(() => {
      expect(bodyEl.textContent).toContain("WHAT IS WRONG?");
      expect(bodyEl.textContent).toContain("WHY DOES IT MATTER?");
      expect(bodyEl.textContent).toContain("WHAT SHOULD THE RIDER DO?");
      expect(bodyEl.textContent).toContain("RIDE SAFETY");
      expect(bodyEl.textContent).toContain("Engine is running well, 78 degrees.");
    });
    expect(bodyEl.querySelectorAll(".rg-row")).toHaveLength(4);
    expect(calls[0]).toMatchObject({ mode: "question", selectedPart: "engine" });

    // 2) Contextual follow-up -> remembers "engine" AND sends prior conversation history
    fireEvent.change(input, { target: { value: "Can I travel 50 km?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].selectedPart).toBe("engine");
    expect(calls[1].history?.length).toBeGreaterThanOrEqual(2);
    expect(calls[1].history?.[0]).toMatchObject({ role: "user", text: "How is my engine?" });

    // 3) Named rear tyre -> "Why?" -> "What should I do?" keeps tyreRear context
    fireEvent.change(input, { target: { value: "How is my rear tyre?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2].selectedPart).toBe("tyreRear");

    fireEvent.change(input, { target: { value: "Why?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(4));
    expect(calls[3].selectedPart).toBe("tyreRear");

    fireEvent.change(input, { target: { value: "What should I do?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(5));
    expect(calls[4].selectedPart).toBe("tyreRear");

    // 4) Critical fault highlights SAFETY WARNING before conversational explanation & sanitizes voice output
    fireEvent.change(input, { target: { value: "Why is my taillight faulty?" } });
    fireEvent.click(askBtn);
    await waitFor(() => {
      expect(bodyEl.querySelector(".rg-warn")?.textContent).toContain("SAFETY WARNING");
      expect(bodyEl.querySelector(".rg-warn")?.textContent).toContain("Do not ride at night");
    });
    const spokenForTail = spokenTexts[spokenTexts.length - 1] || "";
    expect(spokenForTail).not.toMatch(/WHAT IS WRONG/i);
    expect(spokenForTail).not.toContain("**");

    // 5) General maintenance ("fuel efficiency") does NOT falsely bind to carburettor; off-topic declines politely
    fireEvent.change(input, { target: { value: "How can I improve my scooter's fuel efficiency?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(7));
    expect(calls[6].selectedPart).toBeNull();
    expect(bodyEl.querySelector(".rg-chat")?.textContent).toContain("boost fuel efficiency");

    fireEvent.change(input, { target: { value: "Who won the cricket match yesterday?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(8));
    expect(bodyEl.querySelector(".rg-chat")?.textContent).toContain("RideGuard 125 cc scooter companion");

    // 6) Tamil conversation & follow-up ("ஏன்?")
    const langSel = document.getElementById("rgLang") as HTMLSelectElement;
    fireEvent.change(langSel, { target: { value: "ta" } });
    fireEvent.change(input, { target: { value: "இன்ஜின் எப்படி இருக்கு?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(9));
    expect(calls[8]).toMatchObject({ lang: "Tamil", selectedPart: "engine" });
    expect(bodyEl.textContent).toContain("இன்ஜின் 78 டிகிரியில்");

    fireEvent.change(input, { target: { value: "ஏன்?" } });
    fireEvent.click(askBtn);
    await waitFor(() => expect(calls).toHaveLength(10));
    expect(calls[9]).toMatchObject({ lang: "Tamil", selectedPart: "engine" });

    // 7) 3D click & Full scan preserve structured 4-section diagnostic layout
    const engineIdx = PARTS.findIndex((p: { id: string }) => p.id === "engine");
    expect(rg.handlesPick(engineIdx)).toBe(true);
    await waitFor(() => {
      expect(bodyEl.querySelectorAll(".rg-row")).toHaveLength(4);
      expect(bodyEl.textContent).toContain("WHAT IS WRONG?");
      expect(bodyEl.textContent).toContain("WHY DOES IT MATTER?");
      expect(bodyEl.textContent).toContain("WHAT SHOULD THE RIDER DO?");
      expect(bodyEl.textContent).toContain("Structured card issue text.");
    });

    fireEvent.click(document.getElementById("rgScan")!);
    await waitFor(() => expect(calls.some((c) => c.mode === "scan")).toBe(true));
    expect(bodyEl.querySelectorAll(".rg-row")).toHaveLength(4);
  });

  it("supports multi-turn conversation, safety warning banner, and general advice in KaviFloatingAssistant", async () => {
    const reqs: Array<{
      question: string;
      selectedPart?: string | null;
      history?: Array<{ role: string; text: string }>;
    }> = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        question: string;
        selectedPart?: string | null;
        history?: Array<{ role: string; text: string }>;
      };
      reqs.push(body);
      if (body.question.includes("fuel efficiency")) {
        return new Response(
          JSON.stringify({
            part: "none",
            scope: "none",
            whatIsWrong: "",
            why: "",
            whatToDo: "",
            rideSafety: "",
            answer: "Check tyre pressure and clean your air filter to boost mileage.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (body.selectedPart === "taillight") {
        return new Response(
          JSON.stringify({
            part: "taillight",
            scope: "part",
            whatIsWrong: "Tail light is not working.",
            why: "Bulb failed.",
            whatToDo: "Change the bulb before night rides.",
            rideSafety: "Do not ride at night until fixed.",
            answer: "Please replace your tail light bulb before riding after dark.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          part: body.selectedPart || "tyreRear",
          scope: "part",
          whatIsWrong: "Rear tyre air is low, 24 psi.",
          why: "Slow leak over time.",
          whatToDo: "Top up to 32 psi today.",
          rideSafety: "Safe for short rides, refill soon.",
          answer: `About your rear tyre: ${body.question} — currently at 24 psi, please top up to 32 psi before a 50 km trip.`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    renderSecurityWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));

    const input = screen.getByLabelText("Ask Kavi a question");
    const sendBtn = screen.getByRole("button", { name: "Send question" });

    // Turn 1: Rear tyre
    fireEvent.change(input, { target: { value: "How is my rear tyre?" } });
    fireEvent.click(sendBtn);
    await waitFor(() => expect(reqs).toHaveLength(1));
    expect(reqs[0].selectedPart).toBe("tyreRear");

    // Turn 2: Follow-up "Can I travel 50 km?" retains tyreRear + sends Turn 1 history
    fireEvent.change(input, { target: { value: "Can I travel 50 km?" } });
    fireEvent.click(sendBtn);
    await waitFor(() => expect(reqs).toHaveLength(2));
    expect(reqs[1].selectedPart).toBe("tyreRear");
    expect(reqs[1].history?.length).toBeGreaterThanOrEqual(2);

    // Turn 3: Critical fault shows SAFETY WARNING box + WHAT IS WRONG? / WHY DOES IT MATTER? / WHAT SHOULD THE RIDER DO?
    fireEvent.change(input, { target: { value: "Check my tail light" } });
    fireEvent.click(sendBtn);
    expect(await screen.findByTestId("kavi-safety-warning")).toHaveTextContent(
      "Do not ride at night until fixed.",
    );
    expect(screen.getByText("Tail light is not working.")).toBeInTheDocument();
    expect(screen.getByText("Change the bulb before night rides.")).toBeInTheDocument();

    // Turn 4: General maintenance doesn't latch onto taillight even without resetting dropdown
    fireEvent.change(input, { target: { value: "How can I improve fuel efficiency?" } });
    fireEvent.click(sendBtn);
    await waitFor(() => expect(reqs).toHaveLength(4));
    expect(reqs[3].selectedPart).toBeNull();
    expect(
      screen.getByText("Check tyre pressure and clean your air filter to boost mileage."),
    ).toBeInTheDocument();
  });
});

describe("Urgent bug regressions: never get stuck on Thinking..., recover from close/empty/hung states, and answer the 4 test prompts", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    const mockVoice = {
      name: "Microsoft Ravi - English (India)",
      lang: "en-IN",
      localService: true,
      default: true,
      voiceURI: "ravi",
    } as SpeechSynthesisVoice;
    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        getVoices: vi.fn(() => [mockVoice]),
        cancel: vi.fn(),
        speak: vi.fn((u: MockUtterance) => {
          window.setTimeout(() => u.onend?.(), 0);
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("never locks KaviFloatingAssistant in loading after closing mid-request, superseding hung requests, or receiving empty/malformed responses", async () => {
    let callCount = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      callCount++;
      if (callCount === 1) {
        // Hanging request aborted when closing panel
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
      if (callCount === 2) {
        // Hung request superseded by a new question without blocking input
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
      if (callCount === 3) {
        // Whitespace/empty 200 payload must NOT stall or render blank
        return new Response(
          JSON.stringify({ part: "engine", scope: "part", answer: "   " }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      // 4th call returns a healthy answer
      return new Response(
        JSON.stringify({
          part: "engine",
          scope: "part",
          answer: "Your engine is healthy at a simulated 78°C, so a 100 km ride is fine.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    renderSecurityWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));

    const input = screen.getByLabelText("Ask Kavi a question") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByText("Kavi is thinking...")).toBeInTheDocument();
    expect(screen.queryByText(/Checking your Engine/i)).not.toBeInTheDocument();

    // Closing mid-request and reopening must NOT stay stuck in loading
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));
    expect(screen.queryByText("Kavi is thinking...")).not.toBeInTheDocument();

    const reopenedInput = screen.getByLabelText("Ask Kavi a question") as HTMLInputElement;
    expect(reopenedInput).not.toBeDisabled();

    // Start a slow request, then immediately type & send a newer request without waiting
    fireEvent.change(reopenedInput, { target: { value: "Why is it showing 78 degrees?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(reopenedInput).not.toBeDisabled();

    fireEvent.change(reopenedInput, { target: { value: "Can I travel 100 km?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    // Call #3 returned empty answer -> falls back cleanly with error notice and clears loading
    expect(await screen.findByRole("alert")).toHaveTextContent(/empty or unexpected response/i);
    expect(screen.queryByText("Kavi is thinking...")).not.toBeInTheDocument();
    expect(document.querySelector('[data-response-source="BUILT_IN_FALLBACK"]')).toBeTruthy();

    // Call #4 succeeds and renders both user question and Gemini response
    fireEvent.change(reopenedInput, { target: { value: "Can I travel 100 km?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(
      await screen.findByText("Your engine is healthy at a simulated 78°C, so a 100 km ride is fine."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("kavi-user-question")).toHaveTextContent("You: Can I travel 100 km?");
    expect(screen.queryByText("Kavi is thinking...")).not.toBeInTheDocument();
    expect(document.querySelector('[data-response-source="GEMINI"]')).toBeTruthy();
  });

  it("shows temporary 'Kavi is thinking...' (never 'Checking your Engine...') while awaiting Gemini and replaces it with Gemini's reply in WonderSnap", async () => {
    let resolveAsk!: (res: Response) => void;
    const askDeferred = new Promise<Response>((resolve) => {
      resolveAsk = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/public/health") {
          return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
        }
        if (url === "/api/public/ask") {
          return askDeferred;
        }
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }),
    );

    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;
    const bodyEl = document.getElementById("rgBody")!;

    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    // While awaiting Gemini, must show temporary "Kavi is thinking..." — NOT built-in "Checking your Engine… (Engine is running well, 78 degrees.)"
    await waitFor(() => {
      expect(rg.aiLoading).toBe(true);
      expect(bodyEl.querySelector(".rg-chat")?.textContent).toBe("Kavi is thinking...");
    });
    expect(bodyEl.textContent).not.toContain("Checking your Engine");
    expect(bodyEl.textContent).not.toContain("Engine is running well, 78 degrees.");

    resolveAsk(
      new Response(
        JSON.stringify({
          part: "engine",
          scope: "part",
          whatIsWrong: "None, engine is healthy.",
          why: "Operating smoothly at 78 degrees.",
          whatToDo: "Keep regular service checks.",
          rideSafety: "Safe to ride.",
          answer: "Your engine is doing great! Its simulated temperature is 78 degrees Celsius with no issues.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(rg.aiLoading).toBe(false);
      expect(rg.lastResponseSource).toBe("GEMINI");
      expect(document.getElementById("rgCard")?.dataset["responseSource"]).toBe("GEMINI");
      expect(bodyEl.textContent).toContain("WHAT IS WRONG?");
      expect(bodyEl.textContent).toContain("WHY DOES IT MATTER?");
      expect(bodyEl.textContent).toContain("WHAT SHOULD THE RIDER DO?");
      expect(bodyEl.textContent).toContain("None, engine is healthy.");
    });
    expect(bodyEl.textContent).not.toContain("Checking your Engine");
    expect(infoSpy).toHaveBeenCalledWith(
      "[Kavi]",
      expect.objectContaining({ source: "GEMINI", mode: "question", part: "engine" }),
    );
  });

  it("answers all 4 diagnostic & conversational prompts cleanly in WonderSnap and never hangs on Thinking on empty/bad JSON", async () => {
    const prompts = [
      "How is my engine?",
      "Why is it showing 78 degrees?",
      "Can I travel 100 km?",
      "Tell me a joke.",
    ];

    let askCall = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        askCall++;
        const body = JSON.parse(String(init?.body)) as { question: string };
        if (askCall <= 4) {
          const replies: Record<string, { part: string; scope: string; answer: string }> = {
            "How is my engine?": {
              part: "engine",
              scope: "part",
              answer: "Your engine is running smoothly at a simulated 78°C with no faults.",
            },
            "Why is it showing 78 degrees?": {
              part: "engine",
              scope: "part",
              answer: "78°C is normal simulated operating warmth for a 125 cc air-cooled scooter.",
            },
            "Can I travel 100 km?": {
              part: "engine",
              scope: "part",
              answer: "Your engine is okay, though check your rear tyre (24 psi) and tail light before any long trip.",
            },
            "Tell me a joke.": {
              part: "none",
              scope: "none",
              answer: "Why did the scooter go to the mechanic? Because it was two-tyred! Now back to your 125 cc ride.",
            },
          };
          return new Response(JSON.stringify(replies[body.question]!), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        // Call #5 returns HTTP 200 with empty answer to ensure RideAssistant clears aiLoading & uses fallback
        return new Response(JSON.stringify({ part: "none", scope: "none", answer: "   " }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;
    const bodyEl = document.getElementById("rgBody")!;

    for (const q of prompts) {
      fireEvent.change(input, { target: { value: q } });
      fireEvent.keyDown(input, { key: "Enter" });
      await waitFor(() => {
        expect(rg.aiLoading).toBe(false);
        expect(rg.lastResponseSource).toBe("GEMINI");
        expect(bodyEl.querySelector(".rg-user-q")?.textContent).toContain(q);
        const bodyText = bodyEl.textContent || "";
        expect(bodyText.length).toBeGreaterThan(20);
        expect(bodyText).not.toMatch(/Kavi is thinking|Checking your Engine/i);
      });
    }

    // Empty answer payload must still clear aiLoading and display fallback answer instead of hanging
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(document.getElementById("rgAsk")!);
    await waitFor(() => {
      expect(rg.aiLoading).toBe(false);
      expect(rg.lastResponseSource).toBe("BUILT_IN_FALLBACK");
      expect(document.getElementById("rgAi")?.textContent).toBe("Built-in fallback");
      expect(bodyEl.textContent).toContain("78");
      expect(document.getElementById("rgNote")?.textContent).toContain("empty answer");
    });
  });

  it("logs pre-fetch and fetch resolution for sparkPlug part picks and never leaves Kavi stuck if fetch rejects", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    let shouldFail = false;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/public/health") {
        return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
      }
      if (url === "/api/public/ask") {
        if (shouldFail) {
          throw new TypeError("Failed to fetch");
        }
        const body = JSON.parse(String(init?.body)) as {
          mode: string;
          selectedPart: string | null;
          reports: unknown[];
        };
        return new Response(
          JSON.stringify({
            part: body.selectedPart ?? "sparkPlug",
            scope: "part",
            whatIsWrong: "Spark plug is worn.",
            why: "Electrode wear makes the spark weak.",
            whatToDo: "Replace the spark plug at your next service.",
            rideSafety: "Safe for short rides; service soon.",
            answer: "Your spark plug is worn out, so the spark is weak. Safe for short rides, replace it soon.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const sparkIdx = PARTS.findIndex((p: { id: string }) => p.id === "sparkPlug");
    expect(rg.handlesPick(sparkIdx)).toBe(true);

    await waitFor(() => {
      expect(rg.aiLoading).toBe(false);
      expect(rg.lastResponseSource).toBe("GEMINI");
      expect(document.getElementById("rgDebug")?.textContent).toContain("Displaying answer...");
      expect(document.getElementById("rgBody")?.textContent).toContain("Spark plug is worn.");
    });

    const askCall = fetchMock.mock.calls.find(([u]) => u === "/api/public/ask");
    expect(askCall).toBeDefined();
    const sent = JSON.parse(String(askCall![1]?.body)) as {
      mode: string;
      selectedPart: string;
      reports: unknown[];
    };
    expect(sent.mode).toBe("part");
    expect(sent.selectedPart).toBe("sparkPlug");
    expect(sent.reports).toHaveLength(17);

    expect(infoSpy).toHaveBeenCalledWith(
      "[Kavi][pre-fetch]",
      expect.objectContaining({ url: "/api/public/ask", method: "POST", mode: "part", part: "sparkPlug" }),
    );
    expect(infoSpy).toHaveBeenCalledWith(
      "[Kavi][fetch-resolved]",
      expect.objectContaining({ status: 200, ok: true }),
    );

    // Network rejection must log [Kavi][fetch-rejected], clear aiLoading, and show Error + fallback instead of hanging
    shouldFail = true;
    const input = document.getElementById("rgInput") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "How is my engine?" } });
    fireEvent.click(document.getElementById("rgAsk")!);

    await waitFor(() => {
      expect(rg.aiLoading).toBe(false);
      expect(rg.lastResponseSource).toBe("BUILT_IN_FALLBACK");
      expect(document.getElementById("rgDebug")?.textContent).toContain("Error: Failed to fetch");
      expect(document.getElementById("rgBody")?.textContent).not.toContain("Kavi is thinking...");
    });
    expect(errSpy).toHaveBeenCalledWith(
      "[Kavi][fetch-rejected]",
      expect.objectContaining({ name: "TypeError", message: "Failed to fetch" }),
    );
  });

  it("bypasses deadlocked _aistudio-iframe bootstrapChannel fetch in nested iframes and recovers cleanly from non-JSON HTTP errors", async () => {
    const origTop = Object.getOwnPropertyDescriptor(window, "top");
    Object.defineProperty(window, "top", { configurable: true, value: {} });

    const nativeCalls: string[] = [];
    (window as unknown as { __rgNativeFetch?: typeof fetch }).__rgNativeFetch = vi.fn(
      async (url: RequestInfo | URL) => {
        const u = String(url);
        nativeCalls.push(u);
        if (u === "/api/public/health") {
          return new Response(JSON.stringify({ ai: true, tts: true, mode: "live" }), { status: 200 });
        }
        if (u === "/api/public/ask") {
          return new Response(
            JSON.stringify({
              part: "engine",
              scope: "part",
              whatIsWrong: "No fault detected — your engine is running normally at 78°C.",
              why: "Healthy operating warmth prevents engine overheating and premature wear.",
              whatToDo: "Keep riding normally and follow regular oil change intervals.",
              rideSafety: "Safe to ride.",
              answer: "Your engine is healthy at 78°C and safe to ride.",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("<html>502 Bad Gateway</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        });
      },
    );

    // Simulate _aistudio-iframe.js fetch wrapper that deadlocks on an unresolved bootstrapChannel
    const neverResolves = new Promise(() => {});
    const deadlockedIframeFetch = async function fetch() {
      await neverResolves; // references bootstrapChannel below to match shim detection
      return Promise.resolve("bootstrapChannel" as unknown as Response);
    };
    vi.stubGlobal("fetch", deadlockedIframeFetch as unknown as typeof fetch);

    try {
      const app = setupWonderSnapDom();
      const rg = new RideAssistant(app);
      await rg.healthPromise;

      expect(nativeCalls).toContain("/api/public/health");
      const input = document.getElementById("rgInput") as HTMLInputElement;
      const bodyEl = document.getElementById("rgBody")!;

      fireEvent.change(input, { target: { value: "How is my engine?" } });
      fireEvent.click(document.getElementById("rgAsk")!);

      await waitFor(() => {
        expect(rg.aiLoading).toBe(false);
        expect(rg.lastResponseSource).toBe("GEMINI");
        expect(bodyEl.textContent).toContain("WHAT IS WRONG?");
        expect(bodyEl.textContent).toContain("WHY DOES IT MATTER?");
        expect(bodyEl.textContent).toContain("WHAT SHOULD THE RIDER DO?");
        expect(bodyEl.textContent).toContain("No fault detected");
      });
      expect(nativeCalls).toContain("/api/public/ask");

      // Non-JSON 502 error response clears loading and surfaces HTTP 502 error cleanly
      (window as unknown as { __rgNativeFetch?: typeof fetch }).__rgNativeFetch = vi.fn(async () => {
        return new Response("<html>Warmup</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        });
      });

      fireEvent.change(input, { target: { value: "How is my engine?" } });
      fireEvent.click(document.getElementById("rgAsk")!);

      await waitFor(() => {
        expect(rg.aiLoading).toBe(false);
        expect(document.getElementById("rgDebug")?.textContent).toContain("HTTP 502");
        expect(bodyEl.textContent).not.toContain("Kavi is thinking...");
      });
    } finally {
      delete (window as unknown as { __rgNativeFetch?: typeof fetch }).__rgNativeFetch;
      if (origTop) {
        Object.defineProperty(window, "top", origTop);
      }
    }
  });

  it("supports Enter-key submission in Kavi and verifies all 17 components return 4 diagnostic sections", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/public/health") {
          return new Response(JSON.stringify({ ai: false, tts: false, mode: "builtin" }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ error: "GEMINI_API_KEY is not configured" }), {
          status: 503,
        });
      }),
    );

    const app = setupWonderSnapDom();
    const rg = new RideAssistant(app);
    await rg.healthPromise;

    const input = document.getElementById("rgInput") as HTMLInputElement;
    const bodyEl = document.getElementById("rgBody")!;

    // Typing a question and pressing Enter triggers diagnostic response with all 4 sections
    fireEvent.change(input, { target: { value: "How is my front brake?" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter", charCode: 13 });

    await waitFor(() => {
      expect(bodyEl.textContent).toContain("WHAT IS WRONG?");
      expect(bodyEl.textContent).toContain("WHY DOES IT MATTER?");
      expect(bodyEl.textContent).toContain("WHAT SHOULD THE RIDER DO?");
      expect(bodyEl.textContent).toContain("RIDE SAFETY");
    });
    expect(bodyEl.querySelectorAll(".rg-row")).toHaveLength(4);

    // Every one of the 17 parts on the scooter produces all 4 diagnostic sections
    expect(PARTS).toHaveLength(17);
    for (let idx = 0; idx < PARTS.length; idx++) {
      rg.handlesPick(idx);
      await waitFor(() => {
        expect(document.getElementById("rgName")?.textContent).toBe(PARTS[idx].names.en);
        const txt = bodyEl.textContent || "";
        expect(txt).toContain("WHAT IS WRONG?");
        expect(txt).toContain("WHY DOES IT MATTER?");
        expect(txt).toContain("WHAT SHOULD THE RIDER DO?");
        expect(txt).toContain("RIDE SAFETY");
      });
    }
  });

  it("detects both managed GEMINI_API_KEY and non-reserved Settings > Secrets keys on the server", async () => {
    const { hasGeminiApiKey, getGeminiClient } = await import("@/lib/gemini.server");
    const origGemini = process.env["GEMINI_API_KEY"];
    const origGoogle = process.env["GOOGLE_API_KEY"];
    const origRideguard = process.env["RIDEGUARD_GEMINI_API_KEY"];

    try {
      delete process.env["GEMINI_API_KEY"];
      delete process.env["GOOGLE_API_KEY"];
      delete process.env["RIDEGUARD_GEMINI_API_KEY"];
      expect(hasGeminiApiKey()).toBe(false);

      process.env["GOOGLE_API_KEY"] = "test-non-reserved-secret";
      expect(hasGeminiApiKey()).toBe(true);
      expect(() => getGeminiClient()).not.toThrow();

      delete process.env["GOOGLE_API_KEY"];
      process.env["RIDEGUARD_GEMINI_API_KEY"] = "test-custom-secret";
      expect(hasGeminiApiKey()).toBe(true);
      expect(() => getGeminiClient()).not.toThrow();
    } finally {
      if (origGemini !== undefined) process.env["GEMINI_API_KEY"] = origGemini;
      else delete process.env["GEMINI_API_KEY"];
      if (origGoogle !== undefined) process.env["GOOGLE_API_KEY"] = origGoogle;
      else delete process.env["GOOGLE_API_KEY"];
      if (origRideguard !== undefined) process.env["RIDEGUARD_GEMINI_API_KEY"] = origRideguard;
      else delete process.env["RIDEGUARD_GEMINI_API_KEY"];
    }
  });
});




