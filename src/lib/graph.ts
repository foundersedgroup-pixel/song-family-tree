import type { GraphStore } from "./store";
import type { AppMode, GraphEdge, GraphNode, GraphPayload, Relation, RelationType } from "./types";

export const MAX_NODES = 60;
export const MAX_DEPTH = 3;

const VERB: Record<RelationType, string> = {
  sample: "samples",
  interpolation: "interpolates",
  cover: "covers",
  remix: "remixes",
  replay: "replays",
};

export function relationSentence(rel: Pick<Relation, "type" | "element">, fromTitle?: string, toTitle?: string): string {
  const verb = VERB[rel.type];
  const subject = fromTitle ? `“${fromTitle}” ` : "";
  if (rel.type === "cover" || rel.type === "remix") {
    const base = `${subject}${verb} ${toTitle ? `“${toTitle}”` : "the original"}`;
    return rel.element ? `${base} · ${rel.element}` : base;
  }
  const what = rel.element ? `the ${rel.element}` : "part";
  return `${subject}${verb} ${what}${toTitle ? ` of “${toTitle}”` : ""}`;
}

export function shortRelationLabel(rel: Pick<Relation, "type" | "element">): string {
  const verb = VERB[rel.type];
  if (rel.type === "cover" || rel.type === "remix") return rel.element ? `${verb} the song · ${rel.element}` : `${verb} the song`;
  return rel.element ? `${verb} the ${rel.element}` : verb;
}

/**
 * Builds the family tree around `centerId`: ancestors (what it borrowed, and
 * what those borrowed, …) and descendants (who borrowed it, …) up to `depth`
 * generations each way. Caps the graph at `maxNodes` songs; anything left over
 * becomes a "+N more" node attached to the song whose relatives were cut.
 */
export function buildGraph(
  store: GraphStore,
  centerId: string,
  depth = 1,
  opts: { maxNodes?: number; mode?: AppMode } = {},
): GraphPayload | null {
  const maxNodes = opts.maxNodes ?? MAX_NODES;
  const center = store.getSong(centerId);
  if (!center) return null;
  depth = Math.max(1, Math.min(MAX_DEPTH, Math.floor(depth) || 1));

  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();
  const overflow = new Map<string, { dir: "up" | "down"; ids: Set<string> }>();

  const addNode = (id: string, generation: number) => {
    const s = store.getSong(id)!;
    const r = store.rating(id);
    nodes.set(s.id, {
      id: s.id,
      kind: "song",
      title: s.title,
      artist: s.artist,
      year: s.year,
      rating: r.rating,
      score: r.score,
      generation,
    });
  };

  const addEdge = (rel: Relation) => {
    const id = `${rel.from}|${rel.to}|${rel.type}`;
    if (edges.has(id)) return;
    const from = store.getSong(rel.from)!;
    const to = store.getSong(rel.to)!;
    edges.set(id, {
      id,
      source: rel.to,
      target: rel.from,
      type: rel.type,
      element: rel.element,
      label: relationSentence(rel, from.title, to.title),
    });
  };

  addNode(center.id, 0);
  let upFrontier = [center.id];
  let downFrontier = [center.id];
  let truncated = false;

  for (let level = 1; level <= depth; level++) {
    const nextUp: string[] = [];
    const nextDown: string[] = [];
    // Interleave so ancestors and descendants share the node budget fairly.
    const work: { id: string; dir: "up" | "down" }[] = [];
    const maxLen = Math.max(upFrontier.length, downFrontier.length);
    for (let i = 0; i < maxLen; i++) {
      if (upFrontier[i]) work.push({ id: upFrontier[i], dir: "up" });
      if (downFrontier[i]) work.push({ id: downFrontier[i], dir: "down" });
    }
    for (const { id, dir } of work) {
      const rels = dir === "up" ? store.upstream(id) : store.downstream(id);
      const sorted = [...rels].sort((a, b) => {
        const sa = store.getSong(dir === "up" ? a.to : a.from)?.year ?? 9999;
        const sb = store.getSong(dir === "up" ? b.to : b.from)?.year ?? 9999;
        return sa - sb;
      });
      for (const rel of sorted) {
        const other = dir === "up" ? rel.to : rel.from;
        if (nodes.has(other)) {
          addEdge(rel);
          continue;
        }
        if (nodes.size >= maxNodes) {
          truncated = true;
          const o = overflow.get(id) ?? { dir, ids: new Set<string>() };
          o.ids.add(other);
          overflow.set(id, o);
          continue;
        }
        addNode(other, dir === "up" ? -level : level);
        addEdge(rel);
        (dir === "up" ? nextUp : nextDown).push(other);
      }
    }
    upFrontier = nextUp;
    downFrontier = nextDown;
  }

  for (const [parentId, { dir, ids }] of overflow) {
    const parent = nodes.get(parentId)!;
    const moreId = `more:${parentId}:${dir}`;
    nodes.set(moreId, {
      id: moreId,
      kind: "more",
      title: `+${ids.size} more`,
      artist: "",
      generation: parent.generation + (dir === "up" ? -1 : 1),
      moreFor: parentId,
      moreCount: ids.size,
      year: parent.year !== undefined ? parent.year + (dir === "up" ? -1 : 1) : undefined,
    });
    edges.set(`${moreId}|edge`, {
      id: `${moreId}|edge`,
      source: dir === "up" ? moreId : parentId,
      target: dir === "up" ? parentId : moreId,
      type: "more",
      label: `${ids.size} more ${dir === "up" ? "sources" : "descendants"} — open “${parent.title}” to see them`,
    });
  }

  return {
    center: center.id,
    depth,
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    truncated,
    mode: opts.mode ?? "seed",
  };
}

/** Number of distinct songs that borrowed directly from `id`. */
export function directDescendants(store: GraphStore, id: string): number {
  return new Set(store.downstream(id).map((r) => r.from)).size;
}

/** Number of distinct songs reachable by following "borrowed by" links. */
export function allDescendants(store: GraphStore, id: string): number {
  const seen = new Set<string>([store.resolve(id)]);
  const queue = [store.resolve(id)];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const r of store.downstream(cur)) {
      if (!seen.has(r.from)) {
        seen.add(r.from);
        queue.push(r.from);
      }
    }
  }
  return seen.size - 1;
}
