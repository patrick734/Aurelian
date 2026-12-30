import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Terms & disclosures" };

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "What AURE is",
    p: [
      "AURE is a token on the Ink blockchain, launched on hookit.fun. Its supply is set by that launch, and its price is set by whoever buys and sells it. Aurelian does not buy back, redeem or guarantee a price for AURE.",
      "AURE staked in Aurelian's staking contract (as stAURE) receives the net rent the property company sends to Aurelian's income contract, in USDT0, in proportion to the amount staked, streamed over 30 days from each payment. AURE that is not staked receives no rent. Holding AURE does not give legal title to any building.",
    ],
  },
  {
    h: "Before the launch",
    p: [
      "The hookit.fun launch date has not been set and will be announced on Aurelian's X account. Until AURE launches, no AURE exists: any token using the name before the launch is not Aurelian's. The only AURE contract is the one published on this site after the launch.",
    ],
  },
  {
    h: "Who can use it",
    p: [
      "Tokens that pay a share of property income are regulated as securities or collective investments in many countries. You are responsible for checking that you may hold and stake AURE where you live.",
      "AURE is not offered to persons in any jurisdiction where the offer would be unlawful.",
    ],
  },
  {
    h: "Valuations",
    p: [
      "Valuations of the portfolio and of each property are made by the independent valuers and managers named on-chain and published with the hash and link of each report. Valuations are opinions of value at a date; the price a property actually sells for can differ. They are published for transparency and do not set the price of AURE.",
    ],
  },
  {
    h: "Rent",
    p: [
      "Rent depends on tenants paying, vacancies, repairs, taxes and other costs. Figures shown as yields or rent per staked AURE are worked out from payments already made and are not a forecast or a promise of future payments.",
    ],
  },
  {
    h: "Example listings",
    p: [
      "The Properties page shows example listings, marked as examples, to show what a listing looks like. Aurelian does not own those buildings; their photos are stock photos and their figures are made up for illustration.",
    ],
  },
  {
    h: "Smart contracts and records",
    p: [
      "Aurelian runs on smart contracts on Ink. Contracts can contain errors, and transactions on a blockchain cannot be reversed. The on-chain record shows what was published and by whom; it does not by itself prove that the underlying documents are accurate.",
      "The team wallet can add valuers and attesters, list properties and publish reward drops. The management fee (at most 20% of rent, the limit fixed in the contracts), where fees go and who may send rent are set by stAURE votes through the governor, after a 2-day timelock. Unstaking takes a 7-day cooldown.",
    ],
  },
  {
    h: "No advice",
    p: ["Nothing on this site is investment, legal or tax advice. Read the property documents linked on-chain before you buy or stake AURE, and get independent advice if you need it."],
  },
  {
    h: "Independence",
    p: ["Aurelian is not operated by, endorsed by or affiliated with Ink, Kraken, Tether, hookit.fun or any protocol named as a planned integration."],
  },
];

export default function Terms() {
  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-[820px] px-6 py-20">
        <h1 className="serif text-5xl">Terms & disclosures</h1>
        <p className="mt-4 text-soft">Please read these before buying or staking AURE.</p>
        <div className="mt-12 space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.h}>
              <h2 className="serif text-3xl text-accent-2">{s.h}</h2>
              {s.p.map((t, i) => (
                <p key={i} className="mt-3 leading-relaxed text-soft">
                  {t}
                </p>
              ))}
            </section>
          ))}
          {CONTACT_EMAIL && (
            <p className="text-soft">
              Questions: <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent">{CONTACT_EMAIL}</a>
            </p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
