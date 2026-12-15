import { describe, expect, it } from "vitest";
import { buildGraph } from "./graph";
import { mergeGraph } from "./mergeGraph";
import { seedStore } from "./store";

describe("mergeGraph (expand this branch)", () => {
  const store = seedStore();
  const center = store.search("Bitter Sweet Symphony")[0].id;

  it("grows the graph with the expanded song's relatives", () => {
    const g = buildGraph(store, center, 1)!;
    const oldham = g.nodes.find((n) => n.artist === "The Andrew Oldham Orchestra")!;
    expect(g.nodes.some((n) => n.artist === "The Rolling Stones")).toBe(false);
    const merged = mergeGraph(g, buildGraph(store, oldham.id, 1)!, oldham.id);
    const stones = merged.nodes.find((n) => n.artist === "The Rolling Stones")!;
    expect(stones.generation).toBe(-2);
    expect(merged.edges.some((e) => e.source === stones.id && e.target === oldham.id)).toBe(true);
    // No duplicates.
    expect(new Set(merged.nodes.map((n) => n.id)).size).toBe(merged.nodes.length);
  });

  it("respects the node cap with a +N more node", () => {
    const g = buildGraph(store, center, 1)!;
    const oldham = g.nodes.find((n) => n.artist === "The Andrew Oldham Orchestra")!;
    const merged = mergeGraph(g, buildGraph(store, oldham.id, 1)!, oldham.id, g.nodes.length);
    const more = merged.nodes.find((n) => n.kind === "more")!;
    expect(more).toMatchObject({ moreFor: oldham.id, moreCount: 1, moreDir: "up" });
    expect(merged.truncated).toBe(true);
  });
});
