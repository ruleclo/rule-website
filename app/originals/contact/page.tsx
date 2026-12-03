import ContactView from "@/components/ContactView";
import { shopPageMeta } from "@/lib/seo";

export async function generateMetadata() {
  return shopPageMeta("originals", {
    path: "/contact",
    title: "Contact",
    description: "Contact KARMALU Originals on WhatsApp, by phone or by email about sizes, orders and delivery across Nepal.",
  });
}

export default function OriginalsContactPage() {
  return <ContactView />;
}
