import { allDescendants, directDescendants } from "./graph";
import type { GraphStore } from "./store";
import type { Rating, Song } from "./types";

export type RankingEntry = {
  song: Song;
  rating: Rating;
  score: number;
  /** Upstream relations (things this song borrowed). */
  sources: number;
  descendants: number;
  allDescendants: number;
};

export type Rankings = {
  totalSongs: number;
  mostOriginal: RankingEntry[];
  mostInspired: RankingEntry[];
  mostInfluential: RankingEntry[];
};

export function computeRankings(store: GraphStore, limit = 25): Rankings {
  const entries: RankingEntry[] = store.allSongs().map((song) => {
    const r = store.rating(song.id);
    return {
      song,
      rating: r.rating,
      score: r.score,
      sources: store.upstream(song.id).length,
      descendants: directDescendants(store, song.id),
      allDescendants: allDescendants(store, song.id),
    };
  });
  const byYear = (a: RankingEntry, b: RankingEntry) => (a.song.year ?? 9999) - (b.song.year ?? 9999);

  // Original *and* influential: highest score among songs others borrowed from.
  const mostOriginal = entries
    .filter((e) => e.descendants > 0)
    .sort(
      (a, b) =>
        b.score - a.score || b.descendants - a.descendants || b.allDescendants - a.allDescendants || byYear(a, b),
    )
    .slice(0, limit);

  // Borrowed the most: most upstream sources, then lowest score.
  const mostInspired = entries
    .filter((e) => e.sources > 0)
    .sort((a, b) => b.sources - a.sources || a.score - b.score || byYear(a, b))
    .slice(0, limit);

  const mostInfluential = entries
    .filter((e) => e.descendants > 0)
    .sort((a, b) => b.descendants - a.descendants || b.allDescendants - a.allDescendants || byYear(a, b))
    .slice(0, limit);

  return { totalSongs: entries.length, mostOriginal, mostInspired, mostInfluential };
}
