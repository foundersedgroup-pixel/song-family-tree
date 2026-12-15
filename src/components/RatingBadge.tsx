import { RATING_BADGE } from "@/lib/rating";
import type { Rating } from "@/lib/types";

const STYLES: Record<Rating, string> = {
  Original: "bg-green-500/15 text-green-300 ring-green-500/30",
  Partial: "bg-yellow-500/15 text-yellow-200 ring-yellow-500/30",
  Copy: "bg-red-500/15 text-red-300 ring-red-500/30",
};

export function RatingBadge({ rating, score, size = "sm" }: { rating: Rating; score?: number; size?: "sm" | "lg" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ring-1 ring-inset ${STYLES[rating]} ${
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
