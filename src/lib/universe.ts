import { relationSentence } from "./graph";
import { artistLinks } from "./artistLinks";
import type { GraphStore } from "./store";
import type { AppMode, GraphEdge, GraphNode, GraphPayload } from "./types";

export const UNIVERSE_MAX = 400;

/**
 * Every known song and every known relation, as one graph. Songs without any
 * relation are left out (they'd just float alone). If there are more than
 * `max` connected songs, the best-connected ones are kept.
 */
export function buildUniverse(store: GraphStore, opts: { max?: number; mode?: AppMode } = {}): GraphPayload {
  const max = opts.max ?? UNIVERSE_MAX;
  const rels = store.allRelations();
  const degree = new Map<string, number>();
  for (const r of rels) {
    degree.set(r.from, (degree.get(r.from) ?? 0) + 1);
    degree.set(r.to, (degree.get(r.to) ?? 0) + 1);
  }
  const keep = new Set(
    [...degree.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, max)
      .map(([id]) => id),
  );

  const nodes: GraphNode[] = [];
  for (const id of keep) {
    const s = store.getSong(id);
    if (!s) continue;
    const r = store.rating(id);
    nodes.push({ id, kind: "song", title: s.title, artist: s.artist, year: s.year, rating: r.rating, score: r.score, generation: 0 });
  }
  const edges = new Map<string, GraphEdge>();
  for (const r of rels) {
    if (!keep.has(r.from) || !keep.has(r.to)) continue;
    const id = `${r.from}|${r.to}|${r.type}`;
    if (edges.has(id)) continue;
    const from = store.getSong(r.from)!;
    const to = store.getSong(r.to)!;
    edges.set(id, { id, source: r.to, target: r.from, type: r.type, element: r.element, label: relationSentence(r, from.title, to.title) });
  }
  const realEdges = [...edges.values()];
  return {
    center: "",
    depth: 0,
    nodes,
    edges: [...realEdges, ...artistLinks(nodes, realEdges)],
    truncated: degree.size > max,
    mode: opts.mode ?? "seed",
    scope: "web",
  };
}
