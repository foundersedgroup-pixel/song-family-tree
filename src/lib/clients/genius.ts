import { fetchJsonCached, offline } from "./http";
import type { RelationType, Song } from "../types";

const API = "https://api.genius.com";
const YEAR = 365 * 24 * 60 * 60 * 1000;

export const geniusEnabled = () => Boolean(process.env.GENIUS_ACCESS_TOKEN) && !offline();

type GeniusArtist = { id?: number; name: string };
type GeniusDate = { year?: number | null; month?: number | null; day?: number | null } | null;

export type GeniusSongLite = {
  id: number;
  title: string;
  url?: string;
  primary_artist?: GeniusArtist;
  artist_names?: string;
  release_date_components?: GeniusDate;
  release_date_for_display?: string | null;
};

export type GeniusSong = GeniusSongLite & {
  description?: { plain?: string } | string;
  song_relationships?: { relationship_type: string; type?: string; songs: GeniusSongLite[] }[];
};

export type GeniusHit = { id: string; geniusId: number; title: string; artist: string; year?: number; url?: string };

/**
 * Genius relationship types → our model. "self" means this song is the
 * borrower (from = this song); "other" means the related song borrowed from it.
 */
export const RELATIONSHIP_MAP: Record<string, { type: RelationType; borrower: "self" | "other" }> = {
  samples: { type: "sample", borrower: "self" },
  sampled_in: { type: "sample", borrower: "other" },
  interpolates: { type: "interpolation", borrower: "self" },
  interpolated_by: { type: "interpolation", borrower: "other" },
  cover_of: { type: "cover", borrower: "self" },
  covered_by: { type: "cover", borrower: "other" },
  remix_of: { type: "remix", borrower: "self" },
  remixed_by: { type: "remix", borrower: "other" },
};

function yearOf(s: GeniusSongLite): number | undefined {
  const y = s.release_date_components?.year;
  if (y) return y;
  const m = s.release_date_for_display?.match(/\b(1[89]\d\d|20\d\d)\b/);
  return m ? Number(m[1]) : undefined;
}

export function geniusToSong(s: GeniusSongLite): Song {
  return {
    id: `g-${s.id}`,
    title: s.title,
    artist: s.primary_artist?.name ?? s.artist_names ?? "Unknown artist",
    year: yearOf(s),
    geniusId: s.id,
    geniusUrl: s.url,
  };
}

export type MappedRelation = { related: Song; type: RelationType; borrower: "self" | "other" };

/** Pure mapping of a Genius song response into our song + its relationships. */
export function mapGeniusSong(raw: GeniusSong): { song: Song; relations: MappedRelation[]; description?: string } {
  const relations: MappedRelation[] = [];
  for (const group of raw.song_relationships ?? []) {
    const m = RELATIONSHIP_MAP[group.relationship_type ?? group.type ?? ""];
    if (!m) continue;
    for (const s of group.songs ?? []) relations.push({ related: geniusToSong(s), ...m });
  }
  const desc = typeof raw.description === "string" ? raw.description : raw.description?.plain;
  const description = desc && desc.trim() && desc.trim() !== "?" ? desc.trim() : undefined;
  return { song: geniusToSong(raw), relations, description };
}

function headers() {
  return { Authorization: `Bearer ${process.env.GENIUS_ACCESS_TOKEN}` };
}

export async function searchGenius(q: string): Promise<GeniusHit[]> {
  if (!geniusEnabled() || !q.trim()) return [];
  type Res = { response?: { hits?: { type: string; result: GeniusSongLite }[] } };
  const data = await fetchJsonCached<Res>(`${API}/search?q=${encodeURIComponent(q.trim())}`, {
    headers: headers(),
    ttlMs: 7 * 24 * 60 * 60 * 1000,
    minIntervalMs: 150,
  });
  return (data?.response?.hits ?? [])
    .filter((h) => h.type === "song")
    .map((h) => {
      const s = geniusToSong(h.result);
      return { id: s.id, geniusId: h.result.id, title: s.title, artist: s.artist, year: s.year, url: s.geniusUrl };
    });
}

/** Full song with relationships. Cached for a year: a song is never fetched twice. */
export async function getGeniusSong(id: number): Promise<GeniusSong | null> {
  if (!geniusEnabled()) return null;
  type Res = { response?: { song?: GeniusSong } };
  const data = await fetchJsonCached<Res>(`${API}/songs/${id}?text_format=plain`, {
    headers: headers(),
    ttlMs: YEAR,
    minIntervalMs: 150,
  });
  return data?.response?.song ?? null;
}
