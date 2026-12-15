"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShuffleIcon } from "./Icons";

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
      className={`inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-7 text-sm font-bold text-black shadow-[0_8px_30px_rgba(30,215,96,0.35)] transition hover:scale-[1.04] hover:bg-accent-strong active:scale-100 disabled:opacity-60 ${className}`}
    >
      <ShuffleIcon size={18} />
      {busy ? "Picking…" : "Random famous lineage"}
    </button>
  );
}
