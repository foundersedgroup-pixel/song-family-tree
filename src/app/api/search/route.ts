import { connection } from "next/server";
import { searchSongs, appMode } from "@/lib/live";

export async function GET(request: Request) {
  await connection();
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 200) ?? "";
  if (q.trim().length < 2) return Response.json({ q, mode: appMode(), results: [] });
  const results = await searchSongs(q);
  return Response.json({ q, mode: appMode(), results });
}
