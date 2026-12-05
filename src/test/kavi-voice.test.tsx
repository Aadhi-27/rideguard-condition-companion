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
import {
  VOICE_LANGUAGES,
  getVoiceLanguageMeta,
  loadSpeechVoices,
  pickBestVoice,
  speakWithBrowserVoice,
} from "@/lib/scooter/voice";
import { Route as TrackingRoute } from "@/routes/tracking";
// @ts-expect-error WonderSnap plain JS module under public/rideguard/src/features.js
import { loadVoices as loadWsVoices, pickVoice as pickWsVoice, speakLang as speakWsLang } from "../../public/rideguard/src/features.js";

function renderTrackingWithKavi() {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Home</div> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/tracking",
      component: TrackingRoute.options.component!,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/security",
      component: () => <div>Security</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/cameras",
      component: () => <div>Cameras</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/family",
      component: () => <div>Family</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/nearby",
      component: () => <div>Nearby</div>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/sos",
      component: () => <div>SOS</div>,
    }),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/tracking"] }),
    context: { queryClient: new QueryClient() },
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

interface MockVoiceInit {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

function installMockSpeechSynthesis(initialVoices: MockVoiceInit[] = []) {
  let voices: SpeechSynthesisVoice[] = initialVoices.map(
    (v) =>
      ({
        name: v.name,
        lang: v.lang,
        localService: v.localService ?? true,
        default: v.default ?? false,
        voiceURI: v.name,
      }) as SpeechSynthesisVoice,
  );
  const listeners = new Set<() => void>();
  const spokenUtterances: Array<{
    text: string;
    lang: string;
    voice: SpeechSynthesisVoice | null;
  }> = [];

  class MockSpeechSynthesisUtterance {
    text: string;
    lang = "";
    voice: SpeechSynthesisVoice | null = null;
    rate = 1;
    onend: ((this: SpeechSynthesisUtterance, ev: SpeechSynthesisEvent) => unknown) | null = null;
    onerror: ((this: SpeechSynthesisUtterance, ev: SpeechSynthesisErrorEvent) => unknown) | null =
      null;

    constructor(text: string) {
      this.text = text;
    }
  }

  let speakShouldFail = false;

  const synthMock = {
    getVoices: vi.fn(() => voices),
    cancel: vi.fn(),
    speak: vi.fn((u: MockSpeechSynthesisUtterance) => {
      spokenUtterances.push({ text: u.text, lang: u.lang, voice: u.voice });
      window.setTimeout(() => {
        if (speakShouldFail) {
          u.onerror?.call(
            u as unknown as SpeechSynthesisUtterance,
            {} as SpeechSynthesisErrorEvent,
          );
        } else {
          u.onend?.call(u as unknown as SpeechSynthesisUtterance, {} as SpeechSynthesisEvent);
        }
      }, 0);
    }),
    addEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === "voiceschanged") listeners.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === "voiceschanged") listeners.delete(cb);
    }),
    onvoiceschanged: null as (() => void) | null,
  };

  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    writable: true,
    value: synthMock,
  });
  vi.stubGlobal("SpeechSynthesisUtterance", MockSpeechSynthesisUtterance);

  return {
    synthMock,
    spokenUtterances,
    setVoices(nextVoices: MockVoiceInit[], emitEvent = true) {
      voices = nextVoices.map(
        (v) =>
          ({
            name: v.name,
            lang: v.lang,
            localService: v.localService ?? true,
            default: v.default ?? false,
            voiceURI: v.name,
          }) as SpeechSynthesisVoice,
      );
      if (emitEvent) {
        for (const cb of listeners) cb();
        synthMock.onvoiceschanged?.();
      }
    },
    setSpeakShouldFail(fail: boolean) {
      speakShouldFail = fail;
    },
  };
}

describe("Kavi TTS: language selection, voiceschanged detection, best voice matching & Gemini fallback", () => {
  const originalSynth = Object.getOwnPropertyDescriptor(window, "speechSynthesis");

  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.unstubAllGlobals();
    if (originalSynth) {
      Object.defineProperty(window, "speechSynthesis", originalSynth);
    } else {
      delete (window as unknown as Record<string, unknown>)["speechSynthesis"];
    }
  });

  it("supports all six required Indian locales and scores the best matching voice", () => {
    expect(VOICE_LANGUAGES.map((l) => l.bcp)).toEqual([
      "en-IN",
      "ta-IN",
      "hi-IN",
      "te-IN",
      "ml-IN",
      "kn-IN",
    ]);

    const voices: SpeechSynthesisVoice[] = [
      { name: "Generic English US", lang: "en-US", localService: true, default: true, voiceURI: "1" },
      {
        name: "Microsoft Ravi - English (India)",
        lang: "en-IN",
        localService: false,
        default: false,
        voiceURI: "2",
      },
      { name: "Tamil Basic", lang: "ta", localService: true, default: false, voiceURI: "3" },
      {
        name: "Microsoft Valluvar Online (Natural) - Tamil (India)",
        lang: "ta-IN",
        localService: false,
        default: false,
        voiceURI: "4",
      },
      {
        name: "Microsoft Swara Online (Natural) - Hindi (India)",
        lang: "hi-IN",
        localService: false,
        default: false,
        voiceURI: "5",
      },
      { name: "Google తెలుగు", lang: "te-IN", localService: false, default: false, voiceURI: "6" },
      { name: "Microsoft Midhun - Malayalam (India)", lang: "ml_IN", localService: false, default: false, voiceURI: "7" },
      { name: "Google ಕನ್ನಡ", lang: "kn-IN", localService: false, default: false, voiceURI: "8" },
    ] as SpeechSynthesisVoice[];

    expect(pickBestVoice("en-IN", voices)?.name).toBe("Microsoft Ravi - English (India)");
    expect(pickBestVoice("ta-IN", voices)?.name).toBe(
      "Microsoft Valluvar Online (Natural) - Tamil (India)",
    );
    expect(pickBestVoice("hi-IN", voices)?.name).toBe(
      "Microsoft Swara Online (Natural) - Hindi (India)",
    );
    expect(pickBestVoice("te-IN", voices)?.name).toBe("Google తెలుగు");
    expect(pickBestVoice("ml-IN", voices)?.name).toBe("Microsoft Midhun - Malayalam (India)");
    expect(pickBestVoice("kn-IN", voices)?.name).toBe("Google ಕನ್ನಡ");

    // WonderSnap JS module parity check
    expect(pickWsVoice("ta-IN", voices)?.name).toBe(
      "Microsoft Valluvar Online (Natural) - Tamil (India)",
    );
    expect(pickWsVoice("kn-IN", voices)?.name).toBe("Google ಕನ್ನಡ");
  });

  it("refuses silent cross-language fallback when no matching voice exists", async () => {
    const mock = installMockSpeechSynthesis([
      { name: "English US Only", lang: "en-US", default: true },
    ]);

    for (const bcp of ["ta-IN", "hi-IN", "te-IN", "ml-IN", "kn-IN"]) {
      const picked = pickBestVoice(bcp, mock.synthMock.getVoices());
      expect(picked).toBeNull();

      const res = await speakWithBrowserVoice("test", bcp, { timeoutMs: 20 });
      expect(res.ok).toBe(false);
      expect(res.voiceAvailable).toBe(false);
      expect(res.matchedVoice).toBeNull();
      expect(res.reason).toBe("no-matching-voice");

      // WonderSnap JS parity check
      const wsRes = await speakWsLang("test", bcp, { timeoutMs: 20 });
      expect(wsRes).toMatchObject({ ok: false, voice: false, reason: "no-matching-voice" });
    }

    // Must NEVER call speechSynthesis.speak with en-US for Tamil/Hindi/Telugu/Malayalam/Kannada!
    expect(mock.synthMock.speak).not.toHaveBeenCalled();
  });

  it("handles delayed voice loading via voiceschanged event before speaking", async () => {
    const mock = installMockSpeechSynthesis([]); // initially empty like Chrome on first paint

    const loadPromise = loadSpeechVoices({ timeoutMs: 500 });
    window.setTimeout(() => {
      mock.setVoices([
        { name: "Microsoft Pallavi Online (Natural) - Tamil (India)", lang: "ta-IN" },
      ]);
    }, 25);

    const voices = await loadPromise;
    expect(voices).toHaveLength(1);

    // Clear voices again and verify speakWithBrowserVoice waits for voiceschanged and then speaks Tamil
    mock.setVoices([], false);
    const speakPromise = speakWithBrowserVoice("பின் டயர் சரியாக உள்ளது.", "ta-IN", {
      timeoutMs: 500,
    });
    window.setTimeout(() => {
      mock.setVoices([
        { name: "Microsoft Pallavi Online (Natural) - Tamil (India)", lang: "ta-IN" },
      ]);
    }, 25);

    const res = await speakPromise;
    expect(res.ok).toBe(true);
    expect(res.voiceAvailable).toBe(true);
    expect(res.matchedVoice?.name).toBe("Microsoft Pallavi Online (Natural) - Tamil (India)");
    expect(mock.spokenUtterances[0]?.lang).toBe("ta-IN");

    // WonderSnap JS parity for delayed voiceschanged
    mock.setVoices([], false);
    const wsLoad = loadWsVoices({ timeoutMs: 500 });
    window.setTimeout(() => {
      mock.setVoices([{ name: "Google हिन्दी", lang: "hi-IN" }]);
    }, 20);
    const wsVoices = await wsLoad;
    expect(wsVoices).toHaveLength(1);
    expect(pickWsVoice("hi-IN", wsVoices)?.name).toBe("Google हिन्दी");
  });

  it("uses installed browser voice in KaviFloatingAssistant when matched, and falls back to Gemini /api/public/tts when unavailable", async () => {
    const mock = installMockSpeechSynthesis([
      { name: "Google हिन्दी", lang: "hi-IN" },
    ]);

    const fetchMock = vi
      .fn()
      // 1) Hindi answer (browser voice IS available -> should speak locally via browser without calling /api/public/tts)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "tyreRear",
            scope: "part",
            answer: "पिछले टायर की हवा कम है।",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      // 2) Telugu answer (NO Telugu voice installed -> should fall back to Gemini /api/public/tts)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "taillight",
            scope: "part",
            answer: "టెయిల్ లైట్ పని చేయడం లేదు.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array([82, 73, 70, 70]), { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:gemini-te");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    class MockAudio {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn(() => {
        window.setTimeout(() => this.onended?.(), 5);
        return Promise.resolve();
      });
      pause = vi.fn();
    }
    vi.stubGlobal("Audio", MockAudio);

    renderTrackingWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));

    // Select Hindi (hi-IN) — voice IS installed
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(screen.getByTestId("kavi-voice-availability")).toHaveTextContent(
      "Device voice: Google हिन्दी (hi-IN)",
    );

    const input = screen.getByLabelText("Ask Kavi a question");
    fireEvent.change(input, { target: { value: "tyre status?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText(/पिछले टायर की हवा कम है/)).toBeInTheDocument();
    await waitFor(() => {
      expect(mock.synthMock.speak).toHaveBeenCalledTimes(1);
    });
    expect(mock.spokenUtterances[0]?.voice?.lang).toBe("hi-IN");
    // Only /api/public/ask was called for Hindi because browser voice handled TTS
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Switch to Telugu (te-IN) — NO Telugu browser voice installed -> Gemini server TTS fallback
    fireEvent.click(screen.getByRole("button", { name: "తెలుగు" }));
    expect(screen.getByTestId("kavi-voice-availability")).toHaveTextContent(
      "No device voice for Telugu (te-IN)",
    );

    fireEvent.change(input, { target: { value: "tail light?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    expect(await screen.findByText(/టెయిల్ లైట్ పని చేయడం లేదు/)).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/public/tts",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"lang":"Telugu"'),
        }),
      );
    });
  });

  it("retains text, shows a clear message, and recovers via Retry voice when browser voices arrive via voiceschanged", async () => {
    const mock = installMockSpeechSynthesis([]); // No voices installed initially

    const fetchMock = vi
      .fn()
      // Ask returns Kannada text
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            part: "battery",
            scope: "part",
            answer: "ಬ್ಯಾಟರಿ ಸರಿಯಾಗಿದೆ.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      // Gemini server TTS fails (503)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "GEMINI_API_KEY is not configured" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    renderTrackingWithKavi();
    fireEvent.click(await screen.findByRole("button", { name: "Open Kavi assistant" }));
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    const input = screen.getByLabelText("Ask Kavi a question");
    fireEvent.change(input, { target: { value: "battery?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));

    // Text response is retained + clear voice unavailable message + Retry voice button
    expect(await screen.findByText("ಬ್ಯಾಟರಿ ಸರಿಯಾಗಿದೆ.")).toBeInTheDocument();
    const note = await screen.findByTestId("kavi-voice-note");
    expect(note).toHaveTextContent("Kannada (kn-IN)");
    expect(note).toHaveTextContent("The text response is shown above");

    const retryVoiceBtn = screen.getByRole("button", { name: /Retry voice/i });
    expect(retryVoiceBtn).toBeInTheDocument();

    // Now simulate Kannada voice becoming available via voiceschanged, then user clicks Retry voice
    act(() => {
      mock.setVoices([{ name: "Microsoft Sapna - Kannada (India)", lang: "kn-IN" }]);
    });

    fireEvent.click(retryVoiceBtn);

    await waitFor(() => {
      expect(mock.synthMock.speak).toHaveBeenCalledTimes(1);
    });
    expect(mock.spokenUtterances[0]?.voice?.name).toBe("Microsoft Sapna - Kannada (India)");
    await waitFor(() => {
      expect(screen.queryByTestId("kavi-voice-note")).not.toBeInTheDocument();
    });
    expect(getVoiceLanguageMeta("kn").bcp).toBe("kn-IN");
  });
});
