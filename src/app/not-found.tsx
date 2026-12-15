import Link from "next/link";
import { SearchBar } from "@/components/SearchBar";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that song</h1>
      <p className="mt-2 text-slate-400">It may not be in the seed data yet, or the link is out of date. Try a search:</p>
      <div className="mt-6 text-left">
        <SearchBar autoFocus />
      </div>
      <Link href="/" className="mt-6 inline-block text-sm text-fuchsia-300 hover:underline">
        ← Back home
      </Link>
    </div>
  );
}
