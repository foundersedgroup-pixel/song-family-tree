import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { computeRankings } from "@/lib/rankings";
import { getStore } from "@/lib/store";
import { RankingsTabs } from "@/components/RankingsTabs";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = { title: "Rankings" };

export default function RankingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Leaderboards</h1>
      <Suspense fallback={<p className="mt-4 text-slate-400">Counting songs…</p>}>
        <RankingsContent />
      </Suspense>
    </div>
  );
}

async function RankingsContent() {
  await connection();
  const rankings = computeRankings(getStore(), 25);
  return (
    <>
      <p className="mt-1 text-sm text-slate-400">
        Based on {rankings.totalSongs} songs explored so far. The lists grow as more songs are looked up.
      </p>
      <Disclaimer className="mb-6 mt-2" />
      <RankingsTabs rankings={rankings} />
    </>
  );
}
