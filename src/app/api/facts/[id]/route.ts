import { connection } from "next/server";
import { getFacts } from "@/lib/facts";
import { resolveSongId } from "@/lib/live";

export async function GET(_request: Request, ctx: RouteContext<"/api/facts/[id]">) {
  await connection();
  const { id: rawId } = await ctx.params;
  const id = await resolveSongId(rawId);
  if (!id) return Response.json({ error: "Song not found" }, { status: 404 });
  try {
    return Response.json(await getFacts(id));
  } catch (err) {
    console.warn("[facts] failed:", (err as Error).message);
    return Response.json({ error: "Couldn't load history right now." }, { status: 502 });
  }
}
