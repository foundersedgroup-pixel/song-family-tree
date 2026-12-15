import type { GraphStore } from "./store";
import { norm, splitArtists } from "./text";
import type { RelationType, Song } from "./types";

export type PathStep = {
  song: Song;
  /** How we got here from the previous step (absent for the first step). */
  via?:
    | { kind: "borrowed-from"; type: RelationType; element?: string } // previous song borrowed from this one
    | { kind: "borrowed-by"; type: RelationType; element?: string } // this song borrowed from the previous one
    | { kind: "same-artist"; artist: string };
};

export type PathResult = { found: boolean; steps: PathStep[]; explored: number };

/**
 * Shortest borrowing chain between two songs (six-degrees style), treating
 * every borrowing as a two-way link. Optionally lets the chain jump between
 * two songs by the same artist.
 */
export function findPath(
  store: GraphStore,
  fromId: string,
  toId: string,
  opts: { artistHops?: boolean; maxVisited?: number } = {},
): PathResult {
  const start = store.getSong(fromId);
  const goal = store.getSong(toId);
  if (!start || !goal) return { found: false, steps: [], explored: 0 };
  if (start.id === goal.id) return { found: true, steps: [{ song: start }], explored: 1 };

  const byArtist = new Map<string, string[]>();
  if (opts.artistHops) {
    for (const s of store.allSongs()) {
      for (const a of splitArtists(s.artist)) {
        const k = norm(a);
        if (!byArtist.has(k)) byArtist.set(k, []);
        byArtist.get(k)!.push(s.id);
      }
    }
  }

  const prev = new Map<string, { from: string; via: NonNullable<PathStep["via"]> }>();
  const seen = new Set([start.id]);
  const queue = [start.id];
  const maxVisited = opts.maxVisited ?? 20000;

  while (queue.length && seen.size < maxVisited) {
    const cur = queue.shift()!;
    const neighbors: { id: string; via: NonNullable<PathStep["via"]> }[] = [];
    for (const r of store.upstream(cur)) neighbors.push({ id: r.to, via: { kind: "borrowed-from", type: r.type, element: r.element } });
    for (const r of store.downstream(cur)) neighbors.push({ id: r.from, via: { kind: "borrowed-by", type: r.type, element: r.element } });
    if (opts.artistHops) {
      const s = store.getSong(cur)!;
      for (const a of splitArtists(s.artist)) {
        for (const id of byArtist.get(norm(a)) ?? []) if (id !== cur) neighbors.push({ id, via: { kind: "same-artist", artist: a } });
      }
    }
    for (const n of neighbors) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      prev.set(n.id, { from: cur, via: n.via });
      if (n.id === goal.id) {
        const steps: PathStep[] = [];
        let at: string | undefined = goal.id;
        while (at) {
          const p = prev.get(at);
          steps.unshift({ song: store.getSong(at)!, via: p?.via });
          at = p?.from;
        }
        return { found: true, steps, explored: seen.size };
      }
      queue.push(n.id);
    }
  }
  return { found: false, steps: [], explored: seen.size };
}
