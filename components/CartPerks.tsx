"use client";

import { amountToFreeShipping, formatNpr } from "@/lib/currency";
import { useBagTotals } from "@/store/OffersProvider";

/** Free-delivery progress, quantity deals and the "You save" line, shared by the cart page and drawer. */
export default function CartPerks() {
  const { subtotal, savings, dealSavings, applied, next, freeDeliveryMin } = useBagTotals();
  const remaining = amountToFreeShipping(subtotal, freeDeliveryMin);
  const progress = freeDeliveryMin > 0 ? Math.min(100, Math.round((subtotal / freeDeliveryMin) * 100)) : 100;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-[var(--brand-soft)] px-3.5 py-3">
        <p className="text-xs font-semibold text-[var(--color-ink)]">
          {remaining > 0 ? (
            <>
              Add <span className="text-[var(--brand-dark)]">{formatNpr(remaining)}</span> more for free delivery
            </>
          ) : (
            "🎉 You've unlocked free delivery"
          )}
        </p>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/70"
          role="progressbar"
          aria-label="Progress to free delivery"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-700 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      {next && (
        <p className="text-xs font-semibold text-[var(--color-ink)]">
          Add {next.need} more {next.deal.productIds === null ? "" : "from the offer "}to save {next.deal.percent}%
        </p>
      )}
      {applied && dealSavings > 0 && (
        <div className="flex justify-between text-sm font-semibold text-emerald-700">
          <span>
            Buy {applied.minQty}, save {applied.percent}%
          </span>
          <span>−{formatNpr(dealSavings)}</span>
        </div>
      )}
      {savings > dealSavings && (
        <div className="flex justify-between text-sm font-semibold text-emerald-700">
          <span>{dealSavings > 0 ? "You save in total" : "You save"}</span>
          <span>−{formatNpr(savings)}</span>
        </div>
      )}
    </div>
  );
}
