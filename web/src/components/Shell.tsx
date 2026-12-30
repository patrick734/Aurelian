"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { DEPLOYED, DOCS_URL, TOKEN_LIVE, X_URL } from "@/lib/config";
import { useData } from "@/lib/data";
import { amount, short, usd } from "@/lib/format";
import { useWallet } from "@/lib/wallet";
import { Connect } from "./Connect";
import { Icon } from "./Icon";
import { Logo, Mark } from "./Logo";

const NAV = [
  { href: "/app", label: "Overview", icon: "overview" },
  { href: "/app/invest", label: "Get AURE", icon: "invest" },
  { href: "/app/stake", label: "Stake & Yield", icon: "stake" },
  { href: "/app/govern", label: "Govern", icon: "vote" },
  { href: "/app/properties", label: "Properties", icon: "building" },
  { href: "/app/transparency", label: "Proof of Performance", icon: "shield" },
];

/** App frame after the mockups: a tall sidebar with the account card at the bottom, page title and wallet on one row. */
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { protocol, error } = useData();

  const side = (
    <div className="flex h-full flex-col">
      <Link href="/" className="mb-10 block px-2">
        <Logo />
      </Link>
      <nav className="flex flex-col gap-1.5">
        {NAV.map((n) => {
          const on = n.href === "/app" ? path === "/app" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className={`relative flex items-center gap-3.5 rounded-xl px-4 py-3.5 text-[0.98rem] transition-colors ${
                on ? "bg-panel-2 text-accent-2" : "text-soft hover:bg-white/[0.03] hover:text-text"
              }`}
            >
              {on && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-accent" />}
              <Icon name={n.icon} size={21} className={on ? "text-accent" : "text-soft"} />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto space-y-1.5 border-t border-edge pt-5">
        {DOCS_URL && (
          <a href={DOCS_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-soft hover:text-text">
            <Icon name="doc" size={20} /> Documentation
          </a>
        )}
        <a href={X_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-soft hover:text-text">
          <Icon name="external" size={20} /> Updates on X
        </a>
        <Account />
        <div className="flex items-center gap-2 px-2 pt-2 text-xs text-mute">
          <span className={error ? "h-[7px] w-[7px] rounded-full bg-down" : "live-dot"} /> Ink {protocol ? `block #${protocol.block.toString()}` : ""}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 border-r border-edge bg-[#0f0f10] px-4 py-7 lg:block">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-[290px] border-r border-edge bg-[#0f0f10] px-4 py-7" onClick={(e) => e.stopPropagation()}>
            {side}
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-edge bg-ink/90 px-4 py-3 backdrop-blur lg:hidden">
          <button className="btn btn-ghost !p-2.5" onClick={() => setOpen(true)} aria-label="Menu">
            <Icon name="menu" />
          </button>
          <Link href="/" aria-label="Aurelian">
            <Mark size={30} />
          </Link>
          <Connect variant="ghost" />
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-7 lg:px-10 lg:py-9">{DEPLOYED ? children : <NotDeployed />}</main>
      </div>
    </div>
  );
}

/** Bottom-left account card: who is connected and, if the allowlist is on, whether they are approved. */
function Account() {
  const { address } = useWallet();
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl border border-edge bg-panel p-3.5">
      <span className="icon-tile h-11 w-11 shrink-0">
        <Icon name="wallet" size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{address ? "Aurelian account" : "Not connected"}</div>
        <div className="truncate text-xs text-mute">
          {address ? short(address) : "Connect a wallet to stake"}
        </div>
      </div>
    </div>
  );
}

/** Top-right wallet box, as in the mockups: what the connected wallet holds, read from Ink. */
export function WalletBox() {
  const { address } = useWallet();
  const { position: me, protocol: p } = useData();
  if (!address) return <Connect />;
  return (
    <div className="flex items-center gap-4">
      <div className="panel flex items-center gap-4 !rounded-2xl px-5 py-3">
        <div>
          <div className="text-xs text-soft">{me ? "Your AURE" : "Connected"}</div>
          <div className="num mt-0.5 text-xl font-semibold">{me ? `${amount(me.aure + me.staked + me.cooling)} AURE` : short(address)}</div>
          {me && <div className="num text-xs text-accent">{amount(me.staked)} staked · {usd(me.earned)} rent to claim</div>}
          {!me && p && <div className="text-xs text-mute">{TOKEN_LIVE ? "AURE is live on hookit.fun" : "AURE launches on hookit.fun"}</div>}
        </div>
      </div>
      <div className="hidden sm:block">
        <Connect variant="ghost" />
      </div>
    </div>
  );
}

function NotDeployed() {
  return (
    <div className="panel p-10 text-center">
      <h1 className="serif text-3xl">Aurelian isn&apos;t live on Ink yet</h1>
      <p className="mt-3 text-soft">The app opens as soon as the property registry is published on Ink.</p>
    </div>
  );
}

/** Page title row used across the app: title and subtitle on the left, wallet on the right. */
export function PageHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0">
        <h1 className="serif text-[2.2rem] leading-tight md:text-[2.6rem]">{title}</h1>
        {sub && <div className="mt-1.5 text-[1.02rem] text-soft">{sub}</div>}
        {right && <div className="mt-4">{right}</div>}
      </div>
      <div className="hidden lg:block">
        <WalletBox />
      </div>
    </div>
  );
}
