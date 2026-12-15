"use client";

import { useCallback, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SongGraph, type GraphLayout } from "./graph/SongGraph";
import { Legend } from "./graph/Legend";
import { SidePanel } from "./SidePanel";
import { StaticTree } from "./StaticTree";
import { RatingBadge } from "./RatingBadge";
import { Disclaimer } from "./Disclaimer";
import { SongArt } from "./SongArt";
import { ExternalIcon } from "./Icons";
import { mergeGraph } from "@/lib/mergeGraph";
import { MAX_DEPTH, MAX_NODES } from "@/lib/graph";
import { songArt } from "@/lib/art";
import { listenLinks } from "@/lib/songDetail";
import type { GraphPayload } from "@/lib/types";

type View = GraphLayout | "list";
type Scope = "web" | "lineage";

export function SongExplorer({ initialGraph }: { initialGraph: GraphPayload }) {
  const router = useRouter();
  const [graph, setGraph] = useState(initialGraph);
  const [depth, setDepth] = useState(initialGraph.depth);
  const [scope, setScope] = useState<Scope>(initialGraph.scope ?? "web");
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([initialGraph.center]));
  const [expanding, setExpanding] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("web");

  const center = graph.nodes.find((n) => n.id === graph.center)!;
  const songCount = graph.nodes.filter((n) => n.kind === "song").length;
  const linkCount = graph.edges.filter((e) => e.type !== "more" && e.type !== "artist").length;
  const art = songArt(center.id);
  const links = listenLinks({ id: center.id, title: center.title, artist: center.artist });

  const reload = useCallback(
    async (d: number, s: Scope) => {
      setDepth(d);
      setScope(s);
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/graph/${encodeURIComponent(graph.center)}?depth=${d}&scope=${s}`);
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
        const res = await fetch(`/api/graph/${encodeURIComponent(id)}?depth=1&scope=${scope}`);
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
    [scope],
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
    // Fills the screen under the header (and above the phone tab bar), with the graph taking whatever the hero leaves.
    <div className="flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] min-h-[560px] flex-col md:h-[calc(100dvh-4rem)] md:min-h-[640px]">
      {/* Hero */}
      <section className="hero-wash relative shrink-0" style={{ "--wash": art.base } as CSSProperties}>
        <div className="mx-auto flex max-w-[1400px] items-end gap-3 px-4 pb-3 pt-4 md:gap-6 md:px-6 md:pb-4 md:pt-7">
          <SongArt
            id={center.id}
            title={center.title}
            size={176}
            className="!h-16 !w-16 shadow-[0_12px_48px_rgba(0,0,0,0.6)] sm:!h-28 sm:!w-28 md:!h-36 md:!w-36"
          />
          <div className="min-w-0 flex-1 fade-up">
            <p className="hidden text-[11px] font-bold uppercase tracking-[0.18em] text-white/80 sm:block">Song family</p>
            <h1 className="line-clamp-2 text-xl font-black leading-[1.05] tracking-tight text-white sm:mt-1 sm:text-4xl md:text-5xl">
              {center.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/85 sm:text-sm">
              <span className="font-bold text-white">{center.artist}</span>
              {center.year && <Dot>{center.year}</Dot>}
              <span className="hidden items-center gap-2 sm:inline-flex">
                <Dot>
                  {songCount - 1} relative{songCount === 2 ? "" : "s"}
                </Dot>
                <Dot>
                  {linkCount} link{linkCount === 1 ? "" : "s"}
                </Dot>
              </span>
              {center.rating && (
                <span className="sm:ml-1">
                  <RatingBadge rating={center.rating} score={center.score} />
                </span>
              )}
            </div>
            <Disclaimer className="mt-1.5 hidden max-w-2xl !text-white/55 md:block" />
          </div>
        </div>

        {/* Controls */}
        <div className="mx-auto flex max-w-[1400px] items-center gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:flex-wrap md:px-6">
          <a
            href={links.spotify}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-black shadow-[0_8px_24px_rgba(30,215,96,0.3)] transition hover:scale-105 hover:bg-accent-strong md:px-5"
          >
            <span className="sm:hidden">Listen</span>
            <span className="hidden sm:inline">Listen on Spotify</span> <ExternalIcon size={15} />
          </a>
          <span className="mx-1 hidden h-6 w-px bg-white/15 sm:block" aria-hidden />
          <ChipGroup label="View">
            {(["web", "timeline", "list"] as const).map((v) => (
              <Chip key={v} active={view === v} onClick={() => setView(v)}>
                {v === "web" ? "Web" : v === "timeline" ? "Timeline" : "List"}
              </Chip>
            ))}
          </ChipGroup>
          <ChipGroup label="Connections">
            <Chip active={scope === "web"} disabled={loading} onClick={() => reload(depth, "web")} title="Siblings and cousins too">
              Whole web
            </Chip>
            <Chip active={scope === "lineage"} disabled={loading} onClick={() => reload(depth, "lineage")} title="Straight up and down only">
              Direct line
            </Chip>
          </ChipGroup>
          <ChipGroup label="Steps out">
            {Array.from({ length: MAX_DEPTH }, (_, i) => i + 1).map((d) => (
              <Chip key={d} active={depth === d} disabled={loading} onClick={() => reload(d, scope)} title={`${d} step${d > 1 ? "s" : ""} out`}>
                {d}
              </Chip>
            ))}
          </ChipGroup>
        </div>
      </section>

      {error && (
        <div role="alert" className="mx-4 mb-2 rounded-lg bg-rose-950/60 px-4 py-2 text-sm text-rose-200 ring-1 ring-rose-800/60 md:mx-6">
          {error}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden md:mx-4 md:mb-4 md:rounded-2xl md:ring-1 md:ring-white/10">
        <div className="relative min-w-0 flex-1">
          {view === "list" ? (
            <div className="h-full overflow-y-auto bg-surface p-4">
              <StaticTree graph={graph} />
            </div>
          ) : (
            <SongGraph
              graph={graph}
              layout={view}
              selectedId={selected}
              onSelect={setSelected}
              onOpenMore={(id) => router.push(`/song/${encodeURIComponent(id)}`)}
            />
          )}

          {/* Floating key: always visible on desktop, tap-to-open on phones */}
          {view !== "list" && (
            <>
              <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-full bg-black/55 px-4 py-2 ring-1 ring-white/10 backdrop-blur-md md:block">
                <Legend />
              </div>
              <details className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-xl bg-black/60 text-xs text-zinc-300 ring-1 ring-white/10 backdrop-blur-md md:hidden">
                <summary className="cursor-pointer select-none list-none px-3 py-1.5 font-semibold text-zinc-200 [&::-webkit-details-marker]:hidden">
                  Key &amp; ratings
                </summary>
                <div className="space-y-1.5 px-3 pb-3">
                  <Legend />
                  <Disclaimer className="!text-zinc-500" />
                </div>
              </details>
            </>
          )}

          {graph.truncated && (
            <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-[11px] text-zinc-400 backdrop-blur">
              Showing {songCount} songs (cap {MAX_NODES}). Tap a “+N” bubble to open more.
            </div>
          )}
          {loading && (
            <div className="absolute inset-0 grid place-items-center bg-black/50 backdrop-blur-[2px]">
              <div className="flex flex-col items-center gap-3 text-sm text-zinc-200">
                <span className="eq" aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                Tracing {depth} step{depth > 1 ? "s" : ""} out…
              </div>
            </div>
          )}
          {noRelatives && !loading && (
            <div className="pointer-events-none absolute inset-x-0 top-20 mx-auto w-fit max-w-sm rounded-xl bg-zinc-900/90 px-4 py-3 text-center text-sm text-zinc-300 ring-1 ring-white/10">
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

function Dot({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden className="text-white/50">•</span>
      <span>{children}</span>
    </>
  );
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/30 p-1 ring-1 ring-white/10 backdrop-blur" role="group" aria-label={label}>
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  disabled,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`h-8 min-w-8 rounded-full px-3 text-[13px] font-semibold transition disabled:opacity-50 ${
        active ? "bg-white text-black" : "text-zinc-200 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
