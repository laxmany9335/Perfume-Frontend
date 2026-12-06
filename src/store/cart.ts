import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { trackAddToCart } from "@/lib/analytics";

export type BottleSize = "50ml" | "100ml" | "5ml" | "5x5ml";

export interface CartItem {
  key: string;
  slug: string;
  name: string;
  terrainType: string;
  size: BottleSize;
  sizeLabel: string;
  unitPriceCents: number;
  imageKey: string;
  imageUrl?: string | undefined;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (
    item: Omit<CartItem, "key" | "quantity">,
    quantity?: number,
    options?: { openCart?: boolean },
  ) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      addItem: (incoming, qty = 1, options = {}) => {
        trackAddToCart(incoming.slug, {
          size: incoming.size,
          quantity: qty,
          unitPriceCents: incoming.unitPriceCents,
        });
        set((state) => {
          const key = `${incoming.slug}::${incoming.size}`;
          const existing = state.items.find((i) => i.key === key);
          const nextItems = existing
            ? state.items.map((i) =>
                i.key === key ? { ...i, quantity: Math.min(20, i.quantity + qty) } : i,
              )
            : [...state.items, { ...incoming, key, quantity: Math.min(20, qty) }];
          return { items: nextItems, isOpen: options.openCart === false ? state.isOpen : true };
        });
      },
      updateQuantity: (key, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.key !== key)
              : state.items.map((i) =>
                  i.key === key ? { ...i, quantity: Math.min(20, quantity) } : i,
                ),
        })),
      removeItem: (key) =>
        set((state) => ({
          items: state.items.filter((i) => i.key !== key),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "gameofperfumes-bag-v1",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function computeSubtotalCents(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function computeTotalCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
