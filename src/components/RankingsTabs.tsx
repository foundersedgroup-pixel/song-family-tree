"use client";

import { useState } from "react";
import { RANKING_META, RankingList, type RankingKind } from "./RankingList";
import type { Rankings } from "@/lib/rankings";

const KINDS: RankingKind[] = ["mostOriginal", "mostInspired", "mostInfluential"];

export function RankingsTabs({ rankings }: { rankings: Rankings }) {
  const [tab, setTab] = useState<RankingKind>("mostOriginal");
  return (
    <div>
      <div role="tablist" aria-label="Leaderboards" className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 p-1">
        {KINDS.map((k) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            onClick={() => setTab(k)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
              tab === k ? "bg-fuchsia-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            {RANKING_META[k].title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        <p className="mb-3 text-sm text-slate-400">{RANKING_META[tab].blurb}</p>
        <RankingList kind={tab} entries={rankings[tab]} />
      </div>
    </div>
  );
}
