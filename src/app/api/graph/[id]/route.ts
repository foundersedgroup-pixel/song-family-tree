import { connection } from "next/server";
import { buildGraph, MAX_DEPTH, type GraphScope } from "@/lib/graph";
import { appMode, prepareGraph, resolveSongId } from "@/lib/live";
import { getStore } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/graph/[id]">) {
  await connection();
  const { id: rawId } = await ctx.params;
  const params = new URL(request.url).searchParams;
  const depthParam = Number(params.get("depth") ?? 1);
  const scope: GraphScope = params.get("scope") === "lineage" ? "lineage" : "web";
  const depth = Math.max(1, Math.min(MAX_DEPTH, Number.isFinite(depthParam) ? depthParam : 1));
  const id = await resolveSongId(rawId);
  if (!id) return Response.json({ error: "Song not found" }, { status: 404 });
  await prepareGraph(id, depth, getStore(), 12, scope);
  const graph = buildGraph(getStore(), id, depth, { mode: appMode(), scope });
  return Response.json(graph);
}
