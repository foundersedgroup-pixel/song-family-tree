import type { RelationType } from "./types";

export const RELATION_COLORS: Record<RelationType | "more", string> = {
  sample: "#38bdf8", // sky
  interpolation: "#a78bfa", // violet
  replay: "#2dd4bf", // teal
  cover: "#f87171", // red
  remix: "#fb923c", // orange
  more: "#64748b",
};

export const RELATION_LABELS: Record<RelationType, string> = {
  sample: "Sample",
  interpolation: "Interpolation",
  replay: "Replay",
  cover: "Cover",
  remix: "Remix",
};

export const RATING_COLORS = { Original: "#22c55e", Partial: "#eab308", Copy: "#ef4444" } as const;
