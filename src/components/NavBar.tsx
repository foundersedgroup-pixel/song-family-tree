"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentType } from "react";
import { SearchBar } from "./SearchBar";
import { HomeIcon, Logo, PathIcon, TrophyIcon, WebIcon } from "./Icons";

const LINKS: { href: string; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/universe", label: "Universe", Icon: WebIcon },
  { href: "/rankings", label: "Rankings", Icon: TrophyIcon },
  { href: "/path", label: "Fun path", Icon: PathIcon },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** On /song/[id] the pathname isn't known while prerendering, so render a neutral shell first. */
export function NavBar() {
  return (
    <Suspense fallback={<NavShell path="" />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <NavShell path={usePathname()} />;
}

function NavShell({ path }: { path: string }) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-black/85 backdrop-blur-xl">
        <nav className="flex items-center gap-3 px-3 py-2.5 md:px-5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 font-bold tracking-tight text-white">
            <Logo />
            <span className="text-[15px]">Song Family Tree</span>
          </Link>
          <div className="mx-auto hidden w-full max-w-md items-center gap-2 md:flex">
            <Link
              href="/"
              aria-label="Home"
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zinc-900 transition hover:scale-105 hover:bg-zinc-800 ${
                path === "/" ? "text-white" : "text-zinc-400"
              }`}
            >
              <HomeIcon size={22} />
            </Link>
            <SearchBar compact placeholder="What song do you want to trace?" />
          </div>
          <div className="ml-auto hidden items-center gap-1 md:flex">
            {LINKS.slice(1).map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                  isActive(path, href) ? "bg-white text-black" : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </nav>
      </header>

      {/* Mobile tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 bg-gradient-to-t from-black via-black/95 to-black/70 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur md:hidden"
      >
        {LINKS.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${
              isActive(path, href) ? "text-white" : "text-zinc-500"
            }`}
          >
            <Icon size={22} />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
