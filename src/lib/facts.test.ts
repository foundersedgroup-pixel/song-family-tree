import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFacts } from "./facts";
import { seedStore } from "./store";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const STAN_URL = "https://en.wikipedia.org/wiki/Stan_(song)";
const EMINEM_URL = "https://en.wikipedia.org/wiki/Eminem";

// Test fixtures shaped like Wikipedia REST responses (text is invented for the test).
function wikipedia(url: string) {
  if (url.includes("/page/summary/Stan_(Eminem_song)")) {
    return json({ type: "standard", title: "Stan (song)", description: "2000 single by Eminem featuring Dido", extract: "Stan is a song by Eminem. TEST-FACT-ONE.", content_urls: { desktop: { page: STAN_URL } } });
  }
  if (url.includes("/page/summary/Eminem")) {
    return json({ type: "standard", title: "Eminem", description: "American rapper", extract: "Eminem is an American rapper.", content_urls: { desktop: { page: EMINEM_URL } } });
  }
  if (url.includes("en.wikipedia.org")) return json({}, 404);
  return null;
}

let claudeReply: unknown = null;
let lastClaudeBody: Record<string, unknown> | null = null;

const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  const w = wikipedia(url);
  if (w) return w;
  if (url.startsWith("https://api.anthropic.com/v1/messages")) {
    const body = input instanceof Request ? await input.text() : String(init?.body ?? "");
    lastClaudeBody = JSON.parse(body);
    return json({
      id: "msg_test",
      type: "message",
      role: "assistant",
      model: "claude-sonnet-5-5",
      content: [{ type: "text", text: JSON.stringify(claudeReply) }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    });
  }
  return json({}, 404);
});

beforeEach(() => {
  vi.stubEnv("OFFLINE_MODE", "");
  vi.stubEnv("GENIUS_ACCESS_TOKEN", "");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
  lastClaudeBody = null;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getFacts", () => {
  it("says 'none' instead of inventing anything when there is no source text", async () => {
    vi.stubEnv("OFFLINE_MODE", "1");
    const r = await getFacts("the-winstons--amen-brother", seedStore());
    expect(r).toMatchObject({ status: "none", history: null, facts: [], generator: "none" });
  });

  it("without an Anthropic key, shows the source text itself with its link", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const r = (await getFacts("eminem-feat-dido--stan", seedStore()))!;
    expect(r.generator).toBe("extract");
    expect(r.history).toEqual({ text: "Stan is a song by Eminem. TEST-FACT-ONE.", sourceUrl: STAN_URL });
    expect(r.facts).toEqual([]);
    expect(r.sources.map((s) => s.url)).toEqual([STAN_URL, EMINEM_URL]);
  });

  it("with a key, Claude writes facts from the sources only, each linked to its source", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    claudeReply = {
      history: { text: "Stan is a song by Eminem.", source: 1 },
      facts: [
        { text: "TEST-FACT-ONE.", source: 1 },
        { text: "Cites a source that doesn't exist.", source: 9 },
      ],
    };
    const r = (await getFacts("eminem-feat-dido--stan", seedStore()))!;
    expect(r.generator).toBe("claude");
    expect(r.history).toEqual({ text: "Stan is a song by Eminem.", sourceUrl: STAN_URL });
    expect(r.facts).toEqual([{ text: "TEST-FACT-ONE.", sourceUrl: STAN_URL }]);

    expect(lastClaudeBody!.model).toBe("claude-sonnet-5-5");
    expect(String(lastClaudeBody!.system)).toContain("Use only the provided text. If it has no interesting facts, return none.");
    const prompt = JSON.stringify(lastClaudeBody!.messages);
    expect(prompt).toContain("TEST-FACT-ONE");
    expect(prompt).toContain(STAN_URL);
  });

  it("caches results so a second call doesn't fetch again", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const store = seedStore();
    await getFacts("eminem-feat-dido--stan", store);
    fetchMock.mockClear();
    await getFacts("eminem-feat-dido--stan", store);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getFacts when sources are unreachable", () => {
  it("doesn't cache 'none' after a network error, so it retries next time", async () => {
    vi.stubEnv("OFFLINE_MODE", "");
    const failing = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    vi.stubGlobal("fetch", failing);
    const store = seedStore();
    const first = await getFacts("toto--africa", store);
    expect(first?.status).toBe("none");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockClear();
    await getFacts("toto--africa", store);
    expect(fetchMock).toHaveBeenCalled();
  });
});
