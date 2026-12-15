import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getStore, seed } from "@/lib/store";
import { computeRankings } from "@/lib/rankings";
import { appMode } from "@/lib/live";
import { SearchBar } from "@/components/SearchBar";
import { RandomLineageButton } from "@/components/RandomLineageButton";
import { RANKING_META, RankingList, type RankingKind } from "@/components/RankingList";
import { Disclaimer } from "@/components/Disclaimer";

export default function Home() {
  const byId = new Map(seed.songs.map((s) => [s.id, s]));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <section className="mb-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Every song has a family tree.</h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          See what a song sampled, interpolated or covered, and which later songs borrowed from it. Every song gets an
          originality rating: 🟢 Original, 🟡 Partial or 🔴 Copy.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <SearchBar />
          </div>
          <RandomLineageButton />
        </div>
        <Suspense fallback={null}>
          <ModeNote />
        </Suspense>
      </section>

      <section className="mb-12">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Leaderboards</h2>
          <Link href="/rankings" className="text-sm text-fuchsia-300 hover:underline">
            See all →
          </Link>
        </div>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-900" />}>
          <LeaderboardPreview />
        </Suspense>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Famous lineages</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {seed.lineages.map((l) => {
            const s = byId.get(l.root)!;
            return (
              <li key={l.id}>
                <Link
                  href={`/song/${encodeURIComponent(l.root)}`}
                  className="block rounded-lg border border-slate-800 bg-slate-900/60 p-3 hover:border-slate-500"
                >
                  <div className="font-medium">{l.name}</div>
                  <div className="text-sm text-slate-400">
                    {s.title} · {s.artist} · {s.year}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

async function ModeNote() {
  await connection();
  if (appMode() === "live") return null;
  return (
    <p className="mt-3 text-xs text-slate-500">
      Demo mode: search covers the {seed.lineages.length} bundled lineages. Add a Genius token to search any song.
    </p>
  );
}

async function LeaderboardPreview() {
  await connection();
  const r = computeRankings(getStore(), 5);
  const kinds: RankingKind[] = ["mostOriginal", "mostInspired", "mostInfluential"];
  return (
    <>
      <div className="grid gap-6 md:grid-cols-3">
        {kinds.map((k) => (
          <div key={k}>
            <h3 className="mb-2 font-semibold">{RANKING_META[k].title}</h3>
            <RankingList kind={k} entries={r[k]} compact />
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">Based on {r.totalSongs} songs explored so far.</p>
      <Disclaimer className="mt-1" />
    </>
  );
}
