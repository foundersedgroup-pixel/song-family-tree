import { geniusEnabled, getGeniusSong, mapGeniusSong, searchGenius } from "./clients/genius";
import { findRecording, getRecordingRelations, musicbrainzEnabled } from "./clients/musicbrainz";
import { getStore, type GraphStore } from "./store";
import { norm, slugify, splitArtists } from "./text";
import type { AppMode, Song } from "./types";

export function appMode(): AppMode {
  return geniusEnabled() ? "live" : "seed";
}

export type SearchItem = Pick<Song, "id" | "title" | "artist" | "year"> & { source: "local" | "genius" };

/** Songs we already know (seed + cache) first, then Genius results in live mode. */
export async function searchSongs(q: string, store: GraphStore = getStore()): Promise<SearchItem[]> {
  const local: SearchItem[] = store.search(q, 8).map((s) => ({ id: s.id, title: s.title, artist: s.artist, year: s.year, source: "local" }));
  let remote: SearchItem[] = [];
  try {
    remote = (await searchGenius(q)).map((h) => {
      const known = store.getSong(h.id) ?? store.findByTitleArtist(h.title, h.artist);
      return known
        ? { id: known.id, title: known.title, artist: known.artist, year: known.year, source: "local" as const }
        : { id: h.id, title: h.title, artist: h.artist, year: h.year, source: "genius" as const };
    });
  } catch (err) {
    console.warn("[search] Genius search failed:", (err as Error).message);
  }
  const seen = new Set<string>();
  return [...local, ...remote].filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true))).slice(0, 12);
}

/** Pull a Genius song and its relationships into the store. Returns the canonical id. */
async function ingestGenius(geniusId: number, store: GraphStore): Promise<string | null> {
  const raw = await getGeniusSong(geniusId);
  if (!raw) return null;
  const { song, relations } = mapGeniusSong(raw);
  const id = store.addSong(song);
  for (const r of relations) {
    const otherId = store.addSong(r.related);
    store.addRelation({
      from: r.borrower === "self" ? id : otherId,
      to: r.borrower === "self" ? otherId : id,
      type: r.type,
      source: "genius",
    });
  }
  store.markExpanded(id);
  return id;
}

/** Find the Genius id for a song we know only by title/artist (e.g. a seed song). */
async function findGeniusId(song: Song): Promise<number | null> {
  if (song.geniusId) return song.geniusId;
  const primary = splitArtists(song.artist)[0] ?? song.artist;
  const hits = await searchGenius(`${song.title} ${primary}`);
  const nt = norm(song.title);
  const artists = splitArtists(song.artist).map(norm);
  const hit = hits.find((h) => norm(h.title) === nt && splitArtists(h.artist).some((a) => artists.includes(norm(a))));
  return hit?.geniusId ?? null;
}

/**
 * Make sure we've fetched live relationships for a song (once; cached).
 * In seed mode this is a no-op. Failures are logged, never thrown, so a flaky
 * API never breaks the page: we just show what we have.
 */
export async function ensureRelations(
  id: string,
  opts: { musicbrainz?: boolean } = {},
  store: GraphStore = getStore(),
): Promise<void> {
  const song = store.getSong(id);
  if (!song || !geniusEnabled() || store.isExpanded(song.id)) return;
  try {
    const gid = await findGeniusId(song);
    if (gid) await ingestGenius(gid, store);
    if (opts.musicbrainz && musicbrainzEnabled()) await enrichFromMusicBrainz(song.id, store);
    store.markExpanded(song.id);
  } catch (err) {
    console.warn(`[live] could not expand ${song.id}:`, (err as Error).message);
  }
}

/** Fill the release year and add recording-level sample/remix links from MusicBrainz. */
async function enrichFromMusicBrainz(id: string, store: GraphStore) {
  const song = store.getSong(id)!;
  const match = await findRecording(song.title, song.artist);
  if (!match) return;
  store.addSong({ ...song, mbid: song.mbid ?? match.mbid, year: song.year ?? match.year });
  const self = store.getSong(id)!;
  if (!self.year) return; // we order borrower/source by year; without one we can't
  for (const rel of await getRecordingRelations(match.mbid)) {
    if (!rel.year || rel.year === self.year) continue;
    const otherId = store.addSong({ id: `mb-${rel.mbid}`, title: rel.title, artist: rel.artist, year: rel.year, mbid: rel.mbid });
    const selfIsNewer = self.year > rel.year;
    store.addRelation({
      from: selfIsNewer ? id : otherId,
      to: selfIsNewer ? otherId : id,
      type: rel.type,
      source: "musicbrainz",
    });
  }
}

/**
 * Resolve any id the UI may hand us (seed slug, cached id, alias, or a Genius
 * search result "g-123" we haven't stored yet) to a canonical stored id.
 */
export async function resolveSongId(rawId: string, store: GraphStore = getStore()): Promise<string | null> {
  const id = decodeURIComponent(rawId);
  const known = store.getSong(id);
  if (known) return known.id;
  const m = id.match(/^g-(\d+)$/);
  if (m && geniusEnabled()) {
    try {
      return await ingestGenius(Number(m[1]), store);
    } catch (err) {
      console.warn(`[live] could not load Genius song ${m[1]}:`, (err as Error).message);
    }
  }
  return null;
}

/**
 * Before drawing a tree, fetch relationships for the center (with MusicBrainz)
 * and for the songs in the inner generations, breadth-first, up to a budget so
 * one request never fans out into hundreds of API calls.
 */
export async function prepareGraph(
  centerId: string,
  depth: number,
  store: GraphStore = getStore(),
  budget = 12,
  scope: "lineage" | "web" = "lineage",
) {
  if (!geniusEnabled()) return;
  await ensureRelations(centerId, { musicbrainz: true }, store);
  let frontier = [{ id: centerId, dir: "both" as "up" | "down" | "both" }];
  const seen = new Set([centerId]);
  for (let level = 1; level < depth && budget > 0; level++) {
    const next: typeof frontier = [];
    for (const { id, dir } of frontier) {
      const ups = dir !== "down" ? store.upstream(id).map((r) => ({ id: r.to, dir: "up" as const })) : [];
      const downs = dir !== "up" ? store.downstream(id).map((r) => ({ id: r.from, dir: "down" as const })) : [];
      for (const n of [...ups, ...downs]) {
        if (seen.has(n.id)) continue;
        seen.add(n.id);
        next.push(scope === "web" ? { id: n.id, dir: "both" } : n);
      }
    }
    const batch = next.slice(0, budget);
    budget -= batch.length;
    for (let i = 0; i < batch.length; i += 4) {
      await Promise.all(batch.slice(i, i + 4).map((n) => ensureRelations(n.id, {}, store)));
    }
    frontier = next;
  }
}

export function randomLineage(store: GraphStore = getStore()) {
  const ls = store.lineages();
  return ls[Math.floor(Math.random() * ls.length)];
}

export { slugify };
