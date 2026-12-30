import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { SITE_URL, TOKEN_LIVE } from "@/lib/config";
import "./globals.css";

const title = "Aurelian · Tokenized real estate on Ink";
const description = `Rent from real buildings, on Ink. Stake $AURE to earn it in USDT0; every property, valuation and payment is published on-chain. $AURE ${TOKEN_LIVE ? "is live" : "launches"} on hookit.fun.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: "%s · Aurelian" },
  description,
  openGraph: { title, description, siteName: "Aurelian", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#09090a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
