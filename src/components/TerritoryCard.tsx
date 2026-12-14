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
  rank,
}: {
  territory: Territory;
  aspectClass?: "aspect-[4/5]" | "aspect-[5/4]";
  className?: string;
  rank?: number;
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
    alt: `${territory.name} extrait flacon`,
    width: 700,
  });
  const bestSeller = (rank ?? territory.sort_order) <= 2;

  function quickAdd() {
    addItem(
      {
        slug: territory.slug,
        name: territory.name,
        terrainType: territory.terrain_type,
        size: "50ml",
        sizeLabel: "50ml Extrait",
        unitPriceCents: territory.price_50ml_cents,
        imageKey: territory.image_key,
        imageUrl: territory.image_url,
      },
      1,
      { openCart: false },
    );
    setAdded(true);
    toast.success(`${territory.name} added to bag`, {
      description: "50ml extrait · free dispatch over ₹180",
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
        "group relative flex h-full flex-col overflow-hidden rounded-sm border border-stone bg-canvas transition-all duration-500 hover:-translate-y-1 hover:border-brass/50 hover:shadow-lift",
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
          <div className={cn("relative overflow-hidden bg-stone/40", aspectClass)}>
            <img
              src={asset.src}
              alt={asset.alt}
              width={asset.width}
              height={asset.height}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.06]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/30 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          </div>
        </Link>

        <div className="pointer-events-none absolute left-0 top-0 flex flex-col items-start gap-1 p-3">
          <span className="bg-canvas/90 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.2em] text-brass backdrop-blur">
            {territory.terrain_type}
          </span>
          {bestSeller && (
            <span className="bg-ink/90 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.2em] text-canvas backdrop-blur">
              Bestseller
            </span>
          )}
        </div>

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
          className="absolute right-2.5 top-2.5 inline-flex size-9 items-center justify-center rounded-full border border-stone/70 bg-canvas/90 text-ink/70 shadow-soft backdrop-blur transition-colors hover:text-sale"
        >
          <Heart
            className={cn("size-4 transition-all", wishlisted && "scale-110 fill-sale text-sale")}
            aria-hidden="true"
          />
        </motion.button>

        <span className="pointer-events-none absolute bottom-2.5 left-3 text-[9px] uppercase tracking-[0.18em] text-canvas/85 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
          {territory.coordinates}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="mono-label text-[10px] text-ink/45">{territory.concentration}</span>
          <span className="inline-flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-success">
            <span className="size-1 rounded-full bg-success" aria-hidden="true" />
            In batch
          </span>
        </div>

        <h3 className="mt-2.5 font-display text-[25px] leading-[1.04] text-ink">
          <Link
            to="/atlas/$slug"
            params={{ slug: territory.slug }}
            className="transition-colors hover:text-brass"
          >
            {territory.name}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink/55">
          {territory.one_liner}
        </p>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-stone pt-4">
            <div>
              <p className="font-display text-[23px] leading-none text-ink">
                {formatPrice(territory.price_50ml_cents)}
                <span className="ml-1 font-sans text-[11px] tracking-[0.04em] text-ink/45">
                  / 50ml
                </span>
              </p>
              <p className="mt-1 text-[11px] text-ink/45">
                100ml · {formatPrice(territory.price_100ml_cents)}
              </p>
            </div>
            {savings > 0 && (
              <span className="text-right text-[10px] font-medium uppercase leading-tight tracking-[0.1em] text-sale">
                Save {formatPrice(savings)}
                <span className="mt-0.5 block text-[10px] font-normal normal-case tracking-normal text-ink/40">
                  on 100ml
                </span>
              </span>
            )}
          </div>

          <div className="mt-4 flex items-stretch gap-2">
            <button
              type="button"
              onClick={quickAdd}
              className={cn(
                "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-sm border text-[10px] font-medium uppercase tracking-[0.16em] transition-colors duration-300",
                added
                  ? "border-success bg-success text-success-foreground"
                  : "border-ink/20 text-ink hover:border-ink hover:bg-ink hover:text-canvas",
              )}
            >
              {added ? (
                <>
                  <Check className="size-3.5" aria-hidden="true" /> Added
                </>
              ) : (
                <>
                  <ShoppingBag className="size-3.5" aria-hidden="true" /> Add to bag
                </>
              )}
            </button>
            <Link
              to="/atlas/$slug"
              params={{ slug: territory.slug }}
              aria-label={`View ${territory.name} details`}
              className="inline-flex size-11 items-center justify-center rounded-sm border border-stone text-ink/70 transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
            >
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
