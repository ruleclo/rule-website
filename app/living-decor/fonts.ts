import { Playfair_Display } from "next/font/google";

// Loaded (and preloaded) on Living & Decor pages only. Applied via BrandShell's themeClass.

/** Living & Decor serif headings (`.theme-decor h1…h6` via --font-serif). */
export const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const decorFontClasses = playfair.variable;
