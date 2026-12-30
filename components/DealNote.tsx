"use client";

import { Tag } from "@/components/icons";
import { useOffers } from "@/store/OffersProvider";

/** "Buy 3, save 10%" on the product page, when a live deal covers this product. */
export default function DealNote({ productId }: { productId: string }) {
  const { deals } = useOffers().offers;
  const deal = deals
    .filter((d) => d.productIds === null || d.productIds.includes(productId))
    .sort((a, b) => b.percent - a.percent)[0];
  if (!deal) return null;
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-[var(--aw-ink)]">
      <Tag size={15} className="mt-0.5 shrink-0" />
      <span>
        Buy {deal.minQty}, save {deal.percent}%.{" "}
        <span className="text-[var(--aw-ink-muted)]">
          {deal.productIds === null ? "Mix any products." : "Mix any products in this offer."} Taken off in your bag.
        </span>
      </span>
    </p>
  );
}
