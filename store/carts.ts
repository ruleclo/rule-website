import { createCartStore } from "./createCartStore";
import { createWishlistStore } from "./createWishlistStore";

export const useOriginalsCart = createCartStore("rule-cart");
export const useOriginalsWishlist = createWishlistStore("rule-wishlist");
