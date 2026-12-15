/** Lowercase, strip accents and punctuation, collapse whitespace. */
export function norm(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’"`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "Puff Daddy & Faith Evans feat. 112" → ["Puff Daddy", "Faith Evans", "112"] */
export function splitArtists(artist: string): string[] {
  return artist
    .split(/\s+(?:feat\.?|featuring|ft\.?|with|x)\s+|\s*[,&]\s*|\s+and\s+/i)
    .map((a) => a.trim())
    .filter(Boolean);
}

/** Title without "(feat. …)" and " - Remastered 2011" style suffixes. */
export function cleanTitle(title: string): string {
  return title
    .replace(/\s*[([](?:feat|ft|featuring)\.?[^)\]]*[)\]]/gi, "")
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|single version|radio edit|mono|stereo).*$/i, "")
    .trim();
}

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function songKeys(title: string, artist: string): string[] {
  const t = norm(cleanTitle(title));
  const keys = new Set<string>([`${t}|${norm(artist)}`]);
  for (const a of splitArtists(artist)) keys.add(`${t}|${norm(a)}`);
  return [...keys];
}
