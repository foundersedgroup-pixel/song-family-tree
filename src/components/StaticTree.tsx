import Link from "next/link";
import { RatingBadge } from "./RatingBadge";
import { RELATION_COLORS } from "@/lib/relationStyle";
import { shortRelationLabel } from "@/lib/graph";
import type { GraphPayload, GraphNode, GraphEdge } from "@/lib/types";

/**
 * A plain, server-rendered view of a family tree: ancestors above, the song in
 * the middle, descendants below, grouped by generation. Works without
 * JavaScript and doubles as the accessible "list view".
 */
export function StaticTree({ graph }: { graph: GraphPayload }) {
  const byGen = new Map<number, GraphNode[]>();
  for (const n of graph.nodes) {
    if (!byGen.has(n.generation)) byGen.set(n.generation, []);
    byGen.get(n.generation)!.push(n);
  }
  const gens = [...byGen.keys()].sort((a, b) => a - b);
  const edgeInto = (n: GraphNode): GraphEdge | undefined =>
    graph.edges.find((e) => (n.generation < 0 ? e.source === n.id : e.target === n.id) && e.type !== "more");

  return (
    <ol className="space-y-6">
      {gens.map((g) => (
        <li key={g}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {g === 0 ? "This song" : g < 0 ? `Ancestors · ${-g} generation${g < -1 ? "s" : ""} back` : `Descendants · generation ${g}`}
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
                        className="block rounded-lg border border-dashed border-slate-600 p-3 text-sm text-slate-300 hover:border-slate-400"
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
                      className={`block rounded-lg border p-3 transition hover:border-slate-400 ${
                        g === 0 ? "border-fuchsia-400/60 bg-fuchsia-500/10" : "border-slate-700 bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium">{n.title}</div>
                          <div className="truncate text-sm text-slate-400">
                            {n.artist}
                            {n.year ? ` · ${n.year}` : ""}
                          </div>
                        </div>
                        {n.rating && <RatingBadge rating={n.rating} score={n.score} />}
                      </div>
                      {e && e.type !== "more" && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-300">
                          <span className="h-2 w-2 rounded-full" style={{ background: RELATION_COLORS[e.type] }} />
                          {g < 0 ? "source: " : ""}
                          {shortRelationLabel({ type: e.type, element: e.element })}
                        </div>
                      )}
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
