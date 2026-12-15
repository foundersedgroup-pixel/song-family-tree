import type { Metadata } from "next";
import { FunPath } from "@/components/FunPath";

export const metadata: Metadata = { title: "Fun path" };

export default function PathPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Fun path</h1>
      <p className="mb-6 mt-1 text-sm text-slate-400">
        Pick two songs to find the shortest chain of samples, covers and interpolations between them, six-degrees style.
        Chains only use songs explored so far.
      </p>
      <FunPath />
    </div>
  );
}
