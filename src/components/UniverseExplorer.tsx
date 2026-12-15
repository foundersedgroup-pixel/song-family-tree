"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SongGraph } from "./graph/SongGraph";
import { Legend } from "./graph/Legend";
import { SidePanel } from "./SidePanel";
import { Disclaimer } from "./Disclaimer";
import { SongArt } from "./SongArt";
import { SearchIcon } from "./Icons";
import type { GraphPayload } from "@/lib/types";

/** Every known song and borrowing in one force-directed mind map. */
export function UniverseExplorer({ graph }: { graph: GraphPayload }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const songs = graph.nodes.filter((n) => n.kind === "song");
  const threads = graph.edges.filter((e) => e.type === "artist").length;
  const borrowings = graph.edges.length - threads;
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return songs.filter((n) => `${n.title} ${n.artist}`.toLowerCase().includes(t)).slice(0, 6);
  }, [q, songs]);

  return (
    <div className="flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] min-h-[520px] flex-col md:h-[calc(100dvh-4rem)] md:min-h-[600px]">
      <section className="hero-wash relative z-20 shrink-0" style={{ ["--wash" as string]: "#0f3d2a" }}>
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 pb-4 pt-5 md:flex-row md:items-end md:justify-between md:px-6 md:pt-7">
          <div className="fade-up">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Mind map</p>
            <h1 className="text-3xl font-black tracking-tight sm:text-5xl">The Universe</h1>
            <p className="mt-1 text-sm text-white/80">
              <span className="font-bold text-white">{songs.length} songs</span> and{" "}
              <span className="font-bold text-white">{borrowings} borrowings</span>
              {threads > 0 ? `, plus ${threads} same-artist threads` : ""}. Bigger bubbles have more links.
              {graph.truncated ? " Showing the best-connected songs." : ""}
            </p>
            <Disclaimer className="mt-1 hidden max-w-2xl !text-white/55 md:block" />
          </div>
          <div className="relative w-full md:w-80">
            <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a song in the map"
              aria-label="Find a song in the map"
              className="h-11 w-full rounded-full bg-black/40 pl-10 pr-4 text-sm text-white ring-1 ring-white/15 backdrop-blur placeholder:text-zinc-400 focus:outline-none focus:ring-white"
            />
            {matches.length > 0 && (
              <ul className="fade-up absolute z-30 mt-2 w-full rounded-xl bg-zinc-900 p-1.5 shadow-2xl ring-1 ring-white/10">
                {matches.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(m.id);
                        setQ("");
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/10"
                    >
                      <SongArt id={m.id} title={m.title} size={36} className="!rounded" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-white">{m.title}</span>
                        <span className="block truncate text-xs text-zinc-400">{m.artist}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className="relative flex min-h-0 flex-1 overflow-hidden md:mx-4 md:mb-4 md:rounded-2xl md:ring-1 md:ring-white/10">
        <div className="relative min-w-0 flex-1">
          {songs.length ? (
            <SongGraph graph={graph} layout="force" selectedId={selected} onSelect={setSelected} onOpenMore={() => {}} />
          ) : (
            <div className="grid h-full place-items-center text-sm text-zinc-400">No songs explored yet.</div>
          )}
          <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-full bg-black/55 px-4 py-2 ring-1 ring-white/10 backdrop-blur-md md:block">
            <Legend />
          </div>
        </div>
        <SidePanel
          songId={selected}
          centerId=""
          expanded={false}
          expanding={false}
          onExpand={(id) => router.push(`/song/${encodeURIComponent(id)}`)}
          onSelect={(id) => (songs.some((n) => n.id === id) ? setSelected(id) : router.push(`/song/${encodeURIComponent(id)}`))}
          onClose={() => setSelected(null)}
          expandLabel="Open its family web"
        />
      </div>
    </div>
  );
}
