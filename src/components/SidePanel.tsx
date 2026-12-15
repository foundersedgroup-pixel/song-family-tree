"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { RatingBadge } from "./RatingBadge";
import { Disclaimer } from "./Disclaimer";
import { FactsSection } from "./FactsSection";
import { RELATION_COLORS } from "@/lib/relationStyle";
import type { RatingResult, Relation, Song } from "@/lib/types";

type RelatedRow = Relation & { song: Song; sentence: string };
type Detail = {
  song: Song;
  rating: RatingResult;
  upstream: RelatedRow[];
  downstream: RelatedRow[];
  links: { spotify: string; youtube: string; genius: string; wikipedia: string };
};

type LoadState = { id: string; detail?: Detail; error?: string };

export function SidePanel({
  songId,
  centerId,
  expanded,
  expanding,
  onExpand,
  onSelect,
  onClose,
}: {
  songId: string | null;
  centerId: string;
  expanded: boolean;
  expanding: boolean;
  onExpand: (id: string) => void;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<LoadState | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!songId) return;
    const ctrl = new AbortController();
    fetch(`/api/song/${encodeURIComponent(songId)}`, { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? "We couldn't find this song." : `Request failed (${res.status})`);
        setState({ id: songId, detail: (await res.json()) as Detail });
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setState({ id: songId, error: e.message || "Something went wrong." });
      });
    return () => ctrl.abort();
  }, [songId, retry]);

  if (!songId) {
    return (
      <aside className="hidden w-[360px] shrink-0 border-l border-slate-800 bg-slate-950/60 p-5 text-sm text-slate-400 md:block">
        <p className="font-medium text-slate-200">Tap any song in the tree</p>
        <p className="mt-2">
          You&apos;ll see its story, its originality rating and listen links. You can also expand its branch to grow the
          tree.
        </p>
      </aside>
    );
  }

  const current = state?.id === songId ? state : null;
  const d = current?.detail;

  return (
    <aside
      aria-label="Song details"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[62dvh] overflow-y-auto overscroll-contain rounded-t-2xl border-t border-slate-700 bg-slate-950 p-5 shadow-2xl md:static md:z-auto md:max-h-none md:w-[380px] md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:border-slate-800 md:shadow-none"
    >
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-700 md:hidden" aria-hidden />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close details"
        className="absolute right-3 top-3 rounded-full p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
      >
        ✕
      </button>

      {!current && <PanelSkeleton />}
      {current?.error && (
        <div className="space-y-3 pr-8">
          <p className="text-sm text-red-300">{current.error}</p>
          <button
            type="button"
            onClick={() => setRetry((r) => r + 1)}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700"
          >
            Try again
          </button>
        </div>
      )}
      {d && (
        <div className="space-y-5">
          <header className="pr-8">
            <h2 className="text-lg font-semibold leading-tight text-slate-50">{d.song.title}</h2>
            <p className="text-sm text-slate-400">
              {d.song.artist}
              {d.song.year ? ` · ${d.song.year}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RatingBadge rating={d.rating.rating} score={d.rating.score} size="lg" />
            </div>
            {d.rating.deductions.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs text-slate-400">
                {d.rating.deductions.map((x, i) => (
                  <li key={i}>
                    −{x.points} for {x.type}
                    {x.element ? ` (${x.element})` : ""}
                    {x.doubled ? ", doubled because it's a hook/chorus" : ""}
                  </li>
                ))}
              </ul>
            )}
            <Disclaimer className="mt-2" />
          </header>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={expanded || expanding}
              onClick={() => onExpand(d.song.id)}
              className="rounded-lg bg-fuchsia-600 px-3 py-2 text-sm font-medium text-white hover:bg-fuchsia-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300"
            >
              {expanding ? "Expanding…" : expanded ? "Branch expanded" : "Expand this branch"}
            </button>
            {d.song.id !== centerId && (
              <Link
                href={`/song/${encodeURIComponent(d.song.id)}`}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
              >
                Center the tree here
              </Link>
            )}
          </div>

          <FactsSection songId={d.song.id} />

          <RelationList title="Borrowed from" rows={d.upstream} pick={(r) => r.to} onSelect={onSelect} empty="No known sources: as far as public databases know, this one's original." />
          <RelationList title="Borrowed by" rows={d.downstream} pick={(r) => r.from} onSelect={onSelect} empty="No known songs have borrowed from this one yet." />

          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Listen &amp; read</h3>
            <div className="flex flex-wrap gap-2 text-sm">
              <ExtLink href={d.links.spotify}>Listen on Spotify</ExtLink>
              <ExtLink href={d.links.youtube}>Listen on YouTube</ExtLink>
              <ExtLink href={d.links.genius}>Genius</ExtLink>
              <ExtLink href={d.links.wikipedia}>Wikipedia</ExtLink>
            </div>
          </section>
        </div>
      )}
    </aside>
  );
}

function RelationList({
  title,
  rows,
  pick,
  onSelect,
  empty,
}: {
  title: string;
  rows: RelatedRow[];
  pick: (r: RelatedRow) => string;
  onSelect: (id: string) => void;
  empty: string;
}) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        {title} {rows.length > 0 && <span className="text-slate-500">({rows.length})</span>}
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={`${r.from}|${r.to}|${r.type}`}>
              <button
                type="button"
                onClick={() => onSelect(pick(r))}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-800/70"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: RELATION_COLORS[r.type] }} />
                <span>
                  <span className="text-slate-100">{r.sentence}</span>
                  <span className="block text-xs text-slate-500">
                    {r.song.artist}
                    {r.song.year ? ` · ${r.song.year}` : ""} · via {r.source}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-slate-500 hover:bg-slate-800"
    >
      {children} ↗
    </a>
  );
}

function PanelSkeleton() {
  return (
    <div className="animate-pulse space-y-3 pr-8" aria-label="Loading song details">
      <div className="h-5 w-2/3 rounded bg-slate-800" />
      <div className="h-4 w-1/2 rounded bg-slate-800" />
      <div className="h-6 w-28 rounded-full bg-slate-800" />
      <div className="h-20 rounded bg-slate-800" />
    </div>
  );
}
