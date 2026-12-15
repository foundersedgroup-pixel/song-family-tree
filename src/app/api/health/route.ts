import { connection } from "next/server";
import { appMode } from "@/lib/live";
import { getStore } from "@/lib/store";
import { MILESTONE } from "@/lib/version";

export async function GET() {
  await connection();
  const store = getStore();
  return Response.json({
    ok: true,
    mode: appMode(),
    milestone: MILESTONE,
    songs: store.allSongs().length,
    relations: store.allRelations().length,
    cache: store.persistInfo().kind,
    keys: {
      genius: Boolean(process.env.GENIUS_ACCESS_TOKEN),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    },
    offline: process.env.OFFLINE_MODE === "1",
  });
}
