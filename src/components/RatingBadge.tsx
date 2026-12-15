import { RATING_BADGE } from "@/lib/rating";
import type { Rating } from "@/lib/types";

const STYLES: Record<Rating, string> = {
  Original: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30",
  Partial: "bg-amber-400/15 text-amber-200 ring-amber-400/30",
  Copy: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
};

export function RatingBadge({ rating, score, size = "sm" }: { rating: Rating; score?: number; size?: "sm" | "lg" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold backdrop-blur ring-1 ring-inset ${STYLES[rating]} ${
        size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
      title={`Originality: ${rating}${score !== undefined ? ` (${score}/100)` : ""}`}
    >
      <span aria-hidden>{RATING_BADGE[rating]}</span>
      {rating}
      {score !== undefined && <span className="opacity-70">· {score}</span>}
    </span>
  );
}
