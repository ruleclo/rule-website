"use client";

import Link from "@/components/ShopLink";
import { useBrand, useWishlist } from "@/store/BrandProvider";
import { Heart } from "@/components/icons";

/** Navbar heart, just left of the cart: opens the wishlist page, with a count badge. */
export default function WishlistIcon({ className = "" }: { className?: string }) {
  const { basePath } = useBrand();
  const { count } = useWishlist();

  return (
    <Link
      href={`${basePath}/wishlist`}
      aria-label={count > 0 ? `Wishlist (${count} saved)` : "Wishlist"}
      className={`relative inline-flex items-center justify-center w-10 h-10 rounded-full text-[var(--color-ink)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)] transition-colors ${className}`}
    >
      <Heart size={20} />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand)] text-[var(--brand-contrast)] text-[10px] font-bold flex items-center justify-center">
          {count}
        </span>
      )}
    </Link>
  );
}
