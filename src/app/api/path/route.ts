import { connection } from "next/server";
import { resolveSongId } from "@/lib/live";
import { describePath } from "@/lib/pathView";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const fromRaw = params.get("from");
  const toRaw = params.get("to");
  if (!fromRaw || !toRaw) return Response.json({ error: "Pick two songs." }, { status: 400 });
  const [from, to] = await Promise.all([resolveSongId(fromRaw), resolveSongId(toRaw)]);
  if (!from || !to) return Response.json({ error: "One of those songs couldn't be found." }, { status: 404 });
  return Response.json(describePath(getStore(), from, to, params.get("artistHops") === "1"));
}
