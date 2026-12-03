import { Oswald, Space_Grotesk } from "next/font/google";

// Loaded (and preloaded) on Originals pages only, so the
// landing page don't download them. Applied via BrandShell's themeClass.

/** Originals headings (`.theme-originals h1…h6`, `.font-display`). */
export const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

/** The home hero headline: tall condensed capitals, like the old ruleclo.com. */
export const oswald = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
  display: "swap",
  weight: ["500", "700"],
});

export const originalsFontClasses = `${spaceGrotesk.variable} ${oswald.variable}`;
