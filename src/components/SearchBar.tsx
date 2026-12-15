"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "./Icons";
import { SongArt } from "./SongArt";

type Result = { id: string; title: string; artist: string; year?: number; source: "local" | "genius" };

export function SearchBar({
  autoFocus = false,
  placeholder = "Search any song, e.g. “Gangsta's Paradise”",
  onPick,
  compact = false,
}: {
  autoFocus?: boolean;
  placeholder?: string;
  /** If set, picking a result calls this instead of navigating. */
  onPick?: (r: Result) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const data = (await res.json()) as { results: Result[] };
        setResults(data.results);
        setActive(0);
        setOpen(true);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Search is unavailable right now. Try again in a moment.");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pick = (r: Result) => {
    setOpen(false);
    if (onPick) {
      onPick(r);
      setQ(`${r.title} — ${r.artist}`);
    } else router.push(`/song/${encodeURIComponent(r.id)}`);
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <SearchIcon
        size={compact ? 18 : 22}
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-zinc-400 ${compact ? "left-3.5" : "left-5"}`}
      />
      <input
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search for a song"
        autoFocus={autoFocus}
        value={q}
        placeholder={placeholder}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => {
          if (results.length) setOpen(true);
        }}
        onKeyDown={(e) => {
          if (!open || !results.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={`w-full rounded-full border border-transparent bg-zinc-900 text-zinc-100 shadow-inner transition placeholder:text-zinc-500 hover:border-zinc-700 hover:bg-zinc-800/80 focus:border-white focus:bg-zinc-800 focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
          compact ? "h-11 pl-10 pr-4 text-sm" : "h-14 pl-14 pr-6 text-base"
        }`}
      />
      {loading && (
        <span className="absolute right-4 top-1/2 -translate-y-1/2" aria-label="Searching">
          <span className="eq scale-75" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        </span>
      )}
      {error && q.trim().length >= 2 && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {open && q.trim().length >= 2 && !loading && (
        <ul
          id={listId}
          role="listbox"
          className="fade-up absolute z-40 mt-2 max-h-96 w-full overflow-auto rounded-xl bg-zinc-900 p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.7)] ring-1 ring-white/10"
        >
          {results.length === 0 && (
            <li className="px-4 py-3 text-sm text-zinc-400">
              No songs found for “{q}”. In seed mode only the bundled lineages are searchable.
            </li>
          )}
          {results.map((r, i) => (
            <li
              key={r.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 ${i === active ? "bg-white/10" : ""}`}
            >
              <SongArt id={r.id} title={r.title} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-zinc-100">{r.title}</span>
                <span className="block truncate text-sm text-zinc-400">
                  {r.artist}
                  {r.year ? ` · ${r.year}` : ""}
                </span>
              </span>
              {r.source === "genius" && <span className="shrink-0 text-[10px] uppercase tracking-wide text-zinc-500">Genius</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
