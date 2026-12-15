import { connection } from "next/server";
import { appMode, ensureRelations, resolveSongId } from "@/lib/live";
import { getStore } from "@/lib/store";
import { songDetail } from "@/lib/songDetail";

export async function GET(_request: Request, ctx: RouteContext<"/api/song/[id]">) {
  await connection();
  const { id: rawId } = await ctx.params;
  const id = await resolveSongId(rawId);
  if (!id) return Response.json({ error: "Song not found" }, { status: 404 });
  await ensureRelations(id);
  return Response.json({ ...songDetail(getStore(), id), mode: appMode() });
}
