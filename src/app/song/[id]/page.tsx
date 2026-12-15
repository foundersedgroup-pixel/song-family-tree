import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getStore } from "@/lib/store";
import { buildGraph } from "@/lib/graph";
import { appMode, prepareGraph, resolveSongId } from "@/lib/live";
import { SongExplorer } from "@/components/SongExplorer";

export async function generateMetadata({ params }: PageProps<"/song/[id]">): Promise<Metadata> {
  const { id } = await params;
  const song = getStore().getSong(decodeURIComponent(id));
  return { title: song ? `${song.title} by ${song.artist}` : "Song" };
}

export default function SongPage({ params }: PageProps<"/song/[id]">) {
  return (
    <Suspense fallback={<TreeSkeleton />}>
      <SongTree params={params} />
    </Suspense>
  );
}

async function SongTree({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const resolved = await resolveSongId(id);
  if (!resolved) notFound();
  await prepareGraph(resolved, 1);
  const graph = buildGraph(getStore(), resolved, 1, { mode: appMode() });
  if (!graph) notFound();
  return <SongExplorer key={graph.center} initialGraph={graph} />;
}

function TreeSkeleton() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true">
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="mx-auto max-w-6xl animate-pulse space-y-2">
          <div className="h-6 w-56 rounded bg-slate-800" />
          <div className="h-4 w-40 rounded bg-slate-800" />
        </div>
      </div>
      <div className="grid h-[60dvh] place-items-center text-sm text-slate-400">Tracing the family tree…</div>
    </div>
  );
}
