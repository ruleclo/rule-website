import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import CustomCursor from "@/components/CustomCursor";
import SiteTracking from "@/components/SiteTracking";

// Fonts every page uses. Each shop loads its own extra fonts in its layout
// (app/originals/fonts.ts), so pages only download
// and preload what they show.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  // Resolves relative share-image and canonical addresses to the live domain.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ruleclo.com"),
  title: {
    default: "RULE",
    template: "%s | RULE",
  },
  description:
    "RULE is a Nepali brand: everyday clothing, delivered across Nepal.",
  applicationName: "RULE",
  keywords: ["Rule", "RULE", "Rule", "Rule Nepal", "clothing brand Nepal", "hoodies Nepal", "everyday clothing"],
  // The favicon set (app/favicon.ico, icon.png, apple-icon.png) is picked up from the app folder.
  // Search Console ownership: set GOOGLE_SITE_VERIFICATION to the code from its "HTML tag" option.
  ...(process.env.GOOGLE_SITE_VERIFICATION && { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }),
  // Pinterest website claim (Pinterest → Claim your website → "Add HTML tag").
  other: { "p:domain_verify": "faa4daa7c3be0ee2ae33f9035b3c2a66" },
  openGraph: {
    siteName: "RULE",
    title: "RULE",
    description: "Everyday clothing from Rule, made in Nepal.",
    type: "website",
    locale: "en_US",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-screen">
        {children}
        <SiteTracking />
        <CustomCursor />
      </body>
    </html>
  );
}
