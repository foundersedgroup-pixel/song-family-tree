import type { Metadata } from "next";
import { FunPath } from "@/components/FunPath";
import { PathIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Fun path" };

export default function PathPage() {
  return (
    <div className="flex-1">
      <section className="hero-wash" style={{ ["--wash" as string]: "#0e4a5c" }}>
        <div className="mx-auto flex max-w-3xl items-end gap-5 px-4 pb-6 pt-10 md:pt-14">
          <div className="grid h-24 w-24 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-sky-400 via-cyan-500 to-emerald-400 shadow-[0_16px_48px_rgba(0,0,0,0.6)] sm:h-36 sm:w-36">
            <PathIcon size={56} className="text-white drop-shadow-lg" />
          </div>
          <div className="fade-up">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Six degrees</p>
            <h1 className="mt-1 text-4xl font-black tracking-tight sm:text-6xl">Fun path</h1>
            <p className="mt-2 text-sm text-white/80">
              Pick two songs to find the shortest chain of samples, covers and interpolations between them. Chains only
              use songs explored so far.
            </p>
          </div>
        </div>
      </section>
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <FunPath />
      </div>
    </div>
  );
}
