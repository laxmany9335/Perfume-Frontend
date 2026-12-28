import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, Heart, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Territory } from "@/lib/catalog";
import { bundleSavingsCents, formatPrice } from "@/lib/catalog";
import { useCartStore } from "@/store/cart";
import { useWishlistStore } from "@/store/wishlist";
import { cn } from "@/lib/utils";
import { getProductAsset } from "@/lib/media";

export function TerritoryCard({
  territory,
  aspectClass = "aspect-[4/5]",
  className = "",
}: {
  territory: Territory;
  aspectClass?: "aspect-[4/5]" | "aspect-[5/4]";
  className?: string;
}) {
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const wishlisted = useWishlistStore((s) =>
    s.items.some((entry) => entry.slug === territory.slug),
  );

  const savings = bundleSavingsCents(territory);
  const asset = getProductAsset({
    imageKey: territory.image_key,
    imageUrl: territory.image_url,
    alt: `${territory.name} extrait bottle`,
    width: 700,
  });

  function quickAdd() {
    addItem(
      {
        slug: territory.slug,
        name: territory.name,
        terrainType: territory.terrain_type,
        size: "50ml",
        sizeLabel: "50 ml extrait",
        unitPriceCents: territory.price_50ml_cents,
        imageKey: territory.image_key,
        imageUrl: territory.image_url,
      },
      1,
      { openCart: false },
    );
    setAdded(true);
    toast.success(`${territory.name} added to bag`, {
      description: "50 ml extrait · free shipping over ₹180",
    });
    window.setTimeout(() => setAdded(false), 1800);
  }

  function handleWishlist() {
    const nowSaved = toggleWishlist({
      slug: territory.slug,
      name: territory.name,
      terrainType: territory.terrain_type,
      imageKey: territory.image_key,
      imageUrl: territory.image_url,
      priceCents: territory.price_50ml_cents,
    });
    toast[nowSaved ? "success" : "message"](
      nowSaved ? "Saved to wishlist" : "Removed from wishlist",
      { description: territory.name },
    );
  }

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-stone/80 bg-canvas transition-all duration-500 hover:-translate-y-1 hover:shadow-lift",
        className,
      )}
    >
      <div className="relative">
        <Link
          to="/atlas/$slug"
          params={{ slug: territory.slug }}
          className="block overflow-hidden focus-visible:outline-none"
          aria-label={`View ${territory.name}`}
        >
          <div className={cn("relative overflow-hidden bg-canvas-alt", aspectClass)}>
            <img
              src={asset.src}
              alt={asset.alt}
              width={asset.width}
              height={asset.height}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.06]"
            />
          </div>
        </Link>

        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-canvas/90 px-3 py-1 text-[11.5px] font-medium text-ink shadow-soft backdrop-blur">
          {territory.terrain_type}
        </span>

        <motion.button
          type="button"
          onClick={handleWishlist}
          whileTap={{ scale: 0.82 }}
          aria-label={
            wishlisted
              ? `Remove ${territory.name} from wishlist`
              : `Save ${territory.name} to wishlist`
          }
          aria-pressed={wishlisted}
          className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full bg-canvas/90 text-ink/70 shadow-soft backdrop-blur transition-colors hover:text-sale"
        >
          <Heart
            className={cn("size-4 transition-all", wishlisted && "scale-110 fill-sale text-sale")}
            aria-hidden="true"
          />
        </motion.button>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-ink/60">
          <span>{territory.concentration}</span>
          <span className="inline-flex items-center gap-1.5 text-success">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            In stock
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-[16px] font-medium leading-snug tracking-[-0.01em] text-ink sm:text-[17px]">
          <Link
            to="/atlas/$slug"
            params={{ slug: territory.slug }}
            className="transition-colors hover:text-brass"
          >
            {territory.name}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-ink/65">
          {territory.one_liner}
        </p>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-stone/70 pt-4">
            <div>
              <p className="font-display text-[17px] font-medium leading-none tracking-[-0.01em] text-umber">
                {formatPrice(territory.price_50ml_cents)}
                <span className="ml-1 font-sans text-[12px] font-normal tracking-normal text-ink/55">
                  / 50 ml
                </span>
              </p>
              <p className="mt-1.5 text-[12px] text-ink/55">
                100 ml · {formatPrice(territory.price_100ml_cents)}
              </p>
            </div>
            {savings > 0 && (
              <div className="flex flex-col items-end text-right">
                <span className="whitespace-nowrap rounded-full bg-sale/10 px-2.5 py-0.5 text-[11px] font-medium text-sale">
                  Save {formatPrice(savings)}
                </span>
                <span className="mt-1 text-[11px] text-ink/55">on 100 ml</span>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-stretch gap-2">
            <button
              type="button"
              onClick={quickAdd}
              className={cn(
                "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors duration-300",
                added
                  ? "bg-success text-success-foreground"
                  : "bg-ink text-canvas hover:bg-umber",
              )}
            >
              {added ? (
                <>
                  <Check className="size-4" aria-hidden="true" /> Added
                </>
              ) : (
                <>
                  <ShoppingBag className="size-4" aria-hidden="true" /> Add to bag
                </>
              )}
            </button>
            <Link
              to="/atlas/$slug"
              params={{ slug: territory.slug }}
              aria-label={`View ${territory.name} details`}
              className="inline-flex size-10 items-center justify-center rounded-full border border-stone text-ink/70 transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
            >
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
