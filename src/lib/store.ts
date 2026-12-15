import seedJson from "@data/seed.json";
import { getPersist, type Persist } from "./db";
import { rateSong } from "./rating";
import { norm, songKeys } from "./text";
import type { Lineage, RatingResult, Relation, SeedData, Song } from "./types";

const seed = seedJson as SeedData;

export interface GraphSource {
  getSong(id: string): Song | undefined;
  allSongs(): Song[];
  upstream(id: string): Relation[];
  downstream(id: string): Relation[];
  allRelations(): Relation[];
}

const relKey = (r: Pick<Relation, "from" | "to" | "type">) => `${r.from}|${r.to}|${r.type}`;

/**
 * The in-memory graph of every song we know about: the bundled seed data plus
 * anything fetched live and persisted in SQLite. Writes go to both.
 */
export class GraphStore implements GraphSource {
  private songs = new Map<string, Song>();
  private aliases = new Map<string, string>();
  private keyIndex = new Map<string, string>();
  private rels = new Map<string, Relation>();
  private up = new Map<string, Set<string>>();
  private down = new Map<string, Set<string>>();
  private expanded = new Set<string>();
  private scoreCache = new Map<string, RatingResult>();

  constructor(
    data: SeedData,
    private persist?: Persist,
  ) {
    for (const s of data.songs) this.addSong(s, false);
    for (const r of data.relations) this.addRelation(r, false);
    if (persist) {
      for (const s of persist.loadSongs()) this.addSong(s, false);
      for (const [a, id] of persist.loadAliases()) this.aliases.set(a, id);
      for (const r of persist.loadRelations()) this.addRelation(r, false);
      for (const id of persist.loadExpanded()) this.expanded.add(id);
    }
  }

  resolve(id: string): string {
    let cur = id;
    for (let i = 0; i < 5 && !this.songs.has(cur) && this.aliases.has(cur); i++) cur = this.aliases.get(cur)!;
    return cur;
  }

  getSong(id: string): Song | undefined {
    return this.songs.get(this.resolve(id));
  }

  allSongs(): Song[] {
    return [...this.songs.values()];
  }

  allRelations(): Relation[] {
    return [...this.rels.values()];
  }

  upstream(id: string): Relation[] {
    return [...(this.up.get(this.resolve(id)) ?? [])].map((k) => this.rels.get(k)!);
  }

  downstream(id: string): Relation[] {
    return [...(this.down.get(this.resolve(id)) ?? [])].map((k) => this.rels.get(k)!);
  }

  findByTitleArtist(title: string, artist: string): Song | undefined {
    for (const k of songKeys(title, artist)) {
      const id = this.keyIndex.get(k);
      if (id) return this.songs.get(id);
    }
    return undefined;
  }

  /**
   * Add or merge a song. If a song with the same title and artist exists
   * (e.g. a seed song we now found on Genius), the new fields are merged into
   * it and the new id becomes an alias. Returns the canonical id.
   */
  addSong(song: Song, persist = true): string {
    const existing = this.songs.get(song.id) ?? this.findByTitleArtist(song.title, song.artist);
    if (existing) {
      const merged: Song = { ...song, ...stripUndefined(existing), id: existing.id };
      if (!existing.year && song.year) merged.year = song.year;
      for (const f of ["geniusId", "geniusUrl", "mbid", "wikipediaUrl"] as const) {
        if (!existing[f] && song[f]) (merged as Record<string, unknown>)[f] = song[f];
      }
      this.songs.set(existing.id, merged);
      if (song.id !== existing.id) this.setAlias(song.id, existing.id, persist);
      if (persist) this.persist?.saveSong(merged);
      return existing.id;
    }
    this.songs.set(song.id, song);
    for (const k of songKeys(song.title, song.artist)) if (!this.keyIndex.has(k)) this.keyIndex.set(k, song.id);
    if (persist) this.persist?.saveSong(song);
    return song.id;
  }

  setAlias(alias: string, id: string, persist = true) {
    if (alias === id) return;
    this.aliases.set(alias, id);
    if (persist) this.persist?.saveAlias(alias, id);
  }

  addRelation(rel: Relation, persist = true): boolean {
    const r = { ...rel, from: this.resolve(rel.from), to: this.resolve(rel.to) };
    if (r.from === r.to || !this.songs.has(r.from) || !this.songs.has(r.to)) return false;
    const k = relKey(r);
    const prev = this.rels.get(k);
    if (prev) {
      if (!prev.element && r.element) {
        prev.element = r.element;
        if (persist) this.persist?.saveRelation(prev);
      }
      return false;
    }
    this.rels.set(k, r);
    if (!this.up.has(r.from)) this.up.set(r.from, new Set());
    if (!this.down.has(r.to)) this.down.set(r.to, new Set());
    this.up.get(r.from)!.add(k);
    this.down.get(r.to)!.add(k);
    this.scoreCache.delete(r.from);
    if (persist) this.persist?.saveRelation(r);
    return true;
  }

  isExpanded(id: string) {
    return this.expanded.has(this.resolve(id));
  }

  markExpanded(id: string) {
    const rid = this.resolve(id);
    this.expanded.add(rid);
    this.persist?.saveExpanded(rid);
  }

  /** Originality from upstream relations; memoized and written to the scores table. */
  rating(id: string): RatingResult {
    const rid = this.resolve(id);
    const cached = this.scoreCache.get(rid);
    if (cached) return cached;
    const up = this.upstream(rid);
    const result = rateSong(up);
    this.scoreCache.set(rid, result);
    try {
      this.persist?.saveScore(rid, result.score, result.rating, up.length);
    } catch {
      /* scores are a cache; ignore write failures */
    }
    return result;
  }

  search(q: string, limit = 10): Song[] {
    const nq = norm(q);
    if (!nq) return [];
    const terms = nq.split(" ");
    const scored: { s: Song; score: number }[] = [];
    for (const s of this.songs.values()) {
      const t = norm(s.title);
      const a = norm(s.artist);
      const hay = `${t} ${a}`;
      if (!terms.every((term) => hay.includes(term))) continue;
      let score = 0;
      if (t === nq) score += 100;
      else if (t.startsWith(nq)) score += 60;
      else if (t.includes(nq)) score += 40;
      if (a.includes(nq)) score += 20;
      score += Math.min(this.downstream(s.id).length, 10);
      scored.push({ s, score });
    }
    return scored.sort((x, y) => y.score - x.score).slice(0, limit).map((x) => x.s);
  }

  lineages(): Lineage[] {
    return seed.lineages;
  }

  persistInfo() {
    return { kind: this.persist?.kind ?? "none", location: this.persist?.location ?? "" };
  }
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

const g = globalThis as unknown as { __sftStore?: GraphStore };

export function getStore(): GraphStore {
  if (!g.__sftStore) g.__sftStore = new GraphStore(seed, getPersist());
  return g.__sftStore;
}

export function seedStore(): GraphStore {
  return new GraphStore(seed);
}

export { seed };
