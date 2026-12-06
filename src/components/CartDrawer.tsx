import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Minus, Plus, ShieldCheck, Trash2, Truck, X } from "lucide-react";
import { computeSubtotalCents, useCartStore } from "@/store/cart";
import { formatPrice } from "@/lib/catalog";
import { useSiteContent } from "@/lib/content";
import { getProductAsset } from "@/lib/media";
import {
  drawerVariants,
  EASE_EDITORIAL,
  cardStaggerVariants,
  cardRevealVariants,
} from "@/lib/motion";

export function CartDrawer() {
  const isOpen = useCartStore((s) => s.isOpen);
  const items = useCartStore((s) => s.items);
  const closeCart = useCartStore((s) => s.closeCart);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const { commerce } = useSiteContent();
  const freeShippingThresholdCents = commerce.freeShippingThresholdCents;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeCart]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  const subtotalCents = computeSubtotalCents(items);
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= freeShippingThresholdCents
      ? 0
      : commerce.standardShippingCents;
  const remainingForFreeShipping = Math.max(0, freeShippingThresholdCents - subtotalCents);
  const freeShippingUnlocked = subtotalCents >= freeShippingThresholdCents;
  const freeShippingProgress =
    subtotalCents === 0
      ? 0
      : Math.min(100, (subtotalCents / Math.max(1, freeShippingThresholdCents)) * 100);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="cart-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
            onClick={closeCart}
            className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            key="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            variants={drawerVariants}
            initial="closed"
            animate="open"
            exit="closed"
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[min(28rem,100vw)] flex-col border-l border-stone bg-canvas shadow-lift sm:max-w-md"
          >
            <div className="flex items-center justify-between border-b border-stone px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <p className="mono-label text-brass">Field Ledger</p>
                <h2 className="font-display text-[24px] text-ink">
                  Your Bag
                  {itemCount > 0 && <span className="ml-2 text-ink/40">({itemCount})</span>}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Close shopping bag"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-canvas-alt hover:text-olive"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-start justify-center gap-4">
                  <span className="inline-flex size-14 items-center justify-center rounded-full bg-canvas-alt text-brass">
                    <Truck className="size-6" />
                  </span>
                  <p className="font-display text-[24px] text-ink">
                    Your bag holds no territories yet.
                  </p>
                  <p className="text-[15px] leading-relaxed text-ink/65">
                    Explore our small-batch extraits or take the three-question survey to find your
                    terrain.
                  </p>
                  <Link
                    to="/atlas"
                    onClick={closeCart}
                    className="brass-underline-link mono-label mt-2"
                  >
                    Enter the Atlas →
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
                      alt: `${item.name} flacon`,
                    });
                    return (
                      <motion.li
                        key={item.key}
                        variants={cardRevealVariants}
                        className="flex gap-4 py-5 first:pt-0"
                      >
                        <Link
                          to="/atlas/$slug"
                          params={{ slug: item.slug }}
                          onClick={closeCart}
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
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link
                                to="/atlas/$slug"
                                params={{ slug: item.slug }}
                                onClick={closeCart}
                                className="font-display text-[20px] leading-tight text-ink transition-colors hover:text-olive"
                              >
                                {item.name}
                              </Link>
                              <p className="mono-label mt-1 text-ink/60">
                                {item.terrainType} · {item.sizeLabel}
                              </p>
                            </div>
                            <span className="mono-label shrink-0 text-ink">
                              {formatPrice(item.unitPriceCents * item.quantity)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center overflow-hidden rounded-md border border-stone">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity - 1)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                className="inline-flex min-h-9 min-w-9 items-center justify-center text-ink transition-colors hover:bg-canvas-alt"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span className="mono-label min-w-8 text-center text-ink">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity + 1)}
                                aria-label={`Increase quantity of ${item.name}`}
                                className="inline-flex min-h-9 min-w-9 items-center justify-center text-ink transition-colors hover:bg-canvas-alt"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              aria-label={`Remove ${item.name} from bag`}
                              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-ink/55 transition-colors hover:bg-canvas-alt hover:text-sale"
                            >
                              <Trash2 className="size-3.5" />
                              <span className="mono-label">Remove</span>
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
              <div className="border-t border-stone bg-canvas-alt px-5 py-5 sm:px-6 sm:py-6">
                <div className="mb-4">
                  <div className="flex items-center gap-2">
                    {freeShippingUnlocked ? (
                      <Check className="size-3.5 text-success" />
                    ) : (
                      <Truck className="size-3.5 text-brass" />
                    )}
                    <p
                      className={`mono-label ${freeShippingUnlocked ? "text-success" : "text-ink/65"}`}
                    >
                      {freeShippingUnlocked
                        ? "Complimentary courier dispatch unlocked."
                        : `Add ${formatPrice(remainingForFreeShipping)} for complimentary dispatch.`}
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone">
                    <motion.div
                      className={`h-full rounded-full ${freeShippingUnlocked ? "bg-success" : "bg-brass"}`}
                      initial={false}
                      animate={{ width: `${freeShippingProgress}%` }}
                      transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
                    />
                  </div>
                </div>

                <div className="space-y-2 border-b border-stone pb-4">
                  <div className="flex items-center justify-between">
                    <span className="mono-label text-ink/65">Subtotal</span>
                    <span className="mono-label text-ink">{formatPrice(subtotalCents)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="mono-label text-ink/65">Courier Dispatch</span>
                    <span
                      className={`mono-label ${freeShippingUnlocked ? "text-success" : "text-ink"}`}
                    >
                      {shippingCents === 0 ? "Complimentary" : formatPrice(shippingCents)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <span className="mono-label text-ink">Total</span>
                  <span className="font-display text-[24px] leading-none text-ink">
                    {formatPrice(subtotalCents + shippingCents)}
                  </span>
                </div>

                <Link
                  to="/checkout"
                  onClick={closeCart}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-olive px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-canvas shadow-soft transition-colors duration-200 hover:bg-ink"
                >
                  <Lock className="size-3.5" />
                  Proceed to Checkout
                </Link>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-ink/55">
                  <span className="mono-label inline-flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-success" /> Secure payment
                  </span>
                  <button
                    type="button"
                    onClick={closeCart}
                    className="mono-label transition-colors hover:text-ink"
                  >
                    Continue shopping
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
