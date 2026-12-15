"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RandomLineageButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const res = await fetch("/api/random", { cache: "no-store" });
          const l = (await res.json()) as { root: string };
          router.push(`/song/${encodeURIComponent(l.root)}`);
        } finally {
          setBusy(false);
        }
      }}
      className={`rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-60 ${className}`}
    >
      {busy ? "Picking…" : "🎲 Random famous lineage"}
    </button>
  );
}
