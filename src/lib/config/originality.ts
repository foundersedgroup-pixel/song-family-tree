import type { RelationType } from "../types";

/**
 * Tune the originality score here.
 *
 * Every song starts at `startScore`. Each *upstream* relation (something this
 * song borrowed) subtracts its weight. If the borrowed element looks like a
 * hook or chorus, that relation's deduction is multiplied by `hookMultiplier`.
 * The score never drops below `floor`.
 */
export const ORIGINALITY_CONFIG = {
  startScore: 100,
  floor: 0,
  weights: {
    cover: 60,
    remix: 60,
    interpolation: 20,
    sample: 15,
    replay: 15,
  } satisfies Record<RelationType, number>,
  hookMultiplier: 2,
  /** Case-insensitive words in `Relation.element` that trigger the hook multiplier. */
  hookKeywords: ["hook", "chorus", "refrain"],
  /** Relation types that make a song a "Copy" (a remake of the whole composition). */
  copyTypes: ["cover", "remix"] satisfies RelationType[],
  /** Relation types that make a song "Partial" (uses pieces of other songs). */
  partialTypes: ["sample", "interpolation", "replay"] satisfies RelationType[],
};

export type OriginalityConfig = typeof ORIGINALITY_CONFIG;
