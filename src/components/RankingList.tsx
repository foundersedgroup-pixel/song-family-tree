import Link from "next/link";
import { RatingBadge } from "./RatingBadge";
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

export function RankingList({ kind, entries, compact = false }: { kind: RankingKind; entries: RankingEntry[]; compact?: boolean }) {
  if (!entries.length) {
    return <p className="text-sm text-slate-500">Nothing here yet. Explore a few songs and check back.</p>;
  }
  return (
    <ol className="space-y-1.5">
      {entries.map((e, i) => (
        <li key={e.song.id}>
          <Link
            href={`/song/${encodeURIComponent(e.song.id)}`}
            className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 hover:border-slate-600"
          >
            <span className="w-6 shrink-0 text-right font-mono text-sm text-slate-500">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-slate-100">{e.song.title}</span>
              <span className="block truncate text-xs text-slate-400">
                {e.song.artist}
                {e.song.year ? ` · ${e.song.year}` : ""}
                {compact ? "" : ` · ${stat(kind, e)}`}
              </span>
            </span>
            {compact ? (
              <span className="shrink-0 text-xs text-slate-400">{stat(kind, e)}</span>
            ) : (
              <RatingBadge rating={e.rating} score={e.score} />
            )}
          </Link>
        </li>
      ))}
    </ol>
  );
}
