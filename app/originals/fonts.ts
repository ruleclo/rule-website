import { Instrument_Serif, Space_Grotesk } from "next/font/google";

// Loaded (and preloaded) on Originals pages only, so Living & Decor and the
// landing page don't download them. Applied via BrandShell's themeClass.

/** Originals headings (`.theme-originals h1…h6`, `.font-display`). */
export const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

/** Home hero headline (`.font-hero`) and italic accents (`.font-serif`, real italic). */
export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  display: "swap",
  weight: "400",
  style: ["normal", "italic"],
});

export const originalsFontClasses = `${spaceGrotesk.variable} ${instrumentSerif.variable}`;
