import Link from "next/link";
import { RatingBadge } from "./RatingBadge";
import { SongArt } from "./SongArt";
import { ArrowIcon } from "./Icons";
import type { RankingEntry } from "@/lib/rankings";

export type RankingKind = "mostOriginal" | "mostInspired" | "mostInfluential";

export const RANKING_META: Record<RankingKind, { title: string; blurb: string }> = {
  mostOriginal: {
    title: "Most Original",
    blurb: "The highest originality scores among songs others have borrowed from: original and influential.",
  },
  mostInspired: {
    title: "Most Inspired",
    blurb: "Songs built from the most borrowed parts: the most known sources, then the lowest score.",
  },
  mostInfluential: {
    title: "Most Influential",
    blurb: "Songs with the most direct descendants (ties broken by all generations below).",
  },
};

function stat(kind: RankingKind, e: RankingEntry) {
  if (kind === "mostInspired") return `${e.sources} source${e.sources === 1 ? "" : "s"}`;
  const all = e.allDescendants > e.descendants ? ` · ${e.allDescendants} in all` : "";
  return `${e.descendants} descendant${e.descendants === 1 ? "" : "s"}${all}`;
}

/** Track-list style ranking rows. */
export function RankingList({ kind, entries, compact = false }: { kind: RankingKind; entries: RankingEntry[]; compact?: boolean }) {
  if (!entries.length) {
    return <p className="px-2 text-sm text-zinc-500">Nothing here yet. Explore a few songs and check back.</p>;
  }
  return (
    <ol>
      {entries.map((e, i) => (
        <li key={e.song.id}>
          <Link
            href={`/song/${encodeURIComponent(e.song.id)}`}
            className="group flex items-center gap-3 rounded-md px-2 py-2 transition hover:bg-white/[0.08] focus:outline-none focus-visible:bg-white/10"
          >
            <span className="relative grid w-6 shrink-0 place-items-center text-sm tabular-nums text-zinc-400">
              <span className="group-hover:opacity-0">{i + 1}</span>
              <ArrowIcon size={16} className="absolute text-white opacity-0 group-hover:opacity-100" />
            </span>
            <SongArt id={e.song.id} title={e.song.title} size={compact ? 40 : 48} className="!rounded" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-white group-hover:underline">{e.song.title}</span>
              <span className="block truncate text-xs text-zinc-400">
                {e.song.artist}
                {e.song.year ? ` · ${e.song.year}` : ""}
                {compact ? "" : <span className="sm:hidden"> · {stat(kind, e)}</span>}
              </span>
            </span>
            {compact ? (
              <span className="shrink-0 text-xs text-zinc-400">{stat(kind, e)}</span>
            ) : (
              <>
                <span className="hidden w-44 shrink-0 text-right text-sm text-zinc-400 sm:block">{stat(kind, e)}</span>
                <RatingBadge rating={e.rating} score={e.score} />
              </>
            )}
          </Link>
        </li>
      ))}
    </ol>
  );
}
