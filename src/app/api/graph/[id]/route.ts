import { connection } from "next/server";
import { buildGraph, MAX_DEPTH } from "@/lib/graph";
import { appMode, prepareGraph, resolveSongId } from "@/lib/live";
import { getStore } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/graph/[id]">) {
  await connection();
  const { id: rawId } = await ctx.params;
  const depthParam = Number(new URL(request.url).searchParams.get("depth") ?? 1);
  const depth = Math.max(1, Math.min(MAX_DEPTH, Number.isFinite(depthParam) ? depthParam : 1));
  const id = await resolveSongId(rawId);
  if (!id) return Response.json({ error: "Song not found" }, { status: 404 });
  await prepareGraph(id, depth);
  const graph = buildGraph(getStore(), id, depth, { mode: appMode() });
  return Response.json(graph);
}
