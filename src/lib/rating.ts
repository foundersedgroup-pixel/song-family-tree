import { ORIGINALITY_CONFIG, type OriginalityConfig } from "./config/originality";
import type { Deduction, Rating, RatingResult, Relation, RelationType } from "./types";

type UpstreamLike = Pick<Relation, "type" | "element"> & { to?: string };

export function isHookElement(element: string | undefined, config: OriginalityConfig = ORIGINALITY_CONFIG): boolean {
  if (!element) return false;
  const e = element.toLowerCase();
  return config.hookKeywords.some((k) => new RegExp(`\\b${k}`, "i").test(e));
}

/**
 * Rate a song from its upstream relations only (the things it borrowed).
 *  - Original: no known upstream relations
 *  - Copy:     any cover/remix of another song's composition
 *  - Partial:  otherwise uses pieces (samples, interpolations, replays)
 */
export function rateSong(upstream: UpstreamLike[], config: OriginalityConfig = ORIGINALITY_CONFIG): RatingResult {
  const deductions: Deduction[] = upstream.map((rel) => {
    const base = config.weights[rel.type as RelationType] ?? 0;
    const doubled = isHookElement(rel.element, config);
    return {
      relationTo: rel.to,
      type: rel.type,
      element: rel.element,
      points: doubled ? base * config.hookMultiplier : base,
      doubled,
    };
  });

  const total = deductions.reduce((sum, d) => sum + d.points, 0);
  const score = Math.max(config.floor, config.startScore - total);

  let rating: Rating = "Original";
  if (upstream.some((r) => (config.copyTypes as RelationType[]).includes(r.type))) rating = "Copy";
  else if (upstream.some((r) => (config.partialTypes as RelationType[]).includes(r.type))) rating = "Partial";

  return { rating, score, deductions };
}

export const RATING_BADGE: Record<Rating, string> = {
  Original: "🟢",
  Partial: "🟡",
  Copy: "🔴",
};
