import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Google_Sans } from "next/font/google";
import { ConsentManager } from "@/components/consent";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { RevealObserver } from "@/components/reveal";
import { SITE } from "@/lib/site";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const googleSans = Google_Sans({ subsets: ["latin"], variable: "--font-gsans", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — Grants, fellowships & VCs matched to your startup`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  openGraph: {
    title: `${SITE.name} — Find funding for your startup`,
    description: SITE.description,
    siteName: SITE.name,
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${geist.variable} ${geistMono.variable} ${googleSans.variable}`}>
      <body className="min-h-dvh bg-bg text-fg antialiased">
        <Header />
        <main className="min-h-[calc(100dvh-64px)]">{children}</main>
        <Footer />
        <RevealObserver />
        <ConsentManager />
      </body>
    </html>
  );
}
