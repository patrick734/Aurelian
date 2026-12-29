import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Terms & disclosures" };

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "What AURE is",
    p: [
      "AURE is a token on the Ink blockchain that represents a share of a portfolio of real estate held by Aurelian's property company. It is created only when USDT0 is deposited at the published net asset value (NAV), and destroyed when it is redeemed.",
      "Holding AURE entitles the holder to a share of the net rent the property company sends to the Aurelian income contract, in proportion to their balance, for as long as they hold it.",
    ],
  },
  {
    h: "Who can use it",
    p: [
      "Tokens that pay a share of property income are regulated as securities or collective investments in many countries. You are responsible for checking that you may hold AURE where you live. The issuer may switch on an allowlist so that AURE can only be held by approved addresses; if it does, minting and transfers are limited to those addresses.",
      "AURE is not offered to persons in any jurisdiction where the offer would be unlawful.",
    ],
  },
  {
    h: "Valuations and NAV",
    p: [
      "NAV is set from valuations by the independent valuer named on-chain and published with the hash and link of each report. Valuations are opinions of value at a date; the price a property actually sells for can differ. NAV can go down as well as up, and so can the amount you receive on redemption.",
      "If NAV is not refreshed within the period set in the NAV oracle, minting and redemptions pause until it is.",
    ],
  },
  {
    h: "Rent",
    p: [
      "Rent depends on tenants paying, vacancies, repairs, taxes and other costs. Figures shown as yields are worked out from payments already made and are not a forecast or a promise of future payments.",
    ],
  },
  {
    h: "Redemptions",
    p: [
      "Redemption requests join a first-in, first-out queue and are paid from USDT0 the property company sends to the fund, at the NAV current when each request is paid. Selling buildings takes time, so payouts can take weeks or months when many holders redeem at once. A request can be cancelled until it is paid.",
    ],
  },
  {
    h: "Smart contracts and records",
    p: [
      "Aurelian runs on smart contracts on Ink. Contracts can contain errors, and transactions on a blockchain cannot be reversed. The on-chain record shows what was published and by whom; it does not by itself prove that the underlying documents are accurate.",
      "The fund's owner can pause minting and redemptions, change fees within the limits fixed in the contracts, add valuers and attesters, and switch on the allowlist. A guardian can pause the fund for up to 72 hours.",
    ],
  },
  {
    h: "No advice",
    p: ["Nothing on this site is investment, legal or tax advice. Read the property and fund documents linked on-chain before you invest, and get independent advice if you need it."],
  },
  {
    h: "Independence",
    p: ["Aurelian is not operated by, endorsed by or affiliated with Ink, Kraken, Tether or any protocol named as a planned integration."],
  },
];

export default function Terms() {
  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-[820px] px-6 py-20">
        <h1 className="serif text-5xl">Terms & disclosures</h1>
        <p className="mt-4 text-soft">Please read these before minting, buying or staking AURE.</p>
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
