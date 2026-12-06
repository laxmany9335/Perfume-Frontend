import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface WishlistItem {
  slug: string;
  name: string;
  terrainType: string;
  imageKey: string;
  imageUrl?: string | undefined;
  priceCents: number;
}

interface WishlistState {
  items: WishlistItem[];
  isOpen: boolean;
  openWishlist: () => void;
  closeWishlist: () => void;
  toggle: (item: WishlistItem) => boolean;
  remove: (slug: string) => void;
  clear: () => void;
}

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      openWishlist: () => set({ isOpen: true }),
      closeWishlist: () => set({ isOpen: false }),
      toggle: (item) => {
        const exists = get().items.some((entry) => entry.slug === item.slug);
        set((state) =>
          exists
            ? { items: state.items.filter((entry) => entry.slug !== item.slug) }
            : { items: [item, ...state.items] },
        );
        return !exists;
      },
      remove: (slug) =>
        set((state) => ({ items: state.items.filter((entry) => entry.slug !== slug) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "gameofperfumes-wishlist-v1",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function isWishlisted(items: WishlistItem[], slug: string): boolean {
  return items.some((entry) => entry.slug === slug);
}
