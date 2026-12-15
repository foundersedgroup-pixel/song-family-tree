import { fetchJsonCached, offline } from "./http";
import { norm, splitArtists } from "../text";
import type { RelationType } from "../types";

const API = "https://musicbrainz.org/ws/2";
// MusicBrainz allows 1 request/second per client. Stay a little under.
const MB_INTERVAL = 1100;
const YEAR = 365 * 24 * 60 * 60 * 1000;

export const musicbrainzEnabled = () => !offline();

type ArtistCredit = { name: string; joinphrase?: string; artist?: { name: string } }[];
type MbRecording = {
  id: string;
  title: string;
  score?: number;
  "first-release-date"?: string;
  "artist-credit"?: ArtistCredit;
  relations?: MbRelation[];
};
type MbRelation = {
  type: string;
  direction?: "forward" | "backward";
  "target-type"?: string;
  attributes?: string[];
  recording?: MbRecording;
};

const credit = (ac?: ArtistCredit) => (ac ?? []).map((c) => c.name + (c.joinphrase ?? "")).join("").trim();
const year = (d?: string) => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : undefined);
const esc = (s: string) => s.replace(/(["\\])/g, "\\$1");

export type MbMatch = { mbid: string; title: string; artist: string; year?: number };

/** Best recording match for a title/artist, with its first release year. */
export async function findRecording(title: string, artist: string): Promise<MbMatch | null> {
  if (!musicbrainzEnabled()) return null;
  const primary = splitArtists(artist)[0] ?? artist;
  const query = `recording:"${esc(title)}" AND artist:"${esc(primary)}"`;
  const data = await fetchJsonCached<{ recordings?: MbRecording[] }>(
    `${API}/recording?query=${encodeURIComponent(query)}&fmt=json&limit=10`,
    { minIntervalMs: MB_INTERVAL, ttlMs: YEAR },
  );
  const nt = norm(title);
  const candidates = (data?.recordings ?? []).filter((r) => norm(r.title) === nt && (r.score ?? 100) >= 80);
  if (!candidates.length) return null;
  // Many recordings exist per song (live, remasters…). Earliest release date ≈ the original.
  const best = candidates
    .map((r) => ({ r, y: year(r["first-release-date"]) ?? 9999 }))
    .sort((a, b) => a.y - b.y)[0].r;
  return { mbid: best.id, title: best.title, artist: credit(best["artist-credit"]) || artist, year: year(best["first-release-date"]) };
}

async function lookupRecording(mbid: string, inc: string): Promise<MbRecording | null> {
  return fetchJsonCached<MbRecording>(`${API}/recording/${mbid}?inc=${inc}&fmt=json`, {
    minIntervalMs: MB_INTERVAL,
    ttlMs: YEAR,
  });
}

const MB_TYPES: Record<string, RelationType> = {
  "samples material": "sample",
  remix: "remix",
};

export type MbRelated = { mbid: string; title: string; artist: string; year?: number; type: RelationType };

/**
 * Recording-level sample/remix relationships for a recording. Rather than rely
 * on link direction, the caller orders each pair by release year (the newer
 * recording is the borrower). Looks up at most `maxLookups` related recordings
 * to get their artist and year, to respect the 1 req/s limit.
 */
export async function getRecordingRelations(mbid: string, maxLookups = 3): Promise<MbRelated[]> {
  if (!musicbrainzEnabled()) return [];
  const rec = await lookupRecording(mbid, "recording-rels+artist-credits");
  const out: MbRelated[] = [];
  for (const rel of rec?.relations ?? []) {
    const type = MB_TYPES[rel.type];
    if (!type || rel["target-type"] !== "recording" || !rel.recording) continue;
    if (out.length >= maxLookups) break;
    const other = await lookupRecording(rel.recording.id, "artist-credits");
    if (!other) continue;
    out.push({
      mbid: other.id,
      title: other.title,
      artist: credit(other["artist-credit"]) || "Unknown artist",
      year: year(other["first-release-date"]),
      type,
    });
  }
  return out;
}
