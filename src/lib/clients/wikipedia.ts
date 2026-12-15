import { fetchJsonCached, offline } from "./http";
import { cleanTitle, norm, splitArtists } from "../text";

const BASE = "https://en.wikipedia.org";
const MONTH = 30 * 24 * 60 * 60 * 1000;

export type WikiSummary = { title: string; extract: string; url: string; description?: string };

type SummaryRes = {
  type?: string;
  title: string;
  description?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
};

export const wikipediaEnabled = () => !offline();

export async function getSummary(pageTitle: string): Promise<WikiSummary | null> {
  if (!wikipediaEnabled()) return null;
  const key = pageTitle.replace(/ /g, "_");
  const data = await fetchJsonCached<SummaryRes>(`${BASE}/api/rest_v1/page/summary/${encodeURIComponent(key)}`, {
    ttlMs: MONTH,
    minIntervalMs: 100,
  });
  if (!data || data.type === "disambiguation" || !data.extract) return null;
  return {
    title: data.title,
    extract: data.extract,
    description: data.description,
    url: data.content_urls?.desktop?.page ?? `${BASE}/wiki/${encodeURIComponent(key)}`,
  };
}

type SearchPage = { key: string; title: string; description?: string | null; excerpt?: string };

async function searchPages(q: string): Promise<SearchPage[]> {
  if (!wikipediaEnabled()) return [];
  const data = await fetchJsonCached<{ pages?: SearchPage[] }>(
    `${BASE}/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=6`,
    { ttlMs: MONTH, minIntervalMs: 100 },
  );
  return data?.pages ?? [];
}

const SONG_WORDS = /\b(song|single|recording|instrumental|track)\b/i;
const ARTIST_WORDS = /\b(band|singer|rapper|musician|group|duo|trio|producer|dj|songwriter|orchestra|composer|vocalist|artist|hip hop|rock|pop)\b/i;

/** Pure: choose the search result that looks like the article for this song. */
export function pickSongPage(pages: SearchPage[], title: string, artist: string): SearchPage | undefined {
  const nt = norm(cleanTitle(title));
  const artists = splitArtists(artist).map(norm);
  return pages.find((p) => {
    const pt = norm(p.title.replace(/\s*\([^)]*\)\s*$/, ""));
    if (pt !== nt) return false;
    const about = `${p.description ?? ""} ${p.excerpt ?? ""}`;
    const mentionsArtist = artists.some((a) => norm(about).includes(a) || norm(p.title).includes(a));
    return SONG_WORDS.test(about) && (mentionsArtist || /\bsong\b/i.test(p.title));
  });
}

function summaryMatchesSong(s: WikiSummary, artist: string): boolean {
  const about = norm(`${s.description ?? ""} ${s.extract}`);
  const mentionsArtist = splitArtists(artist).some((a) => about.includes(norm(a)));
  return mentionsArtist && SONG_WORDS.test(`${s.description ?? ""} ${s.extract}`);
}

export async function findSongSummary(title: string, artist: string, knownUrl?: string): Promise<WikiSummary | null> {
  if (!wikipediaEnabled()) return null;
  if (knownUrl) {
    const t = decodeURIComponent(knownUrl.split("/wiki/")[1] ?? "");
    if (t) return getSummary(t);
  }
  const t = cleanTitle(title);
  const primary = splitArtists(artist)[0] ?? artist;
  for (const candidate of [`${t} (${primary} song)`, `${t} (song)`, t]) {
    const s = await getSummary(candidate);
    if (s && summaryMatchesSong(s, artist)) return s;
  }
  const page = pickSongPage(await searchPages(`${t} ${primary} song`), t, artist);
  if (page) {
    const s = await getSummary(page.key);
    if (s && summaryMatchesSong(s, artist)) return s;
  }
  return null;
}

export async function findArtistSummary(artist: string): Promise<WikiSummary | null> {
  if (!wikipediaEnabled()) return null;
  const primary = splitArtists(artist)[0] ?? artist;
  for (const candidate of [primary, `${primary} (band)`, `${primary} (musician)`, `${primary} (rapper)`, `${primary} (singer)`]) {
    const s = await getSummary(candidate);
    if (s && ARTIST_WORDS.test(`${s.description ?? ""} ${s.extract.slice(0, 300)}`)) return s;
  }
  return null;
}
