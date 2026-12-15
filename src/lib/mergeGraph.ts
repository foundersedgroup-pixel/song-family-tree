import { MAX_NODES } from "./graph";
import type { GraphNode, GraphPayload } from "./types";

/**
 * Grow `current` in place with the 1-generation neighbourhood of `expandedId`
 * (`sub`, as returned by /api/graph/[id]?depth=1). Keeps the total under
 * `maxNodes` songs; whatever doesn't fit becomes a "+N more" node.
 * Ratings/years of songs already on screen are refreshed from `sub`.
 */
export function mergeGraph(
  current: GraphPayload,
  sub: GraphPayload,
  expandedId: string,
  maxNodes = MAX_NODES,
): GraphPayload {
  const nodes = new Map(current.nodes.map((n) => [n.id, n]));
  const edges = new Map(current.edges.map((e) => [e.id, e]));

  for (const id of [...nodes.keys()]) {
    if (id.startsWith(`more:${expandedId}:`)) {
      nodes.delete(id);
      edges.delete(`${id}|edge`);
    }
  }

  const parent = nodes.get(expandedId);
  const parentGen = parent?.generation ?? 0;
  const overflow = { up: 0, down: 0 };
  let songs = [...nodes.values()].filter((n) => n.kind === "song").length;

  for (const n of sub.nodes) {
    if (n.kind !== "song") continue;
    const existing = nodes.get(n.id);
    if (existing) {
      nodes.set(n.id, { ...existing, rating: n.rating, score: n.score, year: existing.year ?? n.year });
      continue;
    }
    if (songs >= maxNodes) {
      overflow[n.generation < 0 ? "up" : "down"]++;
      continue;
    }
    nodes.set(n.id, { ...n, generation: parentGen + n.generation });
    songs++;
  }

  for (const e of sub.edges) {
    if (e.type === "more") continue;
    if (nodes.has(e.source) && nodes.has(e.target)) edges.set(e.id, e);
  }
  for (const n of sub.nodes) {
    if (n.kind === "more" && n.moreFor === expandedId && n.moreDir) overflow[n.moreDir] += n.moreCount ?? 0;
  }

  for (const dir of ["up", "down"] as const) {
    if (!overflow[dir] || !parent) continue;
    const id = `more:${expandedId}:${dir}`;
    const more: GraphNode = {
      id,
      kind: "more",
      title: `+${overflow[dir]} more`,
      artist: "",
      generation: parentGen + (dir === "up" ? -1 : 1),
      moreFor: expandedId,
      moreCount: overflow[dir],
      moreDir: dir,
    };
    nodes.set(id, more);
    edges.set(`${id}|edge`, {
      id: `${id}|edge`,
      source: dir === "up" ? id : expandedId,
      target: dir === "up" ? expandedId : id,
      type: "more",
      label: `${overflow[dir]} more ${dir === "up" ? "sources" : "descendants"}. Open “${parent.title}” to see them`,
    });
  }

  return {
    ...current,
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    truncated: current.truncated || overflow.up + overflow.down > 0,
  };
}
