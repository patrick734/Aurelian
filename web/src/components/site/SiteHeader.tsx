"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "../Icon";
import { Logo } from "../Logo";

const LINKS = [
  { href: "/app/properties", label: "Properties" },
  { href: "/app/stake", label: "Yield" },
  { href: "/app/transparency", label: "Transparency" },
  { href: "/#how", label: "About" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="relative z-20 border-b border-edge">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-5">
        <Link href="/">
          <Logo sub={null} size={32} />
        </Link>
        <nav className="hidden items-center gap-10 text-[0.8rem] tracking-[0.16em] text-soft uppercase md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-accent-2">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/app" className="btn btn-line hidden !px-5 !py-3 sm:inline-flex">
            Launch app <Icon name="arrow" size={15} />
          </Link>
          <button className="btn btn-ghost !p-2.5 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t border-edge px-6 py-4 md:hidden">
          {[...LINKS, { href: "/app", label: "Launch app" }].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-2 text-sm tracking-[0.14em] text-soft uppercase">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
