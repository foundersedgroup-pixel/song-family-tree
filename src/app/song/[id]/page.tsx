import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getStore } from "@/lib/store";
import { buildGraph } from "@/lib/graph";
import { appMode, prepareGraph, resolveSongId } from "@/lib/live";
import { StaticTree } from "@/components/StaticTree";
import { RatingBadge } from "@/components/RatingBadge";
import { Disclaimer } from "@/components/Disclaimer";

export default function SongPage({ params }: PageProps<"/song/[id]">) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <Suspense fallback={<p className="text-slate-400">Loading family tree…</p>}>
        <SongTree params={params} />
      </Suspense>
    </div>
  );
}

async function SongTree({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const store = getStore();
  const resolved = await resolveSongId(id);
  if (!resolved) notFound();
  await prepareGraph(resolved, 1);
  const graph = buildGraph(store, resolved, 1, { mode: appMode() });
  if (!graph) notFound();
  const song = store.getSong(graph.center)!;
  const rating = store.rating(song.id);
  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-bold">{song.title}</h1>
        <p className="text-slate-400">
          {song.artist}
          {song.year ? ` · ${song.year}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <RatingBadge rating={rating.rating} score={rating.score} size="lg" />
          <Disclaimer />
        </div>
      </header>
      <StaticTree graph={graph} />
    </>
  );
}
