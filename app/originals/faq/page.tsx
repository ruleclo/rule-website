import FaqView from "@/components/FaqView";
import { shopPageMeta } from "@/lib/seo";
import { getFaqs } from "@/data/faqs";

export async function generateMetadata() {
  return shopPageMeta("originals", {
    path: "/faq",
    title: "FAQ",
    description: "Answers about ordering from KARMALU Originals: sizes, delivery across Nepal, payment, cash on delivery, exchanges and returns.",
  });
}

export default function OriginalsFaqPage() {
  return <FaqView items={getFaqs("originals")} />;
}
