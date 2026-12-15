"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { RatingBadge } from "./RatingBadge";
import { Disclaimer } from "./Disclaimer";
import { FactsSection } from "./FactsSection";
import { SongArt } from "./SongArt";
import { BranchIcon, CloseIcon, ExternalIcon, WebIcon } from "./Icons";
import { songArt } from "@/lib/art";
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
  expandLabel,
}: {
  songId: string | null;
  centerId: string;
  expanded: boolean;
  expanding: boolean;
  onExpand: (id: string) => void;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** Replaces "Expand this branch" (e.g. in the Universe, where it opens the song's page). */
  expandLabel?: string;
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
      <aside className="hidden w-[340px] shrink-0 bg-surface p-4 text-sm text-zinc-400 md:block">
        <div className="rounded-xl bg-card p-5">
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-accent/15 text-accent">
            <WebIcon size={26} />
          </span>
          <p className="text-base font-bold text-white">Tap any song in the web</p>
          <p className="mt-2 leading-relaxed">
            Hover to light up its connections. Tap to see its story, originality rating and listen links, then expand its
            branch to grow the web.
          </p>
        </div>
      </aside>
    );
  }

  const current = state?.id === songId ? state : null;
  const d = current?.detail;

  return (
    <aside
      aria-label="Song details"
      key={songId}
      className="sheet-up fixed inset-x-0 bottom-0 z-40 max-h-[58dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-[#161616] shadow-[0_-16px_48px_rgba(0,0,0,0.7)] ring-1 ring-white/10 md:static md:z-auto md:max-h-none md:w-[360px] md:shrink-0 md:animate-none md:rounded-none md:shadow-none md:ring-0"
      style={{ backgroundImage: `linear-gradient(180deg, color-mix(in oklab, ${songArt(songId).base} 55%, transparent) 0px, transparent 260px)` }}
    >
      <div className="sticky top-0 z-10 flex justify-center pt-2 md:hidden" aria-hidden>
        <div className="h-1.5 w-10 rounded-full bg-white/25" />
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close details"
        className="absolute right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-black/40 text-zinc-300 transition hover:scale-105 hover:bg-black/70 hover:text-white"
      >
        <CloseIcon size={18} />
      </button>
      <div className="p-4 pt-3 md:pt-5">

      {!current && <PanelSkeleton />}
      {current?.error && (
        <div className="space-y-3 pr-8">
          <p className="text-sm text-red-300">{current.error}</p>
          <button
            type="button"
            onClick={() => setRetry((r) => r + 1)}
            className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold hover:bg-white/20"
          >
            Try again
          </button>
        </div>
      )}
      {d && (
        <div className="space-y-5">
          <header>
            <div className="flex items-end gap-4 pr-10">
              <SongArt id={d.song.id} title={d.song.title} size={104} className="!rounded-lg" />
              <div className="min-w-0 pb-1">
                <h2 className="line-clamp-3 text-xl font-black leading-tight text-white">{d.song.title}</h2>
                <p className="mt-0.5 truncate text-sm font-medium text-zinc-300">
                  {d.song.artist}
                  {d.song.year ? ` · ${d.song.year}` : ""}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <RatingBadge rating={d.rating.rating} score={d.rating.score} size="lg" />
            </div>
            {d.rating.deductions.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs text-zinc-400">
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
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-black transition hover:scale-105 hover:bg-accent-strong disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-300 disabled:hover:scale-100"
            >
              <BranchIcon size={16} />
              {expandLabel ?? (expanding ? "Expanding…" : expanded ? "Branch expanded" : "Expand this branch")}
            </button>
            {d.song.id !== centerId && !expandLabel && (
              <Link
                href={`/song/${encodeURIComponent(d.song.id)}`}
                className="rounded-full px-4 py-2 text-sm font-bold text-white ring-1 ring-white/30 transition hover:scale-105 hover:ring-white"
              >
                Center the tree here
              </Link>
            )}
          </div>

          <FactsSection songId={d.song.id} />

          <RelationList title="Borrowed from" rows={d.upstream} pick={(r) => r.to} onSelect={onSelect} empty="No known sources: as far as public databases know, this one's original." />
          <RelationList title="Borrowed by" rows={d.downstream} pick={(r) => r.from} onSelect={onSelect} empty="No known songs have borrowed from this one yet." />

          <section className="rounded-xl bg-white/[0.04] p-3">
            <h3 className="mb-2 text-sm font-bold text-white">Listen &amp; read</h3>
            <div className="flex flex-wrap gap-2 text-sm">
              <ExtLink href={d.links.spotify}>Listen on Spotify</ExtLink>
              <ExtLink href={d.links.youtube}>Listen on YouTube</ExtLink>
              <ExtLink href={d.links.genius}>Genius</ExtLink>
              <ExtLink href={d.links.wikipedia}>Wikipedia</ExtLink>
            </div>
          </section>
        </div>
      )}
      </div>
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
    <section className="rounded-xl bg-white/[0.04] p-3">
      <h3 className="mb-2 text-sm font-bold text-white">
        {title} {rows.length > 0 && <span className="font-medium text-zinc-500">· {rows.length}</span>}
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">{empty}</p>
      ) : (
        <ul className="-mx-1 space-y-0.5">
          {rows.map((r) => (
            <li key={`${r.from}|${r.to}|${r.type}`}>
              <button
                type="button"
                onClick={() => onSelect(pick(r))}
                className="flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-left text-sm transition hover:bg-white/10"
              >
                <span className="relative shrink-0">
                  <SongArt id={r.song.id} title={r.song.title} size={40} className="!rounded" />
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[#1c1c1c]"
                    style={{ background: RELATION_COLORS[r.type], boxShadow: `0 0 6px ${RELATION_COLORS[r.type]}` }}
                  />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-zinc-100">{r.sentence}</span>
                  <span className="block text-xs text-zinc-500">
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
      className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 font-semibold text-zinc-100 transition hover:bg-white/20"
    >
      {children} <ExternalIcon size={13} className="opacity-70" />
    </a>
  );
}

function PanelSkeleton() {
  return (
    <div className="animate-pulse space-y-3 pr-10" aria-label="Loading song details">
      <div className="h-24 w-24 rounded-lg bg-white/10" />
      <div className="h-5 w-2/3 rounded bg-white/10" />
      <div className="h-4 w-1/2 rounded bg-white/10" />
      <div className="h-6 w-28 rounded-full bg-white/10" />
      <div className="h-20 rounded bg-white/10" />
    </div>
  );
}
