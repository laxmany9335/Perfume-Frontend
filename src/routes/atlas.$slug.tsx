import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Gift,
  Heart,
  Map,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import { trackProductView } from "@/lib/analytics";
import {
  bundleSavingsCents,
  formatPrice,
  isPublishedTerritory,
  territoriesQueryOptions,
  territoryBySlugQueryOptions,
} from "@/lib/catalog";
import { fetchProductReviews } from "@/lib/commerce";
import { useSiteContent } from "@/lib/content";
import { getProductAsset } from "@/lib/media";
import { pageTransitionVariants } from "@/lib/motion";
import { useAuth } from "@/hooks/useAuth";
import { useCartStore } from "@/store/cart";
import { useWishlistStore } from "@/store/wishlist";
import { EditorialTag } from "@/components/EditorialPrimitives";
import { ContourDivider, HeroTopoField, TopoMiniMap } from "@/components/TopoMap";
import { TerritoryStrataReveal } from "@/components/NoteTerrainSection";
import { ProductReviews } from "@/components/ProductReviews";
import { TerritoryCard } from "@/components/TerritoryCard";

export const Route = createFileRoute("/atlas/$slug")({
  loader: async ({ context, params }) => {
    const [territory] = await Promise.all([
      context.queryClient.ensureQueryData(territoryBySlugQueryOptions(params.slug)),
      context.queryClient.ensureQueryData(territoriesQueryOptions()),
    ]);
    if (!territory || !isPublishedTerritory(territory)) throw notFound();
    return territory;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Territory Unavailable — gameofperfumes" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    return {
      meta: [
        { title: `${loaderData.name} — gameofperfumes` },
        { name: "description", content: loaderData.one_liner },
        { property: "og:title", content: `${loaderData.name} — gameofperfumes` },
        { property: "og:description", content: loaderData.one_liner },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: TerritoryDetailPage,
});

function Stars({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`size-3.5 ${
            star <= Math.round(value) ? "fill-brass text-brass" : "fill-stone/40 text-stone"
          }`}
        />
      ))}
    </span>
  );
}

function TerritoryDetailPage() {
  const { slug } = Route.useParams();
  const territory = useSuspenseQuery(territoryBySlugQueryOptions(slug)).data!;
  const { data: territories } = useSuspenseQuery(territoriesQueryOptions());
  const [selectedSize, setSelectedSize] = useState<"50ml" | "100ml">("50ml");
  const [quantity, setQuantity] = useState(1);
  const [view, setView] = useState<"flacon" | "map">("flacon");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [delivery, setDelivery] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const wishlisted = useWishlistStore((s) => s.items.some((entry) => entry.slug === slug));
  const { isAuthenticated } = useAuth();
  const content = useSiteContent();
  const navigate = useNavigate();

  const { data: reviewData } = useQuery({
    queryKey: ["reviews", slug],
    queryFn: () => fetchProductReviews(slug),
  });

  useEffect(() => {
    if (territory) trackProductView(territory.slug, territory.name);
  }, [territory]);

  const activePriceCents =
    selectedSize === "100ml" ? territory.price_100ml_cents : territory.price_50ml_cents;
  const savings = bundleSavingsCents(territory);
  const asset = getProductAsset({
    imageKey: territory.image_key,
    imageUrl: territory.image_url,
    alt: `${territory.name} extrait flacon`,
    width: 1100,
  });
  const related = territories.filter((item) => item.slug !== territory.slug).slice(0, 4);

  const avgRating = reviewData?.summary.averageRating ?? 0;
  const totalReviews = reviewData?.summary.totalReviews ?? 0;

  function buildItem() {
    return {
      slug: territory.slug,
      name: territory.name,
      terrainType: territory.terrain_type,
      size: selectedSize,
      sizeLabel: `${selectedSize} Extrait`,
      unitPriceCents: activePriceCents,
      imageKey: territory.image_key,
      imageUrl: territory.image_url,
    } as const;
  }

  function handleAddBottle() {
    addItem(buildItem(), quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  function handleBuyNow() {
    addItem(buildItem(), quantity, { openCart: false });
    if (!isAuthenticated) {
      toast.message("Sign in to complete checkout");
      void navigate({ to: "/login", search: { redirect: "/checkout" } });
      return;
    }
    void navigate({ to: "/checkout" });
  }

  function handleAddSample() {
    addItem({
      slug: territory.slug,
      name: `${territory.name} - Survey Vial`,
      terrainType: territory.terrain_type,
      size: "5ml",
      sizeLabel: "5ml Survey Sample",
      unitPriceCents: territory.price_sample_cents,
      imageKey: territory.image_key,
      imageUrl: territory.image_url,
    });
  }

  function handleWishlist() {
    const saved = toggleWishlist({
      slug: territory.slug,
      name: territory.name,
      terrainType: territory.terrain_type,
      imageKey: territory.image_key,
      imageUrl: territory.image_url,
      priceCents: territory.price_50ml_cents,
    });
    toast[saved ? "success" : "message"](saved ? "Saved to wishlist" : "Removed from wishlist", {
      description: territory.name,
    });
  }

  function checkPin(event: FormEvent) {
    event.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin.trim())) {
      setPinError("Enter a valid 6-digit PIN code.");
      setDelivery(null);
      return;
    }
    setPinError("");
    const date = new Date();
    let addedDays = 0;
    while (addedDays < 4) {
      date.setDate(date.getDate() + 1);
      if (date.getDay() !== 0) addedDays += 1;
    }
    setDelivery(
      date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
    );
  }

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="bg-canvas pb-28 lg:pb-0"
    >
      <div className="border-b border-stone bg-canvas-alt">
        <div className="editorial-container flex items-center gap-1.5 py-3 mono-label text-ink/45">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5">
            <Link to="/" className="transition-colors hover:text-olive">
              Home
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <Link to="/atlas" className="transition-colors hover:text-olive">
              Atlas
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <Link
              to="/atlas"
              search={{ terrain: territory.terrain_type }}
              className="transition-colors hover:text-olive"
            >
              {territory.terrain_type}
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
          </nav>
          <span className="truncate text-ink/75">{territory.name}</span>
        </div>
      </div>

      {/* Main product block */}
      <section className="relative overflow-hidden border-b border-stone bg-canvas py-8 lg:py-14">
        <HeroTopoField seed={territory.topo_seed} />

        <div className="editorial-container relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Gallery */}
          <div className="lg:col-span-6">
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <div className="flex gap-2 sm:flex-col">
                <button
                  type="button"
                  onClick={() => setView("flacon")}
                  aria-label="View flacon photo"
                  aria-pressed={view === "flacon"}
                  className={`overflow-hidden rounded-lg border-2 transition-colors ${
                    view === "flacon" ? "border-olive" : "border-stone hover:border-ink/40"
                  }`}
                >
                  <img
                    src={asset.src}
                    alt=""
                    width={64}
                    height={80}
                    className="h-16 w-14 object-cover sm:h-20 sm:w-16"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setView("map")}
                  aria-label="View terrain map"
                  aria-pressed={view === "map"}
                  className={`flex h-16 w-14 flex-col items-center justify-center gap-1 rounded-lg border-2 transition-colors sm:h-20 sm:w-16 ${
                    view === "map"
                      ? "border-olive bg-canvas"
                      : "border-stone bg-canvas-alt hover:border-ink/40"
                  }`}
                >
                  <Map className="size-4 text-brass" aria-hidden="true" />
                  <span className="font-mono text-[8px] uppercase tracking-wider text-ink/50">
                    Map
                  </span>
                </button>
              </div>

              <div className="relative flex-1 overflow-hidden rounded-xl border border-stone bg-stone/30 shadow-soft">
                <AnimatePresence mode="wait">
                  {view === "flacon" ? (
                    <motion.div
                      key="flacon"
                      initial={{ opacity: 0, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35 }}
                      className="editorial-grain"
                    >
                      <img
                        src={asset.src}
                        alt={asset.alt}
                        width={asset.width}
                        height={asset.height}
                        fetchPriority="high"
                        className="aspect-[4/5] w-full object-cover"
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="map"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35 }}
                      className="aspect-[4/5] w-full"
                    >
                      <TopoMiniMap
                        topoSeed={territory.topo_seed}
                        coordinates={territory.coordinates}
                        isHovered
                        className="h-full w-full border-0"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
                  <EditorialTag className="bg-canvas/90 backdrop-blur">
                    {territory.terrain_type}
                  </EditorialTag>
                  {savings > 0 && (
                    <span className="inline-flex items-center rounded-full bg-sale px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-sale-foreground">
                      Save {formatPrice(savings)}
                    </span>
                  )}
                </div>
                <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-canvas/90 px-2.5 py-1 font-mono text-[9px] tracking-[0.08em] text-ink/60 backdrop-blur">
                  <BadgeCheck className="size-3 text-olive" aria-hidden="true" />
                  Batch {territory.batch_number}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-stone bg-canvas-alt px-4 py-3">
              <span className="flex items-center gap-1.5 text-[12px] text-ink/65">
                <ShieldCheck className="size-4 text-olive" aria-hidden="true" />
                Hand-compounded
              </span>
              <span className="flex items-center gap-1.5 text-[12px] text-ink/65">
                <Truck className="size-4 text-olive" aria-hidden="true" />
                Free dispatch over ₹180
              </span>
              <span className="flex items-center gap-1.5 text-[12px] text-ink/65">
                <RotateCcw className="size-4 text-olive" aria-hidden="true" />
                30-day returns
              </span>
            </div>
          </div>

          {/* Buy box */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <EditorialTag>{territory.terrain_type}</EditorialTag>
              <span className="mono-label text-ink/55">{territory.concentration}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[10px] font-semibold text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" /> In batch
              </span>
            </div>

            <h1 className="mt-4 font-display text-[40px] leading-[1.02] text-ink lg:text-[58px]">
              {territory.name}
            </h1>

            <button
              type="button"
              onClick={() =>
                document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" })
              }
              className="mt-3 inline-flex items-center gap-2 text-left"
            >
              <span className="inline-flex items-center gap-1 rounded-md bg-success px-2 py-1 text-[11px] font-semibold text-success-foreground">
                {totalReviews > 0 ? avgRating.toFixed(1) : "New"}
                {totalReviews > 0 && <Star className="size-3 fill-current" aria-hidden="true" />}
              </span>
              <Stars value={avgRating} />
              <span className="text-[12px] text-ink/55">
                {totalReviews > 0
                  ? `${totalReviews} wearer report${totalReviews === 1 ? "" : "s"}`
                  : "Be the first to review"}
              </span>
            </button>

            <p className="mt-4 text-[16px] leading-[1.65] text-ink/75">{territory.one_liner}</p>

            <div className="mt-6 border-t border-stone pt-5">
              <div className="flex flex-wrap items-end gap-3">
                <span className="font-display text-[36px] leading-none text-ink">
                  {formatPrice(activePriceCents)}
                </span>
                <span className="mono-label pb-1 text-ink/50">
                  {selectedSize} · inclusive of taxes
                </span>
              </div>
              {savings > 0 && (
                <p className="mt-1 text-[13px] text-sale">
                  {selectedSize === "100ml"
                    ? `You save ${formatPrice(savings)} vs two 50ml flacons.`
                    : `Buy 100ml and save ${formatPrice(savings)}.`}
                </p>
              )}
            </div>

            {/* Offers */}
            <div className="mt-5 rounded-xl border border-stone bg-canvas-alt p-4">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-brass">
                <Sparkles className="size-3.5" aria-hidden="true" /> Offers for you
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  { icon: Gift, text: "Free 5ml survey vial on orders over ₹250" },
                  { icon: CreditCard, text: "UPI, cards, netbanking & cash on delivery" },
                  { icon: Truck, text: "Complimentary courier dispatch over ₹180" },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2 text-[13px] text-ink/70">
                    <Icon className="mt-0.5 size-4 shrink-0 text-olive" aria-hidden="true" />
                    {text}
                  </li>
                ))}
              </ul>
            </div>

            {/* Size */}
            <div className="mt-6">
              <p className="mono-label text-ink/60">Select volume</p>
              <div className="mt-2.5 grid grid-cols-2 gap-3 sm:max-w-md">
                {(["50ml", "100ml"] as const).map((size) => {
                  const cents =
                    size === "100ml" ? territory.price_100ml_cents : territory.price_50ml_cents;
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={active}
                      className={`relative flex items-center justify-between rounded-lg border px-4 py-3 transition-colors ${
                        active
                          ? "border-olive bg-canvas-alt shadow-[inset_0_0_0_1px_var(--olive)]"
                          : "border-stone bg-canvas text-ink/70 hover:border-ink"
                      }`}
                    >
                      <span className="text-left">
                        <span className="block font-mono text-[12px] uppercase tracking-[0.06em] text-ink">
                          {size}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-ink/50">Extrait</span>
                      </span>
                      <span className="font-display text-[17px] text-ink">
                        {formatPrice(cents)}
                      </span>
                      {size === "100ml" && savings > 0 && (
                        <span className="absolute -top-2 right-2 rounded-full bg-sale px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-sale-foreground">
                          Save
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + wishlist */}
            <div className="mt-5 flex items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-stone bg-canvas">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  aria-label="Decrease quantity"
                  className="inline-flex size-10 items-center justify-center rounded-l-lg text-ink transition-colors hover:bg-canvas-alt disabled:opacity-40"
                  disabled={quantity <= 1}
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-9 text-center font-mono text-[13px] text-ink">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(10, value + 1))}
                  aria-label="Increase quantity"
                  className="inline-flex size-10 items-center justify-center rounded-r-lg text-ink transition-colors hover:bg-canvas-alt disabled:opacity-40"
                  disabled={quantity >= 10}
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleWishlist}
                aria-pressed={wishlisted}
                className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors ${
                  wishlisted
                    ? "border-sale/40 bg-sale/10 text-sale"
                    : "border-stone text-ink/70 hover:border-ink hover:text-ink"
                }`}
              >
                <Heart className={`size-4 ${wishlisted ? "fill-sale" : ""}`} aria-hidden="true" />
                {wishlisted ? "Saved" : "Save"}
              </button>
            </div>

            {/* CTAs */}
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:max-w-md">
              <button
                type="button"
                onClick={handleAddBottle}
                className={`inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                  added ? "bg-success text-success-foreground" : "bg-olive text-canvas hover:bg-ink"
                }`}
              >
                {added ? (
                  <>
                    <Check className="size-4" aria-hidden="true" /> Added to bag
                  </>
                ) : (
                  <>
                    <ShoppingBag className="size-4" aria-hidden="true" /> Add to bag
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-ink bg-ink px-6 font-mono text-[11px] uppercase tracking-[0.1em] text-canvas transition-colors hover:bg-brass hover:text-ink"
              >
                Buy now
              </button>
            </div>

            {/* PIN check */}
            <form onSubmit={checkPin} className="mt-5 max-w-md">
              <label
                htmlFor="pin-code"
                className="mono-label flex items-center gap-1.5 text-ink/60"
              >
                <MapPin className="size-3.5 text-brass" aria-hidden="true" /> Check delivery
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="pin-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(event) => {
                    setPin(event.target.value.replace(/\D/g, ""));
                    setPinError("");
                  }}
                  placeholder="Enter 6-digit PIN code"
                  className="h-10 flex-1 rounded-lg border border-stone bg-canvas px-3 text-[13px] text-ink placeholder:text-ink/45 focus:border-olive focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-lg border border-stone px-4 font-mono text-[10px] uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink hover:bg-canvas-alt"
                >
                  Check
                </button>
              </div>
              <AnimatePresence>
                {pinError && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="mt-2 text-[12px] text-sale"
                  >
                    {pinError}
                  </motion.p>
                )}
                {delivery && !pinError && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 rounded-lg bg-success/10 px-3 py-2 text-[12px] text-success"
                    role="status"
                  >
                    Delivering to <strong>{pin}</strong> by <strong>{delivery}</strong> · Cash on
                    delivery available
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            {/* Sample upsell */}
            <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-brass/30 bg-canvas-alt p-4 sm:max-w-md">
              <div>
                <p className="mono-label text-brass">{content.product.sampleEyebrow}</p>
                <p className="mt-1 text-[14px] text-ink">
                  {content.product.sampleLabel} · {formatPrice(territory.price_sample_cents)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSample}
                className="inline-flex h-9 shrink-0 items-center rounded-lg border border-ink px-4 font-mono text-[10px] uppercase tracking-[0.08em] text-ink transition-colors hover:bg-ink hover:text-canvas"
              >
                {content.product.sampleCta}
              </button>
            </div>

            {/* Accordions */}
            <div className="mt-6 divide-y divide-stone border-y border-stone sm:max-w-md">
              {[
                {
                  title: content.product.storyTitle,
                  body: territory.story,
                },
                {
                  title: content.product.shippingTitle,
                  body: content.product.shippingBody,
                },
                {
                  title: content.product.compositionTitle,
                  body: `${territory.concentration} extrait compounded with ${territory.maceration_weeks} weeks of maceration. Store away from direct sunlight. Harvest lot: ${territory.harvest_season}.`,
                },
              ].map((section, index) => (
                <details key={section.title} className="group py-3" open={index === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-ink">
                    {section.title}
                    <ChevronDown
                      className="size-4 text-ink/40 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink/65">{section.body}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Note strata */}
      <section className="editorial-section bg-canvas-alt">
        <div className="editorial-container">
          <p className="mono-label text-brass">Olfactory elevation</p>
          <h2 className="mt-2 font-display text-[32px] leading-tight text-ink lg:text-[44px]">
            Note strata
          </h2>
          <div className="mt-8">
            <TerritoryStrataReveal territory={territory} />
          </div>
        </div>
      </section>

      <ContourDivider seed={territory.topo_seed + 19} />

      {/* Perfumer + batch */}
      <section className="editorial-section bg-canvas">
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="mono-label text-brass">Perfumer&apos;s field note</p>
              <blockquote className="mt-4 font-display text-[26px] font-light leading-[1.3] text-ink lg:text-[32px]">
                “{territory.perfumer_note}”
              </blockquote>
            </div>

            <div className="rounded-xl border border-stone bg-canvas-alt p-6 lg:col-span-6">
              <p className="mono-label text-brass">Batch certificate</p>
              <dl className="mt-5 divide-y divide-stone">
                {[
                  ["Batch reference", territory.batch_number],
                  ["Concentration", territory.concentration],
                  ["Coordinates", territory.coordinates],
                  ["Elevation band", territory.elevation_range],
                  ["Maceration", `${territory.maceration_weeks} weeks in stoneware`],
                  ["Harvest lot", territory.harvest_season],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 py-3">
                    <dt className="mono-label text-ink/55">{label}</dt>
                    <dd className="mono-label text-right text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="border-t border-stone bg-canvas pt-12 lg:pt-16">
          <div className="editorial-container">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mono-label text-brass">You may also like</p>
                <h2 className="mt-2 font-display text-[30px] leading-tight text-ink lg:text-[40px]">
                  Neighbouring territories
                </h2>
              </div>
              <Link to="/atlas" className="brass-underline-link mono-label">
                View all <ChevronRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {related.map((item, index) => (
                <TerritoryCard
                  key={item.id}
                  territory={item}
                  aspectClass="aspect-[4/5]"
                  rank={index + 1}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <div id="reviews">
        <ProductReviews slug={territory.slug} productName={territory.name} />
      </div>

      {/* Mobile sticky buy bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone bg-canvas/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-stone">
            {(["50ml", "100ml"] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                className={`px-2.5 py-2.5 font-mono text-[10px] uppercase tracking-[0.04em] ${
                  selectedSize === size ? "bg-olive text-canvas" : "bg-canvas text-ink/60"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddBottle}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-ink bg-canvas font-mono text-[10px] uppercase tracking-[0.06em] text-ink"
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" /> Add
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-olive font-mono text-[10px] uppercase tracking-[0.06em] text-canvas"
          >
            Buy {formatPrice(activePriceCents)}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
