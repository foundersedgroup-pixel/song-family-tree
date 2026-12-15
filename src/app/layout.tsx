import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { MILESTONE, buildInfo } from "@/lib/version";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Song Family Tree", template: "%s · Song Family Tree" },
  description: "Explore the musical lineage of any song: what it sampled, and who sampled it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1020",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const info = buildInfo();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0b1020]/90 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-100">
              <span aria-hidden className="text-lg">🌳</span>
              <span>Song Family Tree</span>
            </Link>
            <div className="ml-auto flex items-center gap-4 text-slate-300">
              <Link href="/rankings" className="hover:text-white">Rankings</Link>
              <Link href="/path" className="hover:text-white">Fun path</Link>
            </div>
          </nav>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t border-slate-800 px-4 py-4 text-center text-xs text-slate-500">
          Milestone {MILESTONE.number}: {MILESTONE.label}
          {info.sha && (
            <>
              {" · "}
              <span className="font-mono">{info.sha}</span>
            </>
          )}
          {" · "}No audio is hosted here. Listen links open Spotify or YouTube search.
        </footer>
      </body>
    </html>
  );
}
