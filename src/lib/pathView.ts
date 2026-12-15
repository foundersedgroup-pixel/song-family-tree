import { relationSentence } from "./graph";
import { findPath } from "./path";
import type { GraphStore } from "./store";
import type { RelationType, Song } from "./types";

export type PathView = {
  found: boolean;
  explored: number;
  totalSongs: number;
  steps: {
    song: Song;
    /** How this song connects to the previous one in the chain. */
    link?: { kind: "borrow"; type: RelationType; sentence: string } | { kind: "same-artist"; sentence: string };
  }[];
};

export function describePath(store: GraphStore, fromId: string, toId: string, artistHops: boolean): PathView {
  const p = findPath(store, fromId, toId, { artistHops });
  return {
    found: p.found,
    explored: p.explored,
    totalSongs: store.allSongs().length,
    steps: p.steps.map((step, i) => {
      const prev = p.steps[i - 1]?.song;
      const via = step.via;
      if (!prev || !via) return { song: step.song };
      if (via.kind === "same-artist") {
        return { song: step.song, link: { kind: "same-artist", sentence: `Same artist: ${via.artist}` } };
      }
      // borrowed-from: prev borrowed from this song; borrowed-by: this song borrowed from prev.
      const [from, to] = via.kind === "borrowed-from" ? [prev, step.song] : [step.song, prev];
      return {
        song: step.song,
        link: { kind: "borrow", type: via.type, sentence: relationSentence(via, from.title, to.title) },
      };
    }),
  };
}
