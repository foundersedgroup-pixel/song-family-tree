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
  // Open on the "web" view two steps out, so siblings and cousins are visible.
  await prepareGraph(resolved, 2, getStore(), 12, "web");
  const graph = buildGraph(getStore(), resolved, 2, { mode: appMode(), scope: "web" });
  if (!graph) notFound();
  return <SongExplorer key={graph.center} initialGraph={graph} />;
}

function TreeSkeleton() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true">
      <div className="border-b border-zinc-800 px-4 py-3">
        <div className="mx-auto max-w-6xl animate-pulse space-y-2">
          <div className="h-6 w-56 rounded bg-zinc-800" />
          <div className="h-4 w-40 rounded bg-zinc-800" />
        </div>
      </div>
      <div className="grid h-[60dvh] place-items-center text-sm text-zinc-400">Tracing the family tree…</div>
    </div>
  );
}
