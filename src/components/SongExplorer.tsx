"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { SongGraph } from "./graph/SongGraph";
import { Legend } from "./graph/Legend";
import { SidePanel } from "./SidePanel";
import { StaticTree } from "./StaticTree";
import { RatingBadge } from "./RatingBadge";
import { Disclaimer } from "./Disclaimer";
import { mergeGraph } from "@/lib/mergeGraph";
import { MAX_DEPTH, MAX_NODES } from "@/lib/graph";
import type { GraphPayload } from "@/lib/types";

export function SongExplorer({ initialGraph }: { initialGraph: GraphPayload }) {
  const router = useRouter();
  const [graph, setGraph] = useState(initialGraph);
  const [depth, setDepth] = useState(initialGraph.depth);
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([initialGraph.center]));
  const [expanding, setExpanding] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"graph" | "list">("graph");

  const center = graph.nodes.find((n) => n.id === graph.center)!;
  const songCount = graph.nodes.filter((n) => n.kind === "song").length;

  const changeDepth = useCallback(
    async (d: number) => {
      setDepth(d);
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/graph/${encodeURIComponent(graph.center)}?depth=${d}`);
        if (!res.ok) throw new Error(`Couldn't load the tree (${res.status}).`);
        const g = (await res.json()) as GraphPayload;
        setGraph(g);
        setExpanded(new Set([g.center]));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [graph.center],
  );

  const expand = useCallback(
    async (id: string) => {
      setExpanding(id);
      setError(null);
      try {
        const res = await fetch(`/api/graph/${encodeURIComponent(id)}?depth=1`);
        if (!res.ok) throw new Error(`Couldn't expand that branch (${res.status}).`);
        const sub = (await res.json()) as GraphPayload;
        setGraph((g) => mergeGraph(g, sub, id));
        setExpanded((s) => new Set(s).add(id));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setExpanding(null);
      }
    },
    [],
  );

  const selectOrOpen = useCallback(
    (id: string) => {
      if (graph.nodes.some((n) => n.id === id)) setSelected(id);
      else router.push(`/song/${encodeURIComponent(id)}`);
    },
    [graph.nodes, router],
  );

  const noRelatives = graph.nodes.length === 1;

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold leading-tight">{center.title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
              <span className="truncate">
                {center.artist}
                {center.year ? ` · ${center.year}` : ""}
              </span>
              {center.rating && <RatingBadge rating={center.rating} score={center.score} />}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-400">Generations</span>
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-700" role="group" aria-label="Generations each way">
              {Array.from({ length: MAX_DEPTH }, (_, i) => i + 1).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={depth === d}
                  disabled={loading}
                  onClick={() => changeDepth(d)}
                  className={`px-3 py-1.5 ${depth === d ? "bg-fuchsia-600 text-white" : "bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-700" role="group" aria-label="View">
              {(["graph", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 capitalize ${view === v ? "bg-slate-700 text-white" : "bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto mt-2 hidden max-w-6xl space-y-1 md:block">
          <Legend />
          <Disclaimer />
        </div>
        <details className="mt-2 text-xs text-slate-400 md:hidden">
          <summary className="cursor-pointer select-none">Key &amp; how ratings work</summary>
          <div className="mt-2 space-y-1">
            <Legend />
            <Disclaimer />
          </div>
        </details>
      </div>

      {error && (
        <div role="alert" className="border-b border-red-900/60 bg-red-950/50 px-4 py-2 text-sm text-red-200">
          {error}
        </div>
      )}
      {graph.truncated && (
        <div className="border-b border-slate-800 bg-slate-900/60 px-4 py-1.5 text-xs text-slate-400">
          Showing {songCount} songs (cap is {MAX_NODES}). Tap a “+N more” box to open that part of the tree.
        </div>
      )}

      <div className="relative flex h-[calc(100dvh-10.5rem)] min-h-[360px] md:h-[calc(100dvh-13rem)] md:min-h-[420px]">
        <div className="relative min-w-0 flex-1">
          {view === "graph" ? (
            <SongGraph
              graph={graph}
              selectedId={selected}
              onSelect={setSelected}
              onOpenMore={(id) => router.push(`/song/${encodeURIComponent(id)}`)}
            />
          ) : (
            <div className="h-full overflow-y-auto p-4">
              <StaticTree graph={graph} />
            </div>
          )}
          {loading && (
            <div className="absolute inset-0 grid place-items-center bg-[#0b1020]/60 text-sm text-slate-200">
              Loading {depth} generation{depth > 1 ? "s" : ""}…
            </div>
          )}
          {noRelatives && !loading && (
            <div className="pointer-events-none absolute inset-x-0 top-6 mx-auto w-fit max-w-sm rounded-lg bg-slate-900/90 px-4 py-3 text-center text-sm text-slate-300 ring-1 ring-slate-700">
              No known borrowings in either direction yet.
              {graph.mode === "seed" ? " Add a Genius token to look it up live." : " Public databases don't list any."}
            </div>
          )}
        </div>
        <SidePanel
          songId={selected}
          centerId={graph.center}
          expanded={selected ? expanded.has(selected) : false}
          expanding={expanding !== null && expanding === selected}
          onExpand={expand}
          onSelect={selectOrOpen}
          onClose={() => setSelected(null)}
        />
      </div>
    </div>
  );
}
