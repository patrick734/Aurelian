import Link from "next/link";
import { Icon, RingIcon } from "@/components/Icon";
import { Reveal } from "@/components/Motion";
import { HeroPhoto } from "@/components/site/HeroPhoto";
import { Photo } from "@/components/Photo";
import { STOCK } from "@/lib/photos";
import { LiveStats } from "@/components/site/LiveStats";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

const STEPS = [
  { icon: "coins", t: "Mint at NAV", d: "Deposit USDT0 and receive AURE at the fund's net asset value per token, published on-chain with the valuation report behind it." },
  { icon: "building", t: "Rent, paid on-chain", d: "Each period's net rent arrives in USDT0 and is shared across every AURE holder by balance. Claim it whenever you like." },
  { icon: "stake", t: "Stake for more", d: "Stake AURE as stAURE for a boosted share of rent, a share of protocol fees, and a vote on how Aurelian is run." },
  { icon: "clock", t: "Exit through the queue", d: "Ask to redeem and your AURE joins a first-in, first-out queue, paid at the NAV current when your turn comes." },
];

const PROOF = [
  { t: "Ownership", d: "Every property is listed with its title and company documents, and a fingerprint (hash) of those files, so no document can be quietly swapped." },
  { t: "Performance", d: "Named valuers and managers publish each period's valuation, occupancy, rent and costs, each with its signed report." },
  { t: "NAV", d: "The price you mint and redeem at is posted on-chain with its report. Large moves need the owner, and stale NAV stops minting." },
  { t: "Cash flow", d: "Every rent payment and how it was split between holders, stakers and fees is recorded on Ink, permanently." },
];

const PLANNED = [
  { t: "Tydro", d: "AURE as collateral" },
  { t: "Nado", d: "AURE markets" },
  { t: "xStocks", d: "Diversified real-world portfolios" },
];

const FAQ = [
  { q: "What is AURE?", a: "A token for a share of the Aurelian property portfolio. It is only created when someone deposits USDT0 at NAV, and only destroyed when it is redeemed, so the supply follows the money in the fund. There is no presale and no team allocation of AURE." },
  { q: "Where does the rent come from?", a: "From the tenants of the buildings the fund owns. The property company collects it, pays the running costs, and sends the net rent to Aurelian's income contract on Ink, which shares it out." },
  { q: "Who sets the NAV?", a: "An independent valuer, named on-chain. Each NAV comes with the hash and link of the report behind it. A valuer can't move NAV by more than a set limit in one update, and if NAV isn't refreshed in time, minting and redemptions pause." },
  { q: "How do I get my money out?", a: "Sell AURE to someone else, or join the redemption queue. Queued requests are paid in order from USDT0 the property company sets aside, at the NAV current when each one is paid." },
  { q: "Where are the properties?", a: "Each one appears on the Properties page with its documents and reports as soon as the fund acquires it. Until then that page is empty: nothing is shown that isn't real." },
];

export default function Home() {
  return (
    <div className="overflow-x-hidden">
      <SiteHeader />

      <section className="relative">
        <HeroPhoto />
        <div className="relative mx-auto max-w-[1240px] px-6 pt-24 pb-28 md:pt-36 md:pb-44">
          <Reveal>
            <div className="text-[0.8rem] font-semibold tracking-[0.16em] text-accent uppercase">Tokenized real estate on Ink</div>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="serif mt-6 text-[3.2rem] leading-[1.02] md:text-[5.2rem]">
              Own real buildings.
              <br />
              <span className="text-accent">Earn real yield.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-soft">
              Aurelian brings fractional ownership of cash-flowing real estate on-chain. Rent is paid in USDT0, and every valuation and report is published on Ink.
            </p>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/app/properties" className="btn btn-line">
                Explore properties <Icon name="arrow" size={16} />
              </Link>
              <Link href="/app/transparency" className="btn btn-ghost">
                Proof of Performance
              </Link>
            </div>
          </Reveal>
        </div>
        <div className="absolute right-[6%] bottom-10 hidden h-20 w-20 items-center justify-center rounded-full border border-accent/60 text-center text-[0.72rem] leading-tight tracking-[0.18em] text-accent-2 md:flex">
          ON
          <br />
          INK
        </div>
      </section>

      <section className="border-y border-edge bg-panel/40">
        <div className="mx-auto max-w-[1240px] px-6">
          <LiveStats />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-[1240px] px-6 py-24">
        <Reveal>
          <div className="text-[0.8rem] font-semibold tracking-[0.16em] text-accent uppercase">How it works</div>
          <h2 className="serif mt-3 text-5xl">One token. Real rent.</h2>
        </Reveal>
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.05fr_1.6fr]">
          <Reveal className="hidden lg:block">
            <Photo stock={STOCK.residence} alt="Residential building at dusk" className="h-full min-h-[420px] w-full rounded-2xl" />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <Reveal key={s.t} delay={i * 0.06} className="panel p-7">
              <RingIcon name={s.icon} />
              <h3 className="serif mt-6 text-2xl">{s.t}</h3>
              <p className="mt-3 text-sm leading-relaxed text-soft">{s.d}</p>
            </Reveal>
          ))}
          </div>
        </div>
      </section>

      <section className="border-t border-edge">
        <div className="mx-auto grid max-w-[1240px] gap-14 px-6 py-24 lg:grid-cols-[1fr_1.3fr]">
          <Reveal>
            <div className="text-[0.8rem] font-semibold tracking-[0.16em] text-accent uppercase">Proof of Performance</div>
            <h2 className="serif mt-3 text-5xl leading-tight">Real buildings. Real yield. Real transparency.</h2>
            <p className="mt-6 max-w-md leading-relaxed text-soft">
              Real estate is usually a black box. Aurelian puts its record on Ink: who owns what, what it&apos;s worth, what it earned, and who said so.
            </p>
            <Link href="/app/transparency" className="btn btn-line mt-9">
              See the record <Icon name="arrow" size={16} />
            </Link>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {PROOF.map((p, i) => (
              <Reveal key={p.t} delay={i * 0.06} className="panel p-6">
                <div className="flex items-center gap-2 text-accent">
                  <Icon name="check" size={16} />
                  <span className="label !text-accent">{p.t}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-soft">{p.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-edge">
        <div className="mx-auto max-w-[1240px] px-6 py-24">
          <Reveal>
            <div className="text-[0.8rem] font-semibold tracking-[0.16em] text-accent uppercase">Built for Ink</div>
            <h2 className="serif mt-3 text-5xl">Hard assets that work on-chain.</h2>
            <p className="mt-5 max-w-2xl leading-relaxed text-soft">AURE is a plain ERC-20 on Ink, so it can plug into the rest of the ecosystem. These integrations are planned; each goes live only once its partner lists AURE.</p>
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLANNED.map((x, i) => (
              <Reveal key={x.t} delay={i * 0.05} className="panel flex items-center justify-between p-6">
                <div>
                  <div className="serif text-2xl">{x.t}</div>
                  <div className="mt-1 text-sm text-mute">{x.d}</div>
                </div>
                <span className="rounded-full border border-edge-2 px-2.5 py-1 text-[0.68rem] tracking-[0.12em] text-mute uppercase">Planned</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-edge">
        <div className="mx-auto max-w-[900px] px-6 py-24">
          <Reveal>
            <h2 className="serif text-5xl">Questions</h2>
          </Reveal>
          <div className="mt-10 divide-y divide-edge border-y border-edge">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg">
                  {f.q}
                  <Icon name="down" className="shrink-0 text-accent transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-4 leading-relaxed text-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
