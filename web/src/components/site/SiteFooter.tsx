import Link from "next/link";
import { DOCS_URL, X_URL } from "@/lib/config";
import { Logo } from "../Logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-edge">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mute">
            Aurelian is an independent protocol built on Ink. It is not operated by or affiliated with Ink, Kraken, hookit.fun or any partner named on this site. Photos are illustrative unless shown with a listed property.
          </p>
        </div>
        <div className="space-y-2.5 text-sm">
          <div className="label mb-3">Protocol</div>
          <Link href="/app" className="block text-soft hover:text-accent-2">App</Link>
          <Link href="/app/properties" className="block text-soft hover:text-accent-2">Properties</Link>
          <Link href="/app/transparency" className="block text-soft hover:text-accent-2">Proof of Performance</Link>
          {DOCS_URL && <a href={DOCS_URL} className="block text-soft hover:text-accent-2">Docs</a>}
        </div>
        <div className="space-y-2.5 text-sm">
          <div className="label mb-3">Company</div>
          <a href={X_URL} target="_blank" rel="noreferrer" className="block text-soft hover:text-accent-2">X</a>
          <Link href="/terms" className="block text-soft hover:text-accent-2">Terms & disclosures</Link>
        </div>
      </div>
    </footer>
  );
}
