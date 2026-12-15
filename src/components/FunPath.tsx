"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchBar } from "./SearchBar";
import { RELATION_COLORS } from "@/lib/relationStyle";
import type { PathView } from "@/lib/pathView";

type Pick = { id: string; title: string; artist: string };

const EXAMPLES: { from: Pick; to: Pick; artistHops: boolean }[] = [
  {
    from: { id: "the-rolling-stones--the-last-time", title: "The Last Time", artist: "The Rolling Stones" },
    to: { id: "the-verve--bitter-sweet-symphony", title: "Bitter Sweet Symphony", artist: "The Verve" },
    artistHops: false,
  },
  {
    from: { id: "gloria-jones--tainted-love", title: "Tainted Love", artist: "Gloria Jones" },
    to: { id: "rihanna--sos", title: "SOS", artist: "Rihanna" },
    artistHops: false,
  },
  {
    from: { id: "edwin-birdsong--cola-bottle-baby", title: "Cola Bottle Baby", artist: "Edwin Birdsong" },
    to: { id: "kanye-west-feat-jamie-foxx--gold-digger", title: "Gold Digger", artist: "Kanye West feat. Jamie Foxx" },
    artistHops: true,
  },
  {
    from: { id: "james-brown--funky-drummer", title: "Funky Drummer", artist: "James Brown" },
    to: { id: "the-family--nothing-compares-2-u", title: "Nothing Compares 2 U", artist: "The Family" },
    artistHops: true,
  },
];

export function FunPath() {
  const [from, setFrom] = useState<Pick | null>(null);
  const [to, setTo] = useState<Pick | null>(null);
  const [artistHops, setArtistHops] = useState(false);
  const [result, setResult] = useState<PathView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerKey, setPickerKey] = useState(0);

  const run = async (a: Pick, b: Pick, hops: boolean) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const qs = new URLSearchParams({ from: a.id, to: b.id, artistHops: hops ? "1" : "0" });
      const res = await fetch(`/api/path?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      setResult(data as PathView);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-400">From</span>
          <SearchBar key={`a${pickerKey}`} compact placeholder="First song…" onPick={(r) => setFrom(r)} />
          {from && <span className="mt-1 block truncate text-xs text-slate-400">Picked: {from.title} · {from.artist}</span>}
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-400">To</span>
          <SearchBar key={`b${pickerKey}`} compact placeholder="Second song…" onPick={(r) => setTo(r)} />
          {to && <span className="mt-1 block truncate text-xs text-slate-400">Picked: {to.title} · {to.artist}</span>}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={!from || !to || loading}
          onClick={() => from && to && run(from, to, artistHops)}
          className="rounded-lg bg-fuchsia-600 px-4 py-2 text-sm font-medium text-white hover:bg-fuchsia-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          {loading ? "Searching…" : "Find the chain"}
        </button>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={artistHops} onChange={(e) => setArtistHops(e.target.checked)} className="h-4 w-4 accent-fuchsia-500" />
          Allow jumps between songs by the same artist
        </label>
      </div>

      <div>
        <p className="mb-2 text-xs uppercase tracking-wider text-slate-500">Try one</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={`${ex.from.id}>${ex.to.id}`}
              type="button"
              onClick={() => {
                setFrom(ex.from);
                setTo(ex.to);
                setArtistHops(ex.artistHops);
                setPickerKey((k) => k + 1);
                run(ex.from, ex.to, ex.artistHops);
              }}
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:border-slate-500 hover:bg-slate-800"
            >
              {ex.from.title} → {ex.to.title}
              {ex.artistHops ? " (artist jumps)" : ""}
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

      {result && !result.found && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-300">
          No borrowing chain connects these two among the {result.totalSongs} songs explored so far.
          {!artistHops && " Try allowing jumps between songs by the same artist."}
        </div>
      )}

      {result?.found && (
        <div>
          <p className="mb-3 text-sm text-slate-400">
            {result.steps.length - 1 === 0
              ? "That's the same song."
              : `${result.steps.length - 1} step${result.steps.length - 1 === 1 ? "" : "s"} apart.`}
          </p>
          <ol className="space-y-0">
            {result.steps.map((s, i) => (
              <li key={`${s.song.id}-${i}`}>
                {s.link && (
                  <div className="ml-5 flex items-center gap-2 border-l-2 border-dashed border-slate-700 py-2 pl-4 text-xs text-slate-400">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: s.link.kind === "borrow" ? RELATION_COLORS[s.link.type] : "#94a3b8" }}
                    />
                    {s.link.sentence}
                  </div>
                )}
                <Link
                  href={`/song/${encodeURIComponent(s.song.id)}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 hover:border-slate-600"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-800 font-mono text-xs text-slate-300">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{s.song.title}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {s.song.artist}
                      {s.song.year ? ` · ${s.song.year}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
