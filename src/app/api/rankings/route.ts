import { connection } from "next/server";
import { computeRankings } from "@/lib/rankings";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  await connection();
  const limit = Math.max(1, Math.min(100, Number(new URL(request.url).searchParams.get("limit")) || 25));
  return Response.json(computeRankings(getStore(), limit));
}
