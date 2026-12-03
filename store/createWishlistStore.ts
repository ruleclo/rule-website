import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * The shopper's wishlist, saved in this browser's localStorage (there are no
 * customer accounts). Only product ids are kept; names, prices and photos are
 * read from the live catalogue, so they never go stale and deleted products
 * simply drop out.
 */
export interface WishlistState {
  ids: string[];
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

export function createWishlistStore(storageKey: string) {
  return create<WishlistState>()(
    persist(
      (set) => ({
        ids: [],
        // Newest first.
        toggle: (productId) =>
          set((state) => ({
            ids: state.ids.includes(productId)
              ? state.ids.filter((id) => id !== productId)
              : [productId, ...state.ids],
          })),
        remove: (productId) => set((state) => ({ ids: state.ids.filter((id) => id !== productId) })),
        clear: () => set({ ids: [] }),
      }),
      { name: storageKey }
    )
  );
}
