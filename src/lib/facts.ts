import { claudeEnabled, generateFacts, type SourceText } from "./clients/claude";
import { geniusEnabled, getGeniusSong, mapGeniusSong } from "./clients/genius";
import { findArtistSummary, findSongSummary } from "./clients/wikipedia";
import { getPersist } from "./db";
import { getStore, type GraphStore } from "./store";
import type { FactsResult } from "./types";

const RETRY_EMPTY_AFTER = 6 * 60 * 60 * 1000;

function firstSentences(text: string, max = 420): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 120 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}

/** Collect source text for a song: Genius description, Wikipedia song + artist summaries. */
export async function gatherSources(
  songId: string,
  store: GraphStore = getStore(),
): Promise<{ sources: SourceText[]; hadErrors: boolean }> {
  const song = store.getSong(songId);
  if (!song) return { sources: [], hadErrors: false };
  const sources: SourceText[] = [];
  let hadErrors = false;
  const soft = <T,>(p: Promise<T>) =>
    p.catch((err: Error) => {
      hadErrors = true;
      console.warn(`[facts] source fetch failed for ${song.id}:`, err.message);
      return null;
    });

  const [genius, wikiSong, wikiArtist] = await Promise.all([
    song.geniusId && geniusEnabled() ? soft(getGeniusSong(song.geniusId)) : null,
    soft(findSongSummary(song.title, song.artist, song.wikipediaUrl)),
    soft(findArtistSummary(song.artist)),
  ]);

  if (wikiSong) {
    sources.push({ label: `Wikipedia: ${wikiSong.title}`, url: wikiSong.url, text: wikiSong.extract });
    if (!song.wikipediaUrl) store.addSong({ ...song, wikipediaUrl: wikiSong.url });
  }
  const desc = genius ? mapGeniusSong(genius).description : undefined;
  if (desc && song.geniusUrl) sources.push({ label: "Genius song page", url: song.geniusUrl, text: desc });
  if (wikiArtist) sources.push({ label: `Wikipedia: ${wikiArtist.title} (artist)`, url: wikiArtist.url, text: wikiArtist.extract });
  return { sources, hadErrors };
}

/**
 * History blurb + cool facts for a song, cached in SQLite.
 *  - With an Anthropic key: Claude writes them from the fetched source text only.
 *  - Without one: we show the start of the source text itself.
 *  - No source text: status "none" ("No history found yet"). Nothing is invented.
 */
export async function getFacts(songId: string, store: GraphStore = getStore()): Promise<FactsResult | null> {
  const song = store.getSong(songId);
  if (!song) return null;
  const persist = getPersist();

  const cached = persist.getFacts(song.id);
  if (cached) {
    const r = JSON.parse(cached.json) as FactsResult;
    const stale =
      (r.status === "none" && Date.now() - cached.createdAt > RETRY_EMPTY_AFTER) ||
      (r.generator === "extract" && claudeEnabled());
    if (!stale) return r;
  }

  const { sources, hadErrors } = await gatherSources(song.id, store);
  const base = { songId: song.id, sources: sources.map((s) => ({ label: s.label, url: s.url })), generatedAt: Date.now() };
  let result: FactsResult;

  if (sources.length === 0) {
    result = { ...base, status: "none", history: null, facts: [], generator: "none" };
  } else {
    const generated = await generateFacts(song, sources);
    if (generated && (generated.history || generated.facts.length)) {
      result = { ...base, status: "ok", history: generated.history, facts: generated.facts, generator: "claude" };
    } else if (generated) {
      // Claude read the sources and found nothing worth saying.
      result = { ...base, status: "none", history: null, facts: [], generator: "claude" };
    } else {
      const primary = sources[0];
      result = {
        ...base,
        status: "ok",
        history: { text: firstSentences(primary.text), sourceUrl: primary.url },
        facts: [],
        generator: "extract",
      };
    }
  }

  // Don't remember "nothing found" if that was only because a source was unreachable.
  if (!(hadErrors && result.status === "none")) persist.saveFacts(song.id, JSON.stringify(result));
  return result;
}
