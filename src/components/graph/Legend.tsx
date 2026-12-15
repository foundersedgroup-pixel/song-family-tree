import { RELATION_COLORS, RELATION_LABELS } from "@/lib/relationStyle";
import { RATING_BADGE } from "@/lib/rating";
import type { RelationType } from "@/lib/types";

export function Legend({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300 ${className}`}>
      {(Object.keys(RELATION_LABELS) as RelationType[]).map((t) => (
        <span key={t} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-1 w-5 rounded-full"
            style={{ background: `linear-gradient(90deg, transparent, ${RELATION_COLORS[t]})`, boxShadow: `0 0 8px ${RELATION_COLORS[t]}` }}
          />
          {RELATION_LABELS[t]}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block w-5 border-t-2 border-dotted border-zinc-300/70" />
        Same artist
      </span>
      <span className="text-zinc-500">|</span>
      {(["Original", "Partial", "Copy"] as const).map((r) => (
        <span key={r}>
          {RATING_BADGE[r]} {r}
        </span>
      ))}
      <span className="text-zinc-500">· links flow from source to borrower</span>
    </div>
  );
}
