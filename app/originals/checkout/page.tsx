import type { Metadata } from "next";
import CheckoutView from "@/components/CheckoutView";

export const metadata: Metadata = { title: "Order Request", robots: { index: false, follow: true } };

export default function OriginalsCheckoutPage() {
  return <CheckoutView />;
}
