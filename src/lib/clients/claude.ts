import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { offline } from "./http";

/** The model named in the project brief. */
export const FACTS_MODEL = "claude-sonnet-5-5";

export const claudeEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY) && !offline();

export type SourceText = { label: string; url: string; text: string };

const FactsSchema = z.object({
  history: z
    .object({
      text: z.string().describe("2-3 sentence background on the song, written for a curious listener."),
      source: z.number().int().describe("Number of the source this came from."),
    })
    .nullable()
    .describe("null if the sources say nothing about this song's background."),
  facts: z
    .array(
      z.object({
        text: z.string().describe("One surprising, specific fact in one sentence."),
        source: z.number().int().describe("Number of the source this came from."),
      }),
    )
    .describe("0 to 3 facts. Empty if the sources have nothing interesting."),
});

export type GeneratedFacts = {
  history: { text: string; sourceUrl: string } | null;
  facts: { text: string; sourceUrl: string }[];
};

const SYSTEM = `You write the short "history" blurb and "cool facts" for a website that maps which songs sampled, covered or interpolated which.

Use only the provided text. If it has no interesting facts, return none.

- Every sentence must be supported by the numbered source you cite. Don't add dates, names, chart positions or claims that aren't in that source, even if you believe they're true.
- The history is about this specific song (its making, release, reception or legacy). If the sources only describe the artist, history can still briefly say who made it, citing the artist source.
- Facts should be specific and surprising, not generic praise. Fewer, better facts beat filler; an empty list is fine.
- Plain, friendly language. No markdown.`;

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

/**
 * Ask Claude for a history blurb and up to three facts, grounded in the given
 * sources. Returns null if Claude is unavailable or declines. Each item is
 * mapped back to its source URL; items citing an unknown source are dropped.
 */
export async function generateFacts(
  song: { title: string; artist: string; year?: number },
  sources: SourceText[],
): Promise<GeneratedFacts | null> {
  if (!claudeEnabled() || sources.length === 0) return null;

  const numbered = sources
    .map((s, i) => `[${i + 1}] ${s.label} (${s.url})\n${s.text.slice(0, 6000)}`)
    .join("\n\n");
  const prompt = `Song: "${song.title}" by ${song.artist}${song.year ? ` (${song.year})` : ""}

Sources:
${numbered}

Write the history blurb and up to 3 cool facts about this song from the sources above.`;

  try {
    const response = await getClient().beta.messages.parse({
      model: FACTS_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      // If a safety classifier declines, the API retries on a fallback model in the same call.
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(FactsSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) return null;
    const out = response.parsed_output;
    const urlFor = (n: number) => sources[n - 1]?.url;
    return {
      history: out.history && urlFor(out.history.source) ? { text: out.history.text.trim(), sourceUrl: urlFor(out.history.source)! } : null,
      facts: out.facts
        .filter((f) => urlFor(f.source) && f.text.trim())
        .slice(0, 3)
        .map((f) => ({ text: f.text.trim(), sourceUrl: urlFor(f.source)! })),
    };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) console.warn("[facts] Anthropic API key was rejected");
    else if (err instanceof Anthropic.RateLimitError) console.warn("[facts] Anthropic rate limit hit");
    else if (err instanceof Anthropic.APIError) console.warn(`[facts] Anthropic API error ${err.status}: ${err.message}`);
    else console.warn("[facts] Claude call failed:", (err as Error).message);
    return null;
  }
}
