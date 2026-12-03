import { createCartStore } from "./createCartStore";
import { createWishlistStore } from "./createWishlistStore";

export const useDecorCart = createCartStore("karmalu-decor-cart");
export const useOriginalsCart = createCartStore("karmalu-originals-cart");

export const useDecorWishlist = createWishlistStore("karmalu-decor-wishlist");
export const useOriginalsWishlist = createWishlistStore("karmalu-originals-wishlist");
