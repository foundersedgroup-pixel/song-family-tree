import { describe, expect, it } from "vitest";
import { buildGraph } from "./graph";
import { buildUniverse } from "./universe";
import { artSvg, initials, songArt } from "./art";
import { GraphStore, seed, seedStore } from "./store";
import type { SeedData } from "./types";

describe("web scope", () => {
  const store = seedStore();
  const fight = store.search("Fight the Power")[0];

  it("shows siblings (other songs that borrowed the same source) in the web view", () => {
    const lineage = buildGraph(store, fight.id, 2, { scope: "lineage" })!;
    const web = buildGraph(store, fight.id, 2, { scope: "web" })!;
    expect(lineage.nodes.some((n) => n.title === "Mama Said Knock You Out")).toBe(false);
    const sibling = web.nodes.find((n) => n.title === "Mama Said Knock You Out");
    expect(sibling?.generation).toBe(0); // up one (Funky Drummer), down one
    expect(web.scope).toBe("web");
    expect(web.edges.some((e) => e.target === sibling!.id)).toBe(true);
  });

  it("defaults to the lineage scope", () => {
    expect(buildGraph(store, fight.id, 1)!.scope).toBe("lineage");
  });
});

describe("cross-links and overflow", () => {
  it("includes relations between songs on screen that the walk didn't travel", () => {
    // B and C both borrowed from A, and C also borrowed from B.
    const data: SeedData = {
      songs: [
        { id: "a", title: "A", artist: "x", year: 1970 },
        { id: "b", title: "B", artist: "y", year: 1980 },
        { id: "c", title: "C", artist: "z", year: 1990 },
      ],
      relations: [
        { from: "b", to: "a", type: "sample", source: "seed" },
        { from: "c", to: "a", type: "sample", source: "seed" },
        { from: "c", to: "b", type: "interpolation", source: "seed" },
      ],
      lineages: [],
    };
    const g = buildGraph(new GraphStore(data), "a", 1)!;
    expect(g.edges.some((e) => e.source === "b" && e.target === "c")).toBe(true);
  });

  it("keeps separate +N more nodes for sources and borrowers of the same song", () => {
    const data: SeedData = {
      songs: [
        { id: "hub", title: "Hub", artist: "A", year: 1980 },
        ...Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, title: `S${i}`, artist: "S", year: 1960 })),
        ...Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, title: `D${i}`, artist: "D", year: 2000 })),
      ],
      relations: [
        ...Array.from({ length: 20 }, (_, i) => ({ from: "hub", to: `s${i}`, type: "sample" as const, source: "seed" as const })),
        ...Array.from({ length: 20 }, (_, i) => ({ from: `d${i}`, to: "hub", type: "sample" as const, source: "seed" as const })),
      ],
      lineages: [],
    };
    const g = buildGraph(new GraphStore(data), "hub", 1, { maxNodes: 11 })!;
    const more = g.nodes.filter((n) => n.kind === "more");
    expect(more.map((m) => m.moreDir).sort()).toEqual(["down", "up"]);
    expect(more.reduce((s, m) => s + (m.moreCount ?? 0), 0)).toBe(41 - 11);
  });
});

describe("universe", () => {
  it("contains every connected seed song and every relation once", () => {
    const u = buildUniverse(seedStore());
    const connected = new Set(seed.relations.flatMap((r) => [r.from, r.to]));
    expect(u.nodes.length).toBe(connected.size);
    const unique = new Set(seed.relations.map((r) => `${r.from}|${r.to}|${r.type}`));
    expect(u.edges.filter((e) => e.type !== "artist").length).toBe(unique.size);
    expect(u.truncated).toBe(false);
  });

  it("keeps the best-connected songs when capped", () => {
    const u = buildUniverse(seedStore(), { max: 5 });
    expect(u.nodes.length).toBe(5);
    expect(u.nodes.some((n) => n.title === "Amen, Brother")).toBe(true);
    expect(u.truncated).toBe(true);
    for (const e of u.edges) {
      expect(u.nodes.some((n) => n.id === e.source)).toBe(true);
      expect(u.nodes.some((n) => n.id === e.target)).toBe(true);
    }
  });
});

describe("same-artist threads", () => {
  it("joins lineages through shared artists without adding borrowings", () => {
    const u = buildUniverse(seedStore());
    const threads = u.edges.filter((e) => e.type === "artist");
    const title = (id: string) => u.nodes.find((n) => n.id === id)!.title;
    const pairs = threads.map((e) => [title(e.source), title(e.target)].sort().join(" + "));
    expect(pairs).toContain("My Name Is + Stan"); // both Eminem
    expect(pairs).toContain("34 Ghosts IV + Hurt"); // both Nine Inch Nails
    // Stan already samples Thank You, so Dido gets no extra thread.
    expect(pairs).not.toContain("Stan + Thank You");
    // Threads never count as relations for ratings.
    expect(seedStore().rating(threads[0].target).deductions.every((d) => d.type !== ("artist" as never))).toBe(true);
  });
});

describe("generated art", () => {
  it("is deterministic and well-formed", () => {
    expect(songArt("x")).toEqual(songArt("x"));
    expect(songArt("x").hue).not.toBe(songArt("y").hue);
    const svg = artSvg("the-winstons--amen-brother", { initials: "A<B" });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("A&lt;B");
  });

  it("makes initials from the main words", () => {
    expect(initials("The Last Time")).toBe("LT");
    expect(initials("I Got The...")).toBe("IG");
    expect(initials("Gimme! Gimme! Gimme! (A Man After Midnight)")).toBe("GG");
    expect(initials("Freedom! '90")).toBe("F9");
  });
});
