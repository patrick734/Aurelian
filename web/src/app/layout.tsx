import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { SITE_URL } from "@/lib/config";
import "./globals.css";

const title = "Aurelian · Tokenized real estate on Ink";
const description = "Own a share of income-producing buildings on Ink. Rent paid on-chain in USDT0, NAV and property reports published on-chain.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: "%s · Aurelian" },
  description,
  openGraph: { title, description, siteName: "Aurelian", type: "website" },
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
