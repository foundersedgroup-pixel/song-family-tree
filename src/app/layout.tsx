import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MILESTONE, buildInfo } from "@/lib/version";
import { NavBar } from "@/components/NavBar";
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
  themeColor: "#000000",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const info = buildInfo();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <NavBar />
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="px-4 py-6 text-center text-xs text-zinc-600">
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
