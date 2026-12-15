import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapGeniusSong, type GeniusSong } from "./clients/genius";
import { pickSongPage } from "./clients/wikipedia";
import { ensureRelations, prepareGraph, resolveSongId, searchSongs } from "./live";
import { buildGraph } from "./graph";
import { seedStore } from "./store";

// Fixture shaped like the Genius API. Song names below are made up for the test.
const gangsta: GeniusSong = {
  id: 1,
  title: "Gangsta's Paradise",
  url: "https://genius.com/test-gangstas-paradise",
  primary_artist: { name: "Coolio" },
  release_date_components: { year: 1995 },
  description: { plain: "A test description." },
  song_relationships: [
    { relationship_type: "interpolates", songs: [{ id: 2, title: "Pastime Paradise", primary_artist: { name: "Stevie Wonder" }, release_date_components: { year: 1976 } }] },
    { relationship_type: "covered_by", songs: [{ id: 3, title: "Gangsta's Paradise", primary_artist: { name: "Test Cover Band" }, release_date_components: { year: 2017 } }] },
    { relationship_type: "translations", songs: [{ id: 4, title: "Ignored", primary_artist: { name: "X" } }] },
  ],
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("mapGeniusSong", () => {
  it("maps relationship types and direction", () => {
    const m = mapGeniusSong(gangsta);
    expect(m.song).toMatchObject({ id: "g-1", title: "Gangsta's Paradise", artist: "Coolio", year: 1995, geniusId: 1 });
    expect(m.relations).toHaveLength(2);
    expect(m.relations[0]).toMatchObject({ type: "interpolation", borrower: "self", related: { title: "Pastime Paradise" } });
    expect(m.relations[1]).toMatchObject({ type: "cover", borrower: "other" });
    expect(m.description).toBe("A test description.");
  });
});

describe("pickSongPage", () => {
  it("picks the article about the song, not a namesake", () => {
    const pages = [
      { key: "Paradise", title: "Paradise", description: "Religious concept" },
      { key: "Gangsta's_Paradise", title: "Gangsta's Paradise", description: "1995 single by Coolio featuring L.V." },
    ];
    expect(pickSongPage(pages, "Gangsta's Paradise", "Coolio feat. L.V.")?.key).toBe("Gangsta's_Paradise");
    expect(pickSongPage(pages.slice(0, 1), "Gangsta's Paradise", "Coolio")).toBeUndefined();
  });
});

describe("live mode (stubbed network)", () => {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.startsWith("https://api.genius.com/search")) {
      return json({ response: { hits: [{ type: "song", result: { id: 1, title: "Gangsta's Paradise", primary_artist: { name: "Coolio" }, release_date_components: { year: 1995 } } }, { type: "song", result: { id: 99, title: "Brand New Song", primary_artist: { name: "Newcomer" } } }] } });
    }
    if (url.startsWith("https://api.genius.com/songs/1")) return json({ response: { song: gangsta } });
    if (url.startsWith("https://api.genius.com/songs/")) return json({ response: { song: { id: 5, title: "Other", primary_artist: { name: "Y" }, song_relationships: [] } } });
    if (url.startsWith("https://musicbrainz.org/ws/2/recording?")) return json({ recordings: [] });
    return json({}, 404);
  });

  beforeEach(() => {
    vi.stubEnv("GENIUS_ACCESS_TOKEN", "test-token");
    vi.stubEnv("OFFLINE_MODE", "");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("search merges Genius hits into known songs and keeps new ones", async () => {
    const store = seedStore();
    const results = await searchSongs("paradise", store);
    expect(results.some((r) => r.id === "coolio-feat-l-v--gangsta-s-paradise" && r.source === "local")).toBe(true);
    expect(results.some((r) => r.id === "g-99" && r.source === "genius")).toBe(true);
  });

  it("a Genius id resolves to the matching seed song and pulls in new relations", async () => {
    const store = seedStore();
    const id = await resolveSongId("g-1", store);
    expect(id).toBe("coolio-feat-l-v--gangsta-s-paradise");
    const g = buildGraph(store, id!, 1)!;
    // Seed relation is kept (with its element), Genius adds a new cover.
    expect(g.nodes.find((n) => n.title === "Pastime Paradise")).toBeDefined();
    expect(g.nodes.find((n) => n.artist === "Test Cover Band")?.generation).toBe(1);
    expect(store.upstream(id!).find((r) => r.type === "interpolation")?.element).toBe("chorus melody and instrumental");
  });

  it("fetches each song only once (cached)", async () => {
    const store = seedStore();
    await ensureRelations("coolio-feat-l-v--gangsta-s-paradise", {}, store);
    const calls = fetchMock.mock.calls.length;
    await ensureRelations("coolio-feat-l-v--gangsta-s-paradise", {}, store);
    expect(fetchMock.mock.calls.length).toBe(calls);
    // A brand-new store (e.g. after a restart) is served from the HTTP cache.
    const fresh = seedStore();
    await ensureRelations("coolio-feat-l-v--gangsta-s-paradise", {}, fresh);
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("/songs/1")).length).toBeLessThanOrEqual(1);
  });

  it("prepareGraph respects its request budget", async () => {
    const store = seedStore();
    await prepareGraph("the-winstons--amen-brother", 3, store, 2);
    const songCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes("api.genius.com/search")).length;
    expect(songCalls).toBeLessThanOrEqual(3); // center + 2
  });

  it("does nothing in seed mode", async () => {
    vi.stubEnv("GENIUS_ACCESS_TOKEN", "");
    const store = seedStore();
    await ensureRelations("coolio-feat-l-v--gangsta-s-paradise", {}, store);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
