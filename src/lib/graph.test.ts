import { describe, expect, it } from "vitest";
import { buildGraph, directDescendants } from "./graph";
import { computeRankings } from "./rankings";
import { findPath } from "./path";
import { GraphStore, seed, seedStore } from "./store";
import type { SeedData } from "./types";

describe("seed data", () => {
  it("only references songs that exist, and borrowers are never older than sources", () => {
    const ids = new Set(seed.songs.map((s) => s.id));
    const byId = new Map(seed.songs.map((s) => [s.id, s]));
    for (const r of seed.relations) {
      expect(ids.has(r.from), r.from).toBe(true);
      expect(ids.has(r.to), r.to).toBe(true);
      expect(byId.get(r.from)!.year! >= byId.get(r.to)!.year!).toBe(true);
    }
    for (const l of seed.lineages) expect(ids.has(l.root), l.root).toBe(true);
  });

  it("has roughly 25+ lineages", () => {
    expect(seed.lineages.length).toBeGreaterThanOrEqual(25);
  });
});

describe("acceptance: Gangsta's Paradise", () => {
  const store = seedStore();
  const hit = store.search("Gangsta's Paradise")[0];

  it("is found by search", () => {
    expect(hit.title).toBe("Gangsta's Paradise");
  });

  it("shows Pastime Paradise upstream, rated by the relation found", () => {
    const g = buildGraph(store, hit.id, 1)!;
    const pastime = g.nodes.find((n) => n.title === "Pastime Paradise");
    expect(pastime).toBeDefined();
    expect(pastime!.generation).toBe(-1);
    const center = g.nodes.find((n) => n.id === hit.id)!;
    // Interpolation of the chorus → Partial, with the hook/chorus deduction doubled (100 − 40).
    expect(center.rating).toBe("Partial");
    expect(center.score).toBe(60);
  });
});

describe("acceptance: Amen, Brother", () => {
  const store = seedStore();
  const amen = store.search("Amen, Brother")[0];

  it("has many descendants", () => {
    expect(directDescendants(store, amen.id)).toBeGreaterThanOrEqual(4);
    const g = buildGraph(store, amen.id, 1)!;
    expect(g.nodes.filter((n) => n.generation === 1).length).toBeGreaterThanOrEqual(4);
  });

  it("ranks at the top of Most Influential", () => {
    const r = computeRankings(store);
    const idx = r.mostInfluential.findIndex((e) => e.song.id === amen.id);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(3);
  });
});

describe("buildGraph", () => {
  // A hub with 70 descendants to test the node cap.
  const big: SeedData = {
    songs: [
      { id: "hub", title: "Hub", artist: "A", year: 1970 },
      { id: "src", title: "Source", artist: "B", year: 1960 },
      ...Array.from({ length: 70 }, (_, i) => ({ id: `d${i}`, title: `D${i}`, artist: `C${i}`, year: 1980 + (i % 30) })),
    ],
    relations: [
      { from: "hub", to: "src", type: "sample", source: "seed" },
      ...Array.from({ length: 70 }, (_, i) => ({ from: `d${i}`, to: "hub", type: "sample" as const, source: "seed" as const })),
    ],
    lineages: [],
  };

  it("caps the graph and adds a +N more node", () => {
    const g = buildGraph(new GraphStore(big), "hub", 1, { maxNodes: 60 })!;
    const songs = g.nodes.filter((n) => n.kind === "song");
    expect(songs.length).toBe(60);
    const more = g.nodes.find((n) => n.kind === "more")!;
    expect(more.moreCount).toBe(72 - 60); // hub + source + 70 descendants
    expect(more.moreFor).toBe("hub");
    expect(g.truncated).toBe(true);
  });

  it("follows multiple generations up to the requested depth", () => {
    const store = seedStore();
    const stronger = store.search("Stronger Kanye")[0];
    expect(buildGraph(store, stronger.id, 1)!.nodes.some((n) => n.title === "Cola Bottle Baby")).toBe(false);
    const g2 = buildGraph(store, stronger.id, 2)!;
    expect(g2.nodes.find((n) => n.title === "Cola Bottle Baby")?.generation).toBe(-2);
  });

  it("returns null for unknown songs", () => {
    expect(buildGraph(seedStore(), "nope", 1)).toBeNull();
  });
});

describe("findPath", () => {
  const store = seedStore();
  const id = (q: string) => store.search(q)[0].id;

  it("finds a multi-step borrowing chain", () => {
    const p = findPath(store, id("The Last Time Rolling Stones"), id("Bitter Sweet Symphony"));
    expect(p.found).toBe(true);
    expect(p.steps.map((s) => s.song.title)).toEqual(["The Last Time", "The Last Time", "Bitter Sweet Symphony"]);
    expect(p.steps[1].via).toMatchObject({ kind: "borrowed-by", type: "cover" });
  });

  it("reports when no chain exists", () => {
    expect(findPath(store, id("Amen, Brother"), id("Hallelujah Leonard Cohen")).found).toBe(false);
  });

  it("can jump between songs by the same artist", () => {
    const a = id("My Name Is");
    const b = id("Thank You Dido");
    expect(findPath(store, a, b).found).toBe(false);
    const p = findPath(store, a, b, { artistHops: true });
    expect(p.found).toBe(true);
    expect(p.steps.some((s) => s.via?.kind === "same-artist")).toBe(true);
  });
});

describe("GraphStore merging", () => {
  it("merges a live song into the matching seed song and aliases its id", () => {
    const store = seedStore();
    const canonical = store.addSong({ id: "g-123", title: "Gangsta's Paradise", artist: "Coolio", geniusId: 123 }, false);
    expect(canonical).toBe("coolio-feat-l-v--gangsta-s-paradise");
    expect(store.getSong("g-123")?.geniusId).toBe(123);
    expect(store.getSong("g-123")?.year).toBe(1995);
  });
});

describe("describePath", async () => {
  const { describePath } = await import("./pathView");
  const store = seedStore();
  const id = (q: string) => store.search(q)[0].id;

  it("explains each link in plain words", () => {
    const v = describePath(store, id("Cola Bottle Baby"), id("Stronger Kanye"), false);
    expect(v.found).toBe(true);
    expect(v.steps.map((s) => s.link?.sentence)).toEqual([
      undefined,
      "“Harder, Better, Faster, Stronger” samples the keyboard riff of “Cola Bottle Baby”",
      "“Stronger” samples the vocal hook of “Harder, Better, Faster, Stronger”",
    ]);
  });

  it("can hop through a shared artist", () => {
    const v = describePath(store, id("Funky Drummer"), id("Nothing Compares 2 U Sinead"), true);
    expect(v.found).toBe(true);
    expect(v.steps.some((s) => s.link?.kind === "same-artist")).toBe(true);
  });
});
