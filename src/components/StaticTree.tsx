import Link from "next/link";
import { RatingBadge } from "./RatingBadge";
import { SongArt } from "./SongArt";
import { RELATION_COLORS } from "@/lib/relationStyle";
import { shortRelationLabel } from "@/lib/graph";
import type { GraphPayload, GraphNode, GraphEdge } from "@/lib/types";

/**
 * A plain, server-rendered view of a family tree: ancestors above, the song in
 * the middle, descendants below, grouped by generation. Works without
 * JavaScript and doubles as the accessible "list view".
 */
export function StaticTree({ graph }: { graph: GraphPayload }) {
  // Group by generation; same-generation relatives (siblings, cousins) get their own group after the song itself.
  const SIBLINGS = 0.5;
  const byGen = new Map<number, GraphNode[]>();
  for (const n of graph.nodes) {
    const g = n.generation === 0 && n.id !== graph.center ? SIBLINGS : n.generation;
    if (!byGen.has(g)) byGen.set(g, []);
    byGen.get(g)!.push(n);
  }
  const gens = [...byGen.keys()].sort((a, b) => a - b);
  const edgeInto = (n: GraphNode): GraphEdge | undefined =>
    graph.edges.find((e) => (n.generation < 0 ? e.source === n.id : e.target === n.id) && e.type !== "more" && e.type !== "artist");

  return (
    <ol className="space-y-6">
      {gens.map((g) => (
        <li key={g}>
          <h3 className="mb-3 text-lg font-black tracking-tight text-white">
            {g === 0
              ? "This song"
              : g === SIBLINGS
                ? "Siblings & cousins · same generation"
                : g < 0
                  ? `Ancestors · ${-g} generation${g < -1 ? "s" : ""} back`
                  : `Descendants · generation ${g}`}
          </h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {byGen
              .get(g)!
              .sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
              .map((n) => {
                const e = edgeInto(n);
                if (n.kind === "more") {
                  return (
                    <li key={n.id}>
                      <Link
                        href={`/song/${encodeURIComponent(n.moreFor!)}`}
                        className="block rounded-lg border border-dashed border-zinc-600 p-3 text-sm text-zinc-300 transition hover:border-zinc-400 hover:bg-white/5"
                      >
                        {n.title} — open the parent song to see them
                      </Link>
                    </li>
                  );
                }
                return (
                  <li key={n.id}>
                    <Link
                      href={`/song/${encodeURIComponent(n.id)}`}
                      className={`tile flex gap-3 rounded-lg p-3 ${g === 0 ? "bg-accent/15 ring-1 ring-accent/50" : "bg-card"}`}
                    >
                      <SongArt id={n.id} title={n.title} size={56} />
                      <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{n.title}</div>
                          <div className="truncate text-sm text-zinc-400">
                            {n.artist}
                            {n.year ? ` · ${n.year}` : ""}
                          </div>
                        </div>
                        {n.rating && <RatingBadge rating={n.rating} score={n.score} />}
                      </div>
                      {e && e.type !== "more" && e.type !== "artist" && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-300">
                          <span className="h-2 w-2 rounded-full" style={{ background: RELATION_COLORS[e.type] }} />
                          {g < 0 ? "source: " : ""}
                          {shortRelationLabel({ type: e.type, element: e.element })}
                        </div>
                      )}
                      </div>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
