import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { computeRankings } from "@/lib/rankings";
import { getStore } from "@/lib/store";
import { RankingsTabs } from "@/components/RankingsTabs";
import { Disclaimer } from "@/components/Disclaimer";
import { TrophyIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Rankings" };

export default function RankingsPage() {
  return (
    <div className="flex-1">
      <section className="hero-wash" style={{ ["--wash" as string]: "#3b2a7a" }}>
        <div className="mx-auto flex max-w-5xl items-end gap-5 px-4 pb-6 pt-10 md:gap-7 md:pt-14">
          <div className="grid h-28 w-28 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-violet-500 via-fuchsia-500 to-emerald-400 shadow-[0_16px_48px_rgba(0,0,0,0.6)] sm:h-44 sm:w-44">
            <TrophyIcon size={64} className="text-white drop-shadow-lg" />
          </div>
          <div className="min-w-0 fade-up">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Leaderboard</p>
            <h1 className="mt-1 text-4xl font-black tracking-tight sm:text-6xl">Top 25</h1>
            <Suspense fallback={<p className="mt-2 text-sm text-white/70">Counting songs…</p>}>
              <SongCount />
            </Suspense>
          </div>
        </div>
      </section>
      <div className="mx-auto w-full max-w-5xl px-4 py-6">
        <Suspense
          fallback={
            <div className="flex items-center gap-3 text-zinc-400">
              <span className="eq" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              Ranking…
            </div>
          }
        >
          <RankingsContent />
        </Suspense>
      </div>
    </div>
  );
}

async function SongCount() {
  await connection();
  const n = computeRankings(getStore(), 0).totalSongs;
  return (
    <p className="mt-2 text-sm text-white/80">
      Based on <span className="font-bold text-white">{n} songs</span> explored so far. The lists grow as more songs are
      looked up.
    </p>
  );
}

async function RankingsContent() {
  await connection();
  const rankings = computeRankings(getStore(), 25);
  return (
    <>
      <RankingsTabs rankings={rankings} />
      <Disclaimer className="mt-6" />
    </>
  );
}
