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
import { SongArt } from "@/components/SongArt";
import { ArrowIcon, WebIcon } from "@/components/Icons";

export default function Home() {
  const byId = new Map(seed.songs.map((s) => [s.id, s]));
  return (
    <div className="relative">
      <section className="relative overflow-hidden px-4 pb-10 pt-14 sm:pt-20">
        <div className="aurora" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-[#0a0a0a]" aria-hidden />
        <div className="relative mx-auto max-w-6xl fade-up">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-accent">Music lineage explorer</p>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.02] tracking-tight sm:text-7xl">
            <span className="shine">Every song has a family tree.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base text-zinc-300 sm:text-lg">
            Follow the samples, interpolations and covers that connect songs across decades, and see how original each
            one really is.
          </p>
          <div className="mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <SearchBar />
            </div>
            <RandomLineageButton />
          </div>
          <Suspense fallback={null}>
            <ModeNote />
          </Suspense>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-14 px-4 pb-10">
        <Suspense fallback={<div className="grid h-40 animate-pulse grid-cols-2 gap-3 rounded-xl bg-zinc-900/50 md:grid-cols-4" />}>
          <QuickPicks />
        </Suspense>

        <section>
          <SectionHead title="Famous lineages" sub="Hand-picked family trees to start with" />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {seed.lineages.map((l, i) => {
              const s = byId.get(l.root)!;
              return (
                <li key={l.id} className="fade-up" style={{ animationDelay: `${Math.min(i, 14) * 30}ms` }}>
                  <Link
                    href={`/song/${encodeURIComponent(l.root)}`}
                    className="tile group block h-full rounded-lg bg-card p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <div className="relative mb-3">
                      <SongArt id={l.root} title={s.title} size={200} className="aspect-square !h-auto !w-full" />
                      <span className="tile-fab absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-accent text-black shadow-[0_8px_20px_rgba(0,0,0,0.5)]">
                        <ArrowIcon size={20} />
                      </span>
                    </div>
                    <div className="truncate font-bold text-white">{l.name}</div>
                    <div className="mt-0.5 line-clamp-2 text-sm text-zinc-400">
                      {s.title} · {s.artist} · {s.year}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <SectionHead title="Leaderboards" sub="Ranked from every song explored so far" href="/rankings" />
          <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-zinc-900/50" />}>
            <LeaderboardPreview />
          </Suspense>
        </section>

        <Link
          href="/universe"
          className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/25 via-zinc-900 to-violet-600/20 p-6 ring-1 ring-white/10 transition hover:ring-white/25 sm:p-8"
        >
          <div className="flex items-center gap-5">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-black/40 text-accent ring-1 ring-white/10 transition group-hover:scale-110">
              <WebIcon size={30} />
            </span>
            <div>
              <div className="text-xl font-black sm:text-2xl">Open the Universe</div>
              <p className="text-sm text-zinc-300">Every song and every known borrowing in one living mind map.</p>
            </div>
            <ArrowIcon className="ml-auto hidden text-zinc-400 transition group-hover:translate-x-1 group-hover:text-white sm:block" />
          </div>
        </Link>
      </div>
    </div>
  );
}

function SectionHead({ title, sub, href }: { title: string; sub?: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        {sub && <p className="text-sm text-zinc-400">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-bold text-zinc-400 hover:text-white hover:underline">
          Show all
        </Link>
      )}
    </div>
  );
}

async function ModeNote() {
  await connection();
  if (appMode() === "live") return null;
  return (
    <p className="mt-4 text-xs text-zinc-500">
      Demo mode: search covers the {seed.lineages.length} bundled lineages. Add a Genius token to search any song.
    </p>
  );
}

/** Compact tiles for the most-borrowed songs, like a "jump back in" grid. */
async function QuickPicks() {
  await connection();
  const top = computeRankings(getStore(), 8).mostInfluential;
  if (!top.length) return null;
  return (
    <section>
      <SectionHead title="Most-borrowed roots" sub="The songs with the biggest families" />
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {top.map((e) => (
          <li key={e.song.id}>
            <Link
              href={`/song/${encodeURIComponent(e.song.id)}`}
              className="tile group flex items-center gap-3 overflow-hidden rounded-md bg-white/[0.07] pr-3 hover:bg-white/[0.14]"
            >
              <SongArt id={e.song.id} title={e.song.title} size={56} className="!rounded-none" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-white">{e.song.title}</span>
                <span className="block truncate text-xs text-zinc-400">
                  {e.descendants} descendant{e.descendants === 1 ? "" : "s"}
                </span>
              </span>
              <span className="tile-fab grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-black">
                <ArrowIcon size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function LeaderboardPreview() {
  await connection();
  const r = computeRankings(getStore(), 5);
  const kinds: RankingKind[] = ["mostOriginal", "mostInspired", "mostInfluential"];
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {kinds.map((k) => (
          <div key={k} className="rounded-xl bg-card p-3">
            <h3 className="mb-2 px-2 pt-1 font-bold">{RANKING_META[k].title}</h3>
            <RankingList kind={k} entries={r[k]} compact />
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-zinc-500">Based on {r.totalSongs} songs explored so far.</p>
      <Disclaimer className="mt-1" />
    </>
  );
}
