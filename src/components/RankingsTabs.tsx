"use client";

import { useState } from "react";
import { RANKING_META, RankingList, type RankingKind } from "./RankingList";
import type { Rankings } from "@/lib/rankings";

const KINDS: RankingKind[] = ["mostOriginal", "mostInspired", "mostInfluential"];

export function RankingsTabs({ rankings }: { rankings: Rankings }) {
  const [tab, setTab] = useState<RankingKind>("mostOriginal");
  return (
    <div>
      <div role="tablist" aria-label="Leaderboards" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {KINDS.map((k) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            onClick={() => setTab(k)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === k ? "bg-accent text-black" : "bg-white/[0.08] text-white hover:bg-white/[0.15]"
            }`}
          >
            {RANKING_META[k].title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} key={tab} className="fade-up">
        <p className="mb-3 text-sm text-zinc-400">{RANKING_META[tab].blurb}</p>
        <RankingList kind={tab} entries={rankings[tab]} />
      </div>
    </div>
  );
}
