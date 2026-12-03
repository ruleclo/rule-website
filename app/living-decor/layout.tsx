import type { Metadata } from "next";
import BrandShell from "@/components/BrandShell";
import WorldEntrance from "@/components/WorldEntrance";
import { decorFontClasses } from "./fonts";

export const metadata: Metadata = {
  title: {
    default: "Living & Decor",
    template: "%s | RULE Living & Decor",
  },
  description:
    "Warm, organic pieces for the home — rugs, cushions, vases, wall art and lamps from RULE Living & Decor.",
};

export default function LivingDecorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BrandShell brand="decor" themeClass={`theme-decor ${decorFontClasses}`}>
      <WorldEntrance>{children}</WorldEntrance>
    </BrandShell>
  );
}
