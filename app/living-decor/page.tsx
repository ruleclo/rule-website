import { SHOP_BASE } from "@/lib/shops";
import DecorHome from "@/components/DecorHome";
import PuzzleIntro from "@/components/PuzzleIntro";
import { getHomeHero } from "@/lib/catalog-server";
import { heroObjectPosition } from "@/lib/home-hero";

export default async function LivingDecorHome() {
  const hero = await getHomeHero("decor");

  return (
    <>
      <PuzzleIntro id="decor" sub="LIVING & DECOR" />
      <DecorHome
        brand="decor"
        basePath={SHOP_BASE.decor}
        hero={{
          eyebrow: "Curated home essentials",
          title: "Modern pieces for a calmer, warmer home.",
          subtitle:
            "Shop rugs, lamps, vases and textiles selected for honest materials, sculptural shapes, and rooms that feel lived in.",
          image: hero.image,
          imagePosition: heroObjectPosition(hero.focus),
          highlights: [
            "Natural materials",
            "Quiet luxury",
            "Made for daily living",
          ],
          overlayEyebrow: "This season",
          overlayTitle: "Layered neutrals, warm textures.",
          overlayText:
            "Explore a refined edit of rugs, woven textures, and sculptural accents.",
        }}
      />
    </>
  );
}
