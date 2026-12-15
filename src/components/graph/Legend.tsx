import { RELATION_COLORS, RELATION_LABELS } from "@/lib/relationStyle";
import { RATING_BADGE } from "@/lib/rating";
import type { RelationType } from "@/lib/types";

export function Legend({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 ${className}`}>
      {(Object.keys(RELATION_LABELS) as RelationType[]).map((t) => (
        <span key={t} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded" style={{ background: RELATION_COLORS[t] }} />
          {RELATION_LABELS[t]}
        </span>
      ))}
      <span className="text-slate-500">|</span>
      {(["Original", "Partial", "Copy"] as const).map((r) => (
        <span key={r}>
          {RATING_BADGE[r]} {r}
        </span>
      ))}
      <span className="text-slate-500">· arrows point from source to borrower</span>
    </div>
  );
}
