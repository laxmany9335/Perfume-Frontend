import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Leaf,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatPrice,
  journalPostsQueryOptions,
  territoriesQueryOptions,
  wornQuotesQueryOptions,
  type TerrainType,
} from "@/lib/catalog";
import { siteRoute, useSiteContent } from "@/lib/content";
import { getProductAsset } from "@/lib/media";
import {
  EDITORIAL_VIEWPORT,
  cardRevealVariants,
  cardStaggerVariants,
  heroCopyVariants,
  heroItemVariants,
  pageTransitionVariants,
  revealVariants,
  staggerContainerVariants,
} from "@/lib/motion";
import { EditorialImage } from "@/components/EditorialPrimitives";
import { HeroTopoField } from "@/components/TopoMap";
import { TerritoryCard } from "@/components/TerritoryCard";
import { useCartStore } from "@/store/cart";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(territoriesQueryOptions()),
      context.queryClient.ensureQueryData(journalPostsQueryOptions()),
      context.queryClient.ensureQueryData(wornQuotesQueryOptions()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "OGOFF Fragrance — Scent is a Place You Carry" },
      {
        name: "description",
        content:
          "Hand-blended extrait de parfum from Pune, India. Five small-batch fragrances at 28–35% concentration with free shipping over ₹180.",
      },
      { property: "og:title", content: "OGOFF Fragrance — Scent is a Place You Carry" },
      {
        property: "og:description",
        content:
          "Hand-blended extrait de parfum from Pune, India. Five small-batch fragrances at 28–35% concentration with free shipping over ₹180.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const CRAFT_STEPS = [
  {
    step: "01",
    title: "Hand-blended extrait",
    body: "Blended by hand in our Pune studio at 28–35% concentration, in small batches.",
  },
  {
    step: "02",
    title: "Matured for 12–20 weeks",
    body: "Every blend rests for months so the notes settle into one smooth, long-lasting scent.",
  },
  {
    step: "03",
    title: "Numbered small batches",
    body: "Each batch is numbered before bottling, so you always know exactly which batch you have.",
  },
] as const;

const TRUST_ICONS = {
  truck: Truck,
  rotate: RotateCcw,
  leaf: Leaf,
  shield: ShieldCheck,
} as const;

const ORIGINS = [
  "Konkan vetiver",
  "Himalayan cedar",
  "Kannauj mitti",
  "Coorg neroli",
  "Kutch clay",
] as const;

function TerrainCategoryCard({
  terrain,
  label,
  tagline,
  count,
  imageSrc,
  imageAlt,
}: {
  terrain: TerrainType;
  label: string;
  tagline: string;
  count: number;
  imageSrc: string;
  imageAlt: string;
}) {
  return (
    <Link
      to="/atlas"
      search={{ terrain }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-stone/80 bg-canvas transition-all duration-500 hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-canvas-alt">
        <img
          src={imageSrc}
          alt={imageAlt}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <span className="absolute left-4 top-4 rounded-full bg-canvas/90 px-3 py-1 text-[11.5px] font-medium text-ink shadow-soft backdrop-blur">
          {count} {count === 1 ? "fragrance" : "fragrances"}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-[18px] font-medium tracking-[-0.01em] text-ink">
            {label}
          </h3>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-stone text-ink transition-colors duration-300 group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink/65">{tagline}</p>
      </div>
    </Link>
  );
}

function HomePage() {
  const { data: territories } = useSuspenseQuery(territoriesQueryOptions());
  const { data: journalPosts } = useSuspenseQuery(journalPostsQueryOptions());
  const { data: wornQuotes } = useSuspenseQuery(wornQuotesQueryOptions());
  const content = useSiteContent();
  const { hero, categoryRail, wornBy, surveyCta, journal, commerce, trustItems } = content;

  const addItem = useCartStore((s) => s.addItem);
  const [setAdded, setSetAdded] = useState(false);

  const featuredTerrain = territories.find((t) => t.slug === "deccan-cedar") ?? territories[0];

  const terrainCards = useMemo(
    () =>
      content.terrainTypes.map((terrain) => {
        const members = territories.filter((t) => t.terrain_type === terrain);
        const first = members[0];
        const asset = first
          ? getProductAsset({
              imageKey: first.image_key,
              imageUrl: first.image_url,
              alt: `${first.name} bottle`,
              width: 700,
            })
          : null;
        return {
          terrain,
          label: content.terrainMeta[terrain].label,
          tagline: content.terrainMeta[terrain].tagline,
          count: members.length,
          imageSrc: asset?.src ?? "",
          imageAlt: asset?.alt ?? "",
        };
      }),
    [content.terrainMeta, content.terrainTypes, territories],
  );

  if (!featuredTerrain) return null;

  const heroAsset = getProductAsset({
    imageKey: featuredTerrain.image_key,
    imageUrl: featuredTerrain.image_url,
    alt: `${featuredTerrain.name} extrait bottle`,
    width: 1400,
  });

  function addDiscoverySet() {
    addItem({
      slug: commerce.discoverySetSku,
      name: commerce.discoverySetName,
      terrainType: commerce.discoverySetTerrainLabel,
      size: "5x5ml",
      sizeLabel: commerce.discoverySetSizeLabel,
      unitPriceCents: commerce.discoverySetPriceCents,
      imageKey: featuredTerrain?.image_key ?? "deccan-cedar",
      imageUrl: featuredTerrain?.image_url,
    });
    setSetAdded(true);
    toast.success("Discovery Set added to bag", {
      description: commerce.discoverySetSizeLabel,
    });
    window.setTimeout(() => setSetAdded(false), 2000);
  }

  return (
    <motion.div variants={pageTransitionVariants} initial="initial" animate="animate" exit="exit">
      {/* Hero */}
      <section
        aria-labelledby="hero-heading"
        className="relative isolate overflow-hidden border-b border-stone/60 bg-canvas"
      >
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-80">
          <HeroTopoField seed={featuredTerrain.topo_seed} />
        </div>
        <div className="editorial-container grid items-center gap-10 py-12 lg:grid-cols-12 lg:gap-14 lg:py-20">
          <motion.div
            variants={heroCopyVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6"
          >
            <motion.div
              variants={heroItemVariants}
              className="flex items-center gap-3 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-brass"
            >
              <span className="h-px w-8 bg-brass" aria-hidden="true" />
              <span>
                {hero.badgePrefix}
                <span className="mx-2 text-ink/35">·</span>
                {featuredTerrain.batch_number}
              </span>
            </motion.div>

            <motion.h1
              id="hero-heading"
              variants={heroItemVariants}
              className="mt-6 max-w-[13ch] font-display text-[clamp(2.5rem,4.8vw,4.1rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ink"
            >
              {hero.headline}
            </motion.h1>

            <motion.p
              variants={heroItemVariants}
              className="mt-6 max-w-lg text-[16.5px] leading-[1.65] text-ink/65"
            >
              {hero.subhead}
            </motion.p>

            <motion.div
              variants={heroItemVariants}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <Link
                to={siteRoute(hero.primaryCta.to)}
                className="group inline-flex h-12 items-center justify-center gap-3 rounded-full bg-umber px-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-canvas shadow-soft transition-all duration-300 hover:bg-ink hover:shadow-lift"
              >
                {hero.primaryCta.label}
                <ArrowRight
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to={siteRoute(hero.secondaryCta.to)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-ink/25 bg-canvas/40 px-7 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink backdrop-blur-sm transition-all duration-300 hover:border-ink hover:bg-canvas"
              >
                {hero.secondaryCta.label}
              </Link>
            </motion.div>

            <motion.dl
              variants={heroItemVariants}
              className="mt-11 grid max-w-md grid-cols-3 gap-6 border-t border-stone pt-6"
            >
              {hero.stats.map(({ value, label }) => (
                <div key={label}>
                  <dt className="font-display text-[22px] font-semibold leading-none tracking-[-0.02em] text-umber">
                    {value}
                  </dt>
                  <dd className="mt-2 text-[12.5px] font-medium leading-snug text-ink/60">
                    {label}
                  </dd>
                </div>
              ))}
            </motion.dl>
          </motion.div>

          <motion.div
            variants={heroItemVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6"
          >
            <div className="relative mx-auto max-w-[520px] border border-stone/90 bg-canvas/50 p-3 sm:p-4 lg:ml-auto lg:mr-0">
              <div className="overflow-hidden bg-canvas-alt">
                <img
                  src={heroAsset.src}
                  alt={heroAsset.alt}
                  width={heroAsset.width}
                  height={heroAsset.height}
                  fetchPriority="high"
                  className="aspect-[4/5] w-full object-cover"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Trust strip */}
      <section aria-label="Why shop with OGOFF" className="border-y border-stone bg-canvas-alt">
        <div className="editorial-container grid grid-cols-2 gap-x-6 gap-y-6 py-7 lg:grid-cols-4">
          {trustItems.map((item) => {
            const Icon = TRUST_ICONS[item.icon] ?? Truck;
            return (
              <div key={item.title} className="flex items-center gap-3.5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
                  <Icon className="size-[19px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[13.5px] font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-ink/60">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Fragrance families */}
      <section aria-labelledby="terrain-heading" className="bg-canvas">
        <div className="editorial-container editorial-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{categoryRail.eyebrow}</p>
              <h2
                id="terrain-heading"
                className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-ink"
              >
                {categoryRail.heading}
              </h2>
            </div>
            <Link
              to="/atlas"
              className="brass-underline-link inline-flex items-center gap-1 text-[13px] font-medium"
            >
              {categoryRail.allLabel}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={cardStaggerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {terrainCards.map((card) => (
              <motion.div key={card.terrain} variants={cardRevealVariants} className="h-full">
                <TerrainCategoryCard
                  terrain={card.terrain}
                  label={card.label}
                  tagline={card.tagline}
                  count={card.count}
                  imageSrc={card.imageSrc}
                  imageAlt={card.imageAlt}
                />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Fragrances */}
      <section aria-labelledby="bestsellers-heading" className="bg-canvas">
        <div className="editorial-container pb-16 lg:pb-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">
                {hero.collectionEyebrow} · {territories.length} fragrances
              </p>
              <h2
                id="bestsellers-heading"
                className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-ink"
              >
                {hero.collectionHeading}
              </h2>
            </div>
            <Link
              to="/atlas"
              className="brass-underline-link inline-flex items-center gap-1 text-[13px] font-medium"
            >
              {hero.collectionCta}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={cardStaggerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-9 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-5"
          >
            {territories.map((territory) => (
              <motion.div key={territory.id} variants={cardRevealVariants} className="h-full">
                <TerritoryCard territory={territory} aspectClass="aspect-[4/5]" />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Discovery set */}
      <section
        id="discovery"
        aria-labelledby="discovery-heading"
        className="bg-canvas pb-16 lg:pb-24"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 rounded-[32px] bg-ink px-6 py-12 text-canvas sm:px-10 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-14 lg:py-16">
            <div className="lg:col-span-5">
              <p className="eyebrow text-gold">Discovery set</p>
              <h2
                id="discovery-heading"
                className="mt-3 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-canvas"
              >
                {commerce.discoverySetName}
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-[1.75] text-canvas/65">
                {commerce.discoverySetDescription}
              </p>

              <ul className="mt-7 space-y-0 border-t border-canvas/15">
                {territories.map((territory) => (
                  <li
                    key={territory.id}
                    className="flex items-center justify-between gap-4 border-b border-canvas/15 py-3"
                  >
                    <span className="font-display text-[15px] font-medium tracking-[-0.005em] text-canvas">
                      {territory.name}
                    </span>
                    <span className="text-[12px] font-medium text-canvas/55">
                      {territory.batch_number}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
                <div>
                  <p className="text-[12px] font-medium text-canvas/55">
                    {commerce.discoverySetSizeLabel}
                  </p>
                  <p className="mt-1 font-display text-[22px] font-medium leading-none tracking-[-0.015em] text-canvas">
                    {formatPrice(commerce.discoverySetPriceCents)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addDiscoverySet}
                  className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-[13.5px] font-medium transition-colors duration-300 ${
                    setAdded ? "bg-gold text-ink" : "bg-canvas text-ink hover:bg-gold"
                  }`}
                >
                  {setAdded ? (
                    <>
                      <Check className="size-4" aria-hidden="true" /> Added
                    </>
                  ) : (
                    <>
                      Add Discovery Set
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {territories.map((territory, index) => {
                  const asset = getProductAsset({
                    imageKey: territory.image_key,
                    imageUrl: territory.image_url,
                    alt: `${territory.name} 5 ml vial`,
                    width: 500,
                  });
                  return (
                    <div
                      key={territory.id}
                      className={`group relative overflow-hidden rounded-xl bg-umber ${
                        index === 4 ? "col-span-2 sm:col-span-1" : ""
                      }`}
                    >
                      <img
                        src={asset.src}
                        alt={asset.alt}
                        width={asset.width}
                        height={asset.height}
                        loading="lazy"
                        className="aspect-[3/4] w-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.05]"
                      />
                      <span className="absolute bottom-1.5 left-1.5 right-1.5 truncate rounded-full bg-ink/65 px-2.5 py-1 text-center text-[11px] font-medium text-canvas backdrop-blur-sm">
                        {territory.name}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 flex items-center justify-center gap-2 text-[12.5px] font-medium text-canvas/60 sm:justify-start">
                <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
                All five 5 ml vials · printed fragrance guide
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How we make it */}
      <section aria-labelledby="craft-heading" className="border-y border-stone bg-canvas-alt">
        <div className="editorial-container editorial-section">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <p className="eyebrow">How we make it</p>
              <h2
                id="craft-heading"
                className="mt-3 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-ink"
              >
                Handmade in small batches.
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-[1.75] text-ink/65">
                Every OGOFF fragrance is blended by hand in our Pune studio, matured for months and
                numbered by batch — so each bottle is consistent, long-lasting and genuinely
                small-batch.
              </p>
              <div className="mt-8 overflow-hidden rounded-2xl">
                <EditorialImage imageKey="perfumer-craft" aspectClass="aspect-[4/3]" />
              </div>
            </div>

            <div className="lg:col-span-7 lg:pl-6">
              <div className="border-t border-stone">
                {CRAFT_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="grid grid-cols-[auto_1fr] gap-x-5 border-b border-stone py-7 sm:gap-x-8"
                  >
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-canvas text-[12px] font-medium text-brass">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="font-display text-[17px] font-medium leading-snug tracking-[-0.01em] text-ink">
                        {item.title}
                      </h3>
                      <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-ink/65">
                        {item.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-9">
                <p className="text-[12.5px] font-medium text-ink/60">Key ingredients</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {ORIGINS.map((origin) => (
                    <li
                      key={origin}
                      className="rounded-full border border-stone bg-canvas px-4 py-2 text-[12.5px] font-medium text-ink/75"
                    >
                      {origin}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Customer quotes */}
      <section aria-labelledby="quotes-heading" className="bg-canvas">
        <div className="editorial-container editorial-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{wornBy.eyebrow}</p>
              <h2
                id="quotes-heading"
                className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-ink"
              >
                {wornBy.heading}
              </h2>
            </div>
            <p className="text-[13px] font-medium text-ink/55">{wornBy.lovedByLabel}</p>
          </div>

          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            {wornQuotes.slice(0, 3).map((entry) => (
              <motion.figure
                key={entry.id}
                variants={revealVariants}
                className="flex h-full flex-col justify-between rounded-2xl border border-stone/80 bg-canvas-alt/60 p-6"
              >
                <blockquote className="font-display text-[16.5px] font-normal leading-[1.55] text-ink/90">
                  “{entry.quote}”
                </blockquote>
                <figcaption className="mt-7 flex items-center justify-between gap-3 border-t border-stone pt-4">
                  <div>
                    <p className="text-[13.5px] font-medium text-ink">{entry.wearer_name}</p>
                    <p className="mt-0.5 text-[12px] text-ink/55">{entry.wearer_role}</p>
                  </div>
                  <p className="rounded-full border border-stone bg-canvas px-3 py-1 text-[11.5px] font-medium text-ink/70">
                    {entry.territory_name}
                  </p>
                </figcaption>
              </motion.figure>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Journal */}
      <section aria-labelledby="journal-heading" className="bg-canvas">
        <div className="editorial-container pb-16 lg:pb-24">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">{journal.eyebrow}</p>
              <h2
                id="journal-heading"
                className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium leading-[1.15] tracking-[-0.02em] text-ink"
              >
                {journal.heading}
              </h2>
            </div>
            <Link
              to="/journal"
              className="brass-underline-link inline-flex items-center gap-1 self-start text-[13px] font-medium md:self-end"
            >
              {journal.cta}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-9 grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {journalPosts.slice(0, 3).map((post) => (
              <motion.article key={post.id} variants={revealVariants} className="group">
                <Link to="/journal/$slug" params={{ slug: post.slug }} className="block">
                  <div className="overflow-hidden rounded-2xl bg-canvas-alt">
                    <EditorialImage imageKey={post.image_key} aspectClass="aspect-[3/2]" />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-brass">{post.category}</span>
                    <span className="text-[12px] font-medium text-ink/55">
                      {post.reading_time_minutes} min read
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-[16.5px] font-medium leading-snug tracking-[-0.01em] text-ink transition-colors group-hover:text-brass">
                    {post.title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink/65">{post.excerpt}</p>
                </Link>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Survey CTA */}
      <section aria-labelledby="survey-cta-heading" className="bg-canvas pb-16 lg:pb-24">
        <div className="editorial-container">
          <motion.div
            variants={revealVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="rounded-[32px] bg-umber px-6 py-14 text-center text-canvas sm:px-10 lg:py-20"
          >
            <p className="eyebrow text-gold">{surveyCta.eyebrow}</p>
            <h2
              id="survey-cta-heading"
              className="mx-auto mt-3 max-w-2xl font-display text-[clamp(1.6rem,2.8vw,2.1rem)] font-medium leading-[1.15] tracking-[-0.02em] text-canvas"
            >
              {surveyCta.heading}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[14.5px] leading-[1.7] text-canvas/70">
              {surveyCta.body}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/survey"
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-canvas px-6 text-[14px] font-medium text-ink transition-colors hover:bg-gold"
              >
                {surveyCta.primaryCta}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/atlas"
                className="inline-flex h-11 items-center justify-center rounded-full border border-canvas/30 px-5 text-[14px] font-medium text-canvas transition-colors hover:border-canvas hover:bg-canvas/10"
              >
                {surveyCta.secondaryCta}
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </motion.div>
  );
}
