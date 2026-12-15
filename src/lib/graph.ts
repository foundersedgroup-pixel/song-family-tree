import type { GraphStore } from "./store";
import { artistLinks } from "./artistLinks";
import type { AppMode, GraphEdge, GraphNode, GraphPayload, Relation, RelationType } from "./types";

export const MAX_NODES = 60;
export const MAX_DEPTH = 3;

/**
 * "lineage": straight up (sources of sources) and straight down (borrowers of
 * borrowers) from the center.
 * "web": follows every relation in both directions at each step, so siblings
 * (other songs that borrowed the same source) and cousins show up too.
 */
export type GraphScope = "lineage" | "web";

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
  opts: { maxNodes?: number; mode?: AppMode; scope?: GraphScope } = {},
): GraphPayload | null {
  const maxNodes = opts.maxNodes ?? MAX_NODES;
  const scope = opts.scope ?? "lineage";
  const center = store.getSong(centerId);
  if (!center) return null;
  depth = Math.max(1, Math.min(MAX_DEPTH, Math.floor(depth) || 1));

  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();
  // Keyed by `${parentId}|${dir}` so one song can overflow both ways.
  const overflow = new Map<string, { parentId: string; dir: "up" | "down"; ids: Set<string> }>();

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
  let truncated = false;

  // Each frontier item says which way(s) to keep walking from that song.
  type Step = { id: string; dir: "up" | "down" | "both" };
  let frontier: Step[] = [{ id: center.id, dir: "both" }];

  for (let level = 1; level <= depth && frontier.length; level++) {
    // Interleave ups and downs so ancestors and descendants share the node budget fairly.
    const work: { id: string; dir: "up" | "down" }[] = [];
    for (const step of frontier) {
      if (step.dir !== "down") work.push({ id: step.id, dir: "up" });
      if (step.dir !== "up") work.push({ id: step.id, dir: "down" });
    }
    const ups = work.filter((w) => w.dir === "up");
    const downs = work.filter((w) => w.dir === "down");
    const ordered: typeof work = [];
    for (let i = 0; i < Math.max(ups.length, downs.length); i++) {
      if (ups[i]) ordered.push(ups[i]);
      if (downs[i]) ordered.push(downs[i]);
    }

    const next: Step[] = [];
    for (const { id, dir } of ordered) {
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
          const key = `${id}|${dir}`;
          const o = overflow.get(key) ?? { parentId: id, dir, ids: new Set<string>() };
          o.ids.add(other);
          overflow.set(key, o);
          continue;
        }
        const gen = nodes.get(id)!.generation + (dir === "up" ? -1 : 1);
        addNode(other, gen);
        addEdge(rel);
        next.push({ id: other, dir: scope === "web" ? "both" : dir });
      }
    }
    frontier = next;
  }

  // Every relation between two songs already on screen, even ones the walk
  // didn't travel (e.g. two descendants where one also borrowed from the other).
  for (const id of nodes.keys()) {
    for (const rel of store.upstream(id)) if (nodes.has(rel.to)) addEdge(rel);
  }

  for (const { parentId, dir, ids } of overflow.values()) {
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
      moreDir: dir,
    });
    edges.set(`${moreId}|edge`, {
      id: `${moreId}|edge`,
      source: dir === "up" ? moreId : parentId,
      target: dir === "up" ? parentId : moreId,
      type: "more",
      label: `${ids.size} more ${dir === "up" ? "sources" : "descendants"}. Open “${parent.title}” to see them`,
    });
  }

  // In the web view, also thread together on-screen songs that share an artist.
  const allEdges = [...edges.values()];
  if (scope === "web") {
    const songs = [...nodes.values()].filter((n) => n.kind === "song");
    allEdges.push(...artistLinks(songs, allEdges));
  }

  return {
    center: center.id,
    depth,
    nodes: [...nodes.values()],
    edges: allEdges,
    truncated,
    mode: opts.mode ?? "seed",
    scope,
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
