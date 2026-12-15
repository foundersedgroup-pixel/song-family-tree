import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Relation, Song } from "./types";

/**
 * Persistence for API responses, explored songs/relations, facts and scores.
 * Uses SQLite (better-sqlite3). If the native module can't load (or the disk
 * isn't writable) it falls back to an in-memory store so the app still runs.
 *
 * On Vercel the filesystem is read-only except /tmp, so the cache lives there
 * and is per-instance and short-lived. Seed data is bundled separately and is
 * always available.
 */
export interface Persist {
  kind: "sqlite" | "memory";
  location: string;
  kvGet(key: string): { value: string; fetchedAt: number } | undefined;
  kvSet(key: string, value: string): void;
  loadSongs(): Song[];
  saveSong(song: Song): void;
  loadRelations(): Relation[];
  saveRelation(rel: Relation): void;
  loadAliases(): [string, string][];
  saveAlias(alias: string, id: string): void;
  loadExpanded(): string[];
  saveExpanded(id: string): void;
  getFacts(songId: string): { json: string; createdAt: number } | undefined;
  saveFacts(songId: string, json: string): void;
  saveScore(songId: string, score: number, rating: string, upstreamCount: number): void;
}

function dbPath(): string {
  if (process.env.SFT_DB_PATH) return process.env.SFT_DB_PATH;
  if (process.env.VERCEL) return "/tmp/song-family-tree.db";
  return path.join(process.cwd(), ".cache", "song-family-tree.db");
}

function openSqlite(): Persist {
  const file = dbPath();
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv_cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, fetched_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS songs (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS relations (
      from_id TEXT NOT NULL, to_id TEXT NOT NULL, type TEXT NOT NULL, element TEXT, source TEXT NOT NULL,
      PRIMARY KEY (from_id, to_id, type)
    );
    CREATE TABLE IF NOT EXISTS aliases (alias TEXT PRIMARY KEY, id TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS expanded (id TEXT PRIMARY KEY, fetched_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS facts (song_id TEXT PRIMARY KEY, json TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS scores (
      song_id TEXT PRIMARY KEY, score INTEGER NOT NULL, rating TEXT NOT NULL,
      upstream_count INTEGER NOT NULL, computed_at INTEGER NOT NULL
    );
  `);

  const q = {
    kvGet: db.prepare("SELECT value, fetched_at AS fetchedAt FROM kv_cache WHERE key = ?"),
    kvSet: db.prepare("INSERT OR REPLACE INTO kv_cache (key, value, fetched_at) VALUES (?, ?, ?)"),
    songs: db.prepare("SELECT json FROM songs"),
    saveSong: db.prepare("INSERT OR REPLACE INTO songs (id, json) VALUES (?, ?)"),
    rels: db.prepare("SELECT from_id AS \"from\", to_id AS \"to\", type, element, source FROM relations"),
    saveRel: db.prepare(
      "INSERT INTO relations (from_id, to_id, type, element, source) VALUES (@from, @to, @type, @element, @source) " +
        "ON CONFLICT (from_id, to_id, type) DO UPDATE SET element = COALESCE(excluded.element, relations.element)",
    ),
    aliases: db.prepare("SELECT alias, id FROM aliases"),
    saveAlias: db.prepare("INSERT OR REPLACE INTO aliases (alias, id) VALUES (?, ?)"),
    expanded: db.prepare("SELECT id FROM expanded"),
    saveExpanded: db.prepare("INSERT OR REPLACE INTO expanded (id, fetched_at) VALUES (?, ?)"),
    getFacts: db.prepare("SELECT json, created_at AS createdAt FROM facts WHERE song_id = ?"),
    saveFacts: db.prepare("INSERT OR REPLACE INTO facts (song_id, json, created_at) VALUES (?, ?, ?)"),
    saveScore: db.prepare(
      "INSERT OR REPLACE INTO scores (song_id, score, rating, upstream_count, computed_at) VALUES (?, ?, ?, ?, ?)",
    ),
  };

  return {
    kind: "sqlite",
    location: file,
    kvGet: (key) => q.kvGet.get(key) as { value: string; fetchedAt: number } | undefined,
    kvSet: (key, value) => void q.kvSet.run(key, value, Date.now()),
    loadSongs: () => (q.songs.all() as { json: string }[]).map((r) => JSON.parse(r.json) as Song),
    saveSong: (song) => void q.saveSong.run(song.id, JSON.stringify(song)),
    loadRelations: () =>
      (q.rels.all() as (Relation & { element: string | null })[]).map((r) => ({
        ...r,
        element: r.element ?? undefined,
      })),
    saveRelation: (r) => void q.saveRel.run({ ...r, element: r.element ?? null }),
    loadAliases: () => (q.aliases.all() as { alias: string; id: string }[]).map((r) => [r.alias, r.id]),
    saveAlias: (alias, id) => void q.saveAlias.run(alias, id),
    loadExpanded: () => (q.expanded.all() as { id: string }[]).map((r) => r.id),
    saveExpanded: (id) => void q.saveExpanded.run(id, Date.now()),
    getFacts: (id) => q.getFacts.get(id) as { json: string; createdAt: number } | undefined,
    saveFacts: (id, json) => void q.saveFacts.run(id, json, Date.now()),
    saveScore: (id, score, rating, n) => void q.saveScore.run(id, score, rating, n, Date.now()),
  };
}

function openMemory(): Persist {
  const kv = new Map<string, { value: string; fetchedAt: number }>();
  const songs = new Map<string, Song>();
  const rels = new Map<string, Relation>();
  const aliases = new Map<string, string>();
  const expanded = new Set<string>();
  const facts = new Map<string, { json: string; createdAt: number }>();
  return {
    kind: "memory",
    location: "memory",
    kvGet: (k) => kv.get(k),
    kvSet: (k, v) => void kv.set(k, { value: v, fetchedAt: Date.now() }),
    loadSongs: () => [...songs.values()],
    saveSong: (s) => void songs.set(s.id, s),
    loadRelations: () => [...rels.values()],
    saveRelation: (r) => void rels.set(`${r.from}|${r.to}|${r.type}`, r),
    loadAliases: () => [...aliases.entries()],
    saveAlias: (a, id) => void aliases.set(a, id),
    loadExpanded: () => [...expanded],
    saveExpanded: (id) => void expanded.add(id),
    getFacts: (id) => facts.get(id),
    saveFacts: (id, json) => void facts.set(id, { json, createdAt: Date.now() }),
    saveScore: () => {},
  };
}

const g = globalThis as unknown as { __sftPersist?: Persist };

export function getPersist(): Persist {
  if (g.__sftPersist) return g.__sftPersist;
  try {
    g.__sftPersist = openSqlite();
  } catch (err) {
    console.warn("[song-family-tree] SQLite unavailable, using in-memory cache:", (err as Error).message);
    g.__sftPersist = openMemory();
  }
  return g.__sftPersist;
}
