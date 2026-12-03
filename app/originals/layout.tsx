import type { Metadata } from "next";
import BrandShell from "@/components/BrandShell";
import WorldEntrance from "@/components/WorldEntrance";
import { originalsFontClasses } from "./fonts";
import { SHOP_HOME_TITLE } from "@/lib/seo";

export const metadata: Metadata = {
  title: {
    default: SHOP_HOME_TITLE.originals,
    template: "%s | KARMALU Originals",
  },
  description:
    "KARMALU Originals is a Nepali clothing brand: everyday hoodies, sweatshirts, jackets, denim, tees and trousers for men and women, delivered across Nepal.",
};

export default function OriginalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BrandShell brand="originals" themeClass={`theme-originals ${originalsFontClasses}`}>
      <WorldEntrance>{children}</WorldEntrance>
    </BrandShell>
  );
}
