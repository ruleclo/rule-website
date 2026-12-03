import type { Metadata } from "next";
import CartView from "@/components/CartView";

export const metadata: Metadata = { title: "Cart", robots: { index: false, follow: true } };

export default function OriginalsCartPage() {
  return <CartView />;
}
