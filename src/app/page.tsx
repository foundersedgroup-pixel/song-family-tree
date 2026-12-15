import Link from "next/link";
import { seed } from "@/lib/store";
import { SearchBar } from "@/components/SearchBar";
import { RandomLineageButton } from "@/components/RandomLineageButton";

export default function Home() {
  const byId = new Map(seed.songs.map((s) => [s.id, s]));
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <section className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Every song has a family tree.</h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          See what a song sampled, interpolated or covered, and which later songs borrowed from it. Every song gets an
          originality rating.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <SearchBar autoFocus />
          </div>
          <RandomLineageButton />
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Famous lineages</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {seed.lineages.map((l) => {
            const s = byId.get(l.root)!;
            return (
              <li key={l.id}>
                <Link
                  href={`/song/${encodeURIComponent(l.root)}`}
                  className="block rounded-lg border border-slate-800 bg-slate-900/60 p-3 hover:border-slate-500"
                >
                  <div className="font-medium">{l.name}</div>
                  <div className="text-sm text-slate-400">
                    {s.title} · {s.artist} · {s.year}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
