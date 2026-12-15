import { connection } from "next/server";
import { randomLineage } from "@/lib/live";

export async function GET() {
  await connection();
  const l = randomLineage();
  return Response.json(l);
}
