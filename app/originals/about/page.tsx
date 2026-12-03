import { shopHref } from "@/lib/shops";
import { shopPageMeta } from "@/lib/seo";
import AboutView from "@/components/AboutView";

export async function generateMetadata() {
  return shopPageMeta("originals", {
    path: "/about",
    title: "About",
    description: "The story behind RULE: quality clothing at an honest price, made in Nepal. Breaking the norms, setting the standard.",
  });
}

export default function OriginalsAboutPage() {
  return (
    <AboutView
      content={{
        eyebrow: "Our story",
        title: "Breaking the norms. Setting the standard.",
        intro:
          "At Rule, we believe great clothing shouldn’t have to come with an unreasonable price tag.",
        image:
          "https://res.cloudinary.com/kuixtkzo/image/upload/v1796300297/rule/o24oeyoanijkuv3ulsgv.webp",
        story: [
          "At Rule, we believe great clothing shouldn’t have to come with an unreasonable price tag.",
          "Our focus has always been quality at an affordable price, putting more effort into research, development, fabrics, fit and construction rather than relying solely on aggressive marketing.",
          "We’d rather let the product speak for itself. Every piece is made with the intention of giving you something we genuinely believe in: something we would choose for ourselves.",
        ],
        stats: [
          { value: "28", label: "Pieces" },
          { value: "3", label: "Collections" },
          { value: "M–XXL", label: "Size range" },
        ],
        values: [
          {
            title: "Quality first",
            body: "Our effort goes into fabrics, fit and construction.",
          },
          {
            title: "An honest price",
            body: "Great clothing without an unreasonable price tag.",
          },
          {
            title: "Pieces we believe in",
            body: "We only make what we would choose for ourselves.",
          },
        ],
        ctaHref: shopHref("originals", "/shop"),
      }}
    />
  );
}
