import { relationSentence } from "./graph";
import type { GraphStore } from "./store";
import type { Song } from "./types";

export function listenLinks(song: Song) {
  const q = `${song.title} ${song.artist}`;
  return {
    spotify: `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    youtube: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    genius: song.geniusUrl ?? `https://genius.com/search?q=${encodeURIComponent(q)}`,
    wikipedia: song.wikipediaUrl ?? `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(`${song.title} ${song.artist} song`)}`,
  };
}

export function songDetail(store: GraphStore, id: string) {
  const song = store.getSong(id)!;
  const rating = store.rating(song.id);
  const describe = (fromId: string, toId: string, type: Parameters<typeof relationSentence>[0]) => {
    const from = store.getSong(fromId)!;
    const to = store.getSong(toId)!;
    return relationSentence(type, from.title, to.title);
  };
  return {
    song,
    rating,
    upstream: store.upstream(song.id).map((r) => ({ ...r, song: store.getSong(r.to)!, sentence: describe(r.from, r.to, r) })),
    downstream: store.downstream(song.id).map((r) => ({ ...r, song: store.getSong(r.from)!, sentence: describe(r.from, r.to, r) })),
    links: listenLinks(song),
  };
}
