import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { getProductAsset } from "@/lib/media";
import { useCartStore } from "@/store/cart";
import { useWishlistStore } from "@/store/wishlist";
import {
  drawerVariants,
  EASE_EDITORIAL,
  cardStaggerVariants,
  cardRevealVariants,
} from "@/lib/motion";

export function WishlistDrawer() {
  const isOpen = useWishlistStore((s) => s.isOpen);
  const items = useWishlistStore((s) => s.items);
  const closeWishlist = useWishlistStore((s) => s.closeWishlist);
  const remove = useWishlistStore((s) => s.remove);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeWishlist();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeWishlist]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  function moveToBag(item: (typeof items)[number]) {
    addItem({
      slug: item.slug,
      name: item.name,
      terrainType: item.terrainType,
      size: "50ml",
      sizeLabel: "50 ml extrait",
      unitPriceCents: item.priceCents,
      imageKey: item.imageKey,
      imageUrl: item.imageUrl,
    });
    remove(item.slug);
    toast.success(`${item.name} moved to your bag`);
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="wishlist-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
            onClick={closeWishlist}
            className="fixed inset-0 z-50 bg-ink/40"
            aria-hidden="true"
          />
          <motion.aside
            key="wishlist-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Saved fragrances"
            variants={drawerVariants}
            initial="closed"
            animate="open"
            exit="closed"
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[min(28rem,100vw)] flex-col border-l border-stone bg-canvas sm:max-w-md"
          >
            <div className="flex items-center justify-between border-b border-stone px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <p className="mono-label text-brass">Saved Items</p>
                <h2 className="font-display text-[24px] text-ink">
                  Wishlist{" "}
                  {items.length > 0 && <span className="text-ink/40">({items.length})</span>}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeWishlist}
                aria-label="Close wishlist"
                className="inline-flex min-h-11 min-w-11 items-center justify-center text-ink transition-colors hover:text-olive"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-start justify-center gap-4">
                  <span className="inline-flex size-14 items-center justify-center rounded-full bg-canvas-alt text-brass">
                    <Heart className="size-6" />
                  </span>
                  <p className="font-display text-[24px] text-ink">No fragrances saved yet.</p>
                  <p className="text-[15px] text-ink/65">
                    Tap the heart on any fragrance to keep it close for later.
                  </p>
                  <Link
                    to="/atlas"
                    onClick={closeWishlist}
                    className="brass-underline-link mono-label mt-2"
                  >
                    Shop all fragrances →
                  </Link>
                </div>
              ) : (
                <motion.ul
                  variants={cardStaggerVariants}
                  initial="hidden"
                  animate="visible"
                  className="divide-y divide-stone"
                >
                  {items.map((item) => {
                    const asset = getProductAsset({
                      imageUrl: item.imageUrl,
                      imageKey: item.imageKey,
                      alt: `${item.name} bottle`,
                    });
                    return (
                      <motion.li
                        key={item.slug}
                        variants={cardRevealVariants}
                        className="flex gap-4 py-5 first:pt-0"
                      >
                        <Link
                          to="/atlas/$slug"
                          params={{ slug: item.slug }}
                          onClick={closeWishlist}
                          className="editorial-grain h-20 w-16 shrink-0 overflow-hidden rounded-md bg-stone/50 sm:h-24 sm:w-20"
                        >
                          <img
                            src={asset.src}
                            alt={asset.alt}
                            width={80}
                            height={96}
                            className="size-full object-cover"
                          />
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <Link
                              to="/atlas/$slug"
                              params={{ slug: item.slug }}
                              onClick={closeWishlist}
                              className="font-display text-[20px] leading-tight text-ink hover:text-olive"
                            >
                              {item.name}
                            </Link>
                            <p className="mono-label mt-1 text-ink/60">
                              {item.terrainType} · {formatPrice(item.priceCents)}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => moveToBag(item)}
                              className="inline-flex h-9 items-center gap-2 rounded-md bg-olive px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-ink"
                            >
                              <ShoppingBag className="size-3.5" /> Move to bag
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(item.slug)}
                              aria-label={`Remove ${item.name} from wishlist`}
                              className="inline-flex size-9 items-center justify-center rounded-md text-ink/55 transition-colors hover:bg-canvas-alt hover:text-sale"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                </motion.ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-stone bg-canvas-alt px-5 py-4 sm:px-6">
                <Link
                  to="/atlas"
                  onClick={closeWishlist}
                  className="inline-flex h-11 w-full items-center justify-center rounded-md border border-ink font-mono text-[11px] uppercase tracking-[0.08em] text-ink transition-colors hover:bg-ink hover:text-canvas"
                >
                  Shop all fragrances →
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
