import OriginalsHome from "@/components/OriginalsHome";
import PuzzleIntro from "@/components/PuzzleIntro";
import { organizationJsonLd, shopPageMeta, websiteJsonLd } from "@/lib/seo";

export async function generateMetadata() {
  return shopPageMeta("originals", {
    description:
      "KARMALU Originals is a Nepali clothing brand: everyday hoodies, sweatshirts, jackets, denim, tees and trousers for men and women, delivered across Nepal.",
  });
}

export default function OriginalsHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([websiteJsonLd("originals"), organizationJsonLd("originals")]).replace(/</g, "\\u003c") }}
      />
      <PuzzleIntro id="originals" sub="ORIGINALS" />
      <OriginalsHome />
    </>
  );
}
