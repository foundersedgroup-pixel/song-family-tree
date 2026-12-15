import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getStore } from "@/lib/store";
import { appMode } from "@/lib/live";
import { buildUniverse } from "@/lib/universe";
import { UniverseExplorer } from "@/components/UniverseExplorer";

export const metadata: Metadata = { title: "Universe" };

export default function UniversePage() {
  return (
    <Suspense
      fallback={
        <div className="grid flex-1 place-items-center py-24 text-sm text-zinc-400">
          <div className="flex flex-col items-center gap-3">
            <span className="eq" aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
            Mapping the universe…
          </div>
        </div>
      }
    >
      <UniverseContent />
    </Suspense>
  );
}

async function UniverseContent() {
  await connection();
  return <UniverseExplorer graph={buildUniverse(getStore(), { mode: appMode() })} />;
}
