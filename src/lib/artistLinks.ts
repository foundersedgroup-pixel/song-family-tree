import { norm, splitArtists } from "./text";
import type { GraphEdge } from "./types";

type S = { id: string; title: string; artist: string; year?: number };

/**
 * Faint "same artist" threads between songs that share a credited artist
 * (featured artists included). These are facts from the credits, not
 * borrowings: they never affect ratings or rankings. Each artist's songs are
 * chained in year order rather than all joined to each other, to keep the web
 * readable. Pairs already joined by a real relation are skipped.
 */
export function artistLinks(songs: S[], existing: { source: string; target: string }[] = []): GraphEdge[] {
  const linked = new Set(existing.flatMap((e) => [`${e.source}|${e.target}`, `${e.target}|${e.source}`]));
  const byArtist = new Map<string, { name: string; songs: S[] }>();
  for (const s of songs) {
    for (const name of splitArtists(s.artist)) {
      const key = norm(name);
      if (!key) continue;
      const g = byArtist.get(key) ?? { name, songs: [] };
      if (!g.songs.includes(s)) g.songs.push(s);
      byArtist.set(key, g);
    }
  }
  const out = new Map<string, GraphEdge>();
  for (const { name, songs: group } of byArtist.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id));
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1];
      const b = sorted[i];
      if (linked.has(`${a.id}|${b.id}`)) continue;
      const id = `artist|${a.id}|${b.id}`;
      if (out.has(id)) continue;
      linked.add(`${a.id}|${b.id}`).add(`${b.id}|${a.id}`);
      out.set(id, { id, source: a.id, target: b.id, type: "artist", label: `Same artist: ${name} is on “${a.title}” and “${b.title}”` });
    }
  }
  return [...out.values()];
}
