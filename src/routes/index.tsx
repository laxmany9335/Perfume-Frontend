import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronRight,
  Flower2,
  Gift,
  Leaf,
  Mountain,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trees,
  Truck,
  Waves,
} from "lucide-react";
import {
  bundleSavingsCents,
  formatPrice,
  journalPostsQueryOptions,
  territoriesQueryOptions,
  wornQuotesQueryOptions,
  type TerrainType,
} from "@/lib/catalog";
import { siteRoute, useSiteContent, type SiteTrustItem } from "@/lib/content";
import { getProductAsset } from "@/lib/media";
import {
  EASE_EDITORIAL,
  EDITORIAL_VIEWPORT,
  cardStaggerVariants,
  cardRevealVariants,
  heroCopyVariants,
  heroItemVariants,
  pageTransitionVariants,
  revealVariants,
  staggerContainerVariants,
} from "@/lib/motion";
import { EditorialImage } from "@/components/EditorialPrimitives";
import { ContourDivider, HeroTopoField, SurveyCompassTopo } from "@/components/TopoMap";
import { TerritoryCard } from "@/components/TerritoryCard";
import { NoteTerrainSection } from "@/components/NoteTerrainSection";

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
          "An atlas of small-batch extraits built from memory, mineral, and monsoon. Explore territories mapped by elevation.",
      },
      { property: "og:title", content: "OGOFF Fragrance — Scent is a Place You Carry" },
      {
        property: "og:description",
        content:
          "An atlas of small-batch extraits built from memory, mineral, and monsoon. Explore territories mapped by elevation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const TERRAIN_ICONS: Record<TerrainType, typeof Waves> = {
  Coastal: Waves,
  Woodland: Trees,
  Mineral: Mountain,
  Floral: Flower2,
};

const TRUST_ICONS: Record<SiteTrustItem["icon"], typeof Truck> = {
  truck: Truck,
  rotate: RotateCcw,
  leaf: Leaf,
  shield: ShieldCheck,
};

function BatchSeal({ className = "" }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none select-none rounded-full bg-canvas/90 shadow-soft backdrop-blur-sm ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 120" className="size-full" fill="none">
        <defs>
          <path
            id="seal-ring"
            d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"
          />
        </defs>
        <circle cx="60" cy="60" r="58" stroke="var(--brass)" strokeWidth="0.9" />
        <circle
          cx="60"
          cy="60"
          r="51"
          stroke="var(--stone)"
          strokeWidth="0.6"
          strokeDasharray="1.5 3"
        />
        <g className="animate-spin-slow" style={{ transformOrigin: "60px 60px" }}>
          <text
            fill="var(--brass)"
            fontSize="8.4"
            fontFamily="Jost, sans-serif"
            letterSpacing="2.4"
          >
            <textPath href="#seal-ring" startOffset="0%">
              SMALL-BATCH EXTRAIT · PUNE ATELIER ·
            </textPath>
          </text>
        </g>
        <text
          x="60"
          y="57"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="15"
          fontFamily="'Cormorant Garamond', serif"
          letterSpacing="0.5"
        >
          EST.
        </text>
        <text
          x="60"
          y="71"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="9"
          fontFamily="Jost, sans-serif"
          letterSpacing="2"
          opacity="0.75"
        >
          2019
        </text>
      </svg>
    </div>
  );
}

function useMidnightCountdown() {
  const [left, setLeft] = useState<{ h: string; m: string; s: string } | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      const total = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      setLeft({
        h: String(Math.floor(total / 3600)).padStart(2, "0"),
        m: String(Math.floor((total % 3600) / 60)).padStart(2, "0"),
        s: String(total % 60).padStart(2, "0"),
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return left;
}

function HomePage() {
  const { data: territories } = useSuspenseQuery(territoriesQueryOptions());
  const { data: journalPosts } = useSuspenseQuery(journalPostsQueryOptions());
  const { data: wornQuotes } = useSuspenseQuery(wornQuotesQueryOptions());
  const content = useSiteContent();
  const { hero, categoryRail, wornBy, fieldNotes, surveyCta, journal } = content;
  const dealCopy = content.deal;
  const countdown = useMidnightCountdown();

  const featuredTerrain = territories.find((t) => t.slug === "deccan-cedar") ?? territories[0];
  const deal = territories.find((t) => t.slug === "kutch-silt") ?? territories[2] ?? territories[0];
  const leadJournal = journalPosts[0];
  const marqueeQuotes = [...wornQuotes, ...wornQuotes];

  if (!featuredTerrain || !deal) return null;

  const heroAsset = getProductAsset({
    imageKey: featuredTerrain.image_key,
    imageUrl: featuredTerrain.image_url,
    width: 1000,
  });
  const dealAsset = getProductAsset({
    imageKey: deal.image_key,
    imageUrl: deal.image_url,
    width: 800,
  });
  const dealSavings = bundleSavingsCents(deal);

  const headlineWords = hero.headline.trim().split(/\s+/);
  const accentCount = headlineWords.length > 3 ? 2 : 0;
  const accentHeadline = headlineWords.slice(headlineWords.length - accentCount).join(" ");
  const leadHeadline =
    accentCount > 0
      ? `${headlineWords.slice(0, headlineWords.length - accentCount).join(" ")} `
      : hero.headline;

  return (
    <motion.div variants={pageTransitionVariants} initial="initial" animate="animate" exit="exit">
      {/* Hero */}
      <section className="gold-sheen relative overflow-hidden bg-canvas">
        <HeroTopoField seed={1852} />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brass/40 to-transparent"
          aria-hidden="true"
        />
        <div className="editorial-container relative z-10 grid grid-cols-1 items-center gap-16 py-16 lg:grid-cols-12 lg:gap-10 lg:py-24 xl:py-28">
          <motion.div
            variants={heroCopyVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6"
          >
            <motion.div variants={heroItemVariants} className="flex flex-wrap items-center gap-3">
              <span className="h-px w-12 bg-brass" aria-hidden="true" />
              <span className="eyebrow">{hero.badgePrefix}</span>
              <span className="mono-label text-ink/40">· {featuredTerrain.batch_number}</span>
            </motion.div>

            <motion.h1
              variants={heroItemVariants}
              className="mt-8 max-w-[15ch] font-display text-[clamp(2.85rem,5.7vw,4.75rem)] font-normal leading-[0.98] tracking-[-0.015em] text-ink"
            >
              {leadHeadline}
              {accentHeadline && (
                <span className="italic text-brass">{accentHeadline}</span>
              )}
            </motion.h1>

            <motion.p
              variants={heroItemVariants}
              className="mt-7 max-w-md text-[16px] leading-[1.85] text-ink/65 sm:text-[17px]"
            >
              {hero.subhead}
            </motion.p>

            <motion.div
              variants={heroItemVariants}
              className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4"
            >
              <Link
                to={siteRoute(hero.primaryCta.to)}
                className="group inline-flex h-13 items-center justify-center gap-3 bg-ink px-8 text-[11px] font-medium uppercase tracking-[0.18em] text-canvas transition-colors duration-300 hover:bg-olive"
              >
                {hero.primaryCta.label}
                <ArrowRight
                  className="size-3.5 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to={siteRoute(hero.secondaryCta.to)}
                className="brass-underline-link mono-label text-ink/80 transition-colors duration-200 hover:text-brass"
              >
                {hero.secondaryCta.label}
              </Link>
            </motion.div>

            <motion.dl
              variants={heroItemVariants}
              className="mt-12 flex max-w-lg items-stretch border-t border-stone pt-6"
            >
              {hero.stats.map(({ value, label }) => (
                <div
                  key={label}
                  className="flex-1 border-r border-stone/70 pr-4 last:border-r-0 last:pr-0"
                >
                  <dt className="font-display text-[34px] font-normal leading-none text-ink">
                    {value}
                  </dt>
                  <dd className="mono-label mt-2 text-ink/50">{label}</dd>
                </div>
              ))}
            </motion.dl>
          </motion.div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_EDITORIAL, delay: 0.15 }}
            className="relative mx-auto w-full max-w-md lg:col-span-6 lg:max-w-none"
          >
            <div className="relative mx-auto w-full max-w-[440px] lg:ml-auto lg:mr-0">
              <div className="luxe-frame shadow-lift">
                <div className="editorial-grain relative overflow-hidden">
                  <img
                    src={heroAsset.src}
                    alt={heroAsset.alt}
                    width={heroAsset.width}
                    height={heroAsset.height}
                    fetchPriority="high"
                    className="aspect-[4/5] size-full object-cover"
                  />
                </div>
              </div>

              <BatchSeal className="absolute -left-7 -top-7 size-[104px] sm:-left-9 sm:-top-9 sm:size-[120px]" />

              <div className="mt-6 flex items-end justify-between gap-4 border-b border-stone pb-5">
                <div>
                  <p className="eyebrow">{hero.featuredLabel}</p>
                  <p className="mt-2 font-display text-[30px] leading-none text-ink">
                    {featuredTerrain.name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-[20px] leading-none text-ink">
                    {formatPrice(featuredTerrain.price_50ml_cents)}
                  </p>
                  <Link
                    to="/atlas/$slug"
                    params={{ slug: featuredTerrain.slug }}
                    className="brass-underline-link mono-label mt-2 ml-auto text-brass transition-colors hover:text-ink"
                  >
                    {hero.shopLabel} <ChevronRight className="size-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="mono-label text-ink/45">{hero.topNotesLabel}</p>
                <p className="text-right text-[13px] leading-snug text-ink/70">
                  {featuredTerrain.top_notes
                    .slice(0, 3)
                    .map((note) => note.name)
                    .join(" · ")}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Category rail */}
      <section
        aria-labelledby="shop-category-heading"
        className="border-y border-stone bg-canvas-alt"
      >
        <div className="editorial-container py-12 lg:py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{categoryRail.eyebrow}</p>
              <h2
                id="shop-category-heading"
                className="mt-3 font-display text-[34px] font-normal leading-[1.04] text-ink lg:text-[46px]"
              >
                {categoryRail.heading}
              </h2>
            </div>
            <Link to="/atlas" className="brass-underline-link mono-label hidden sm:inline-flex">
              {categoryRail.allLabel} <ChevronRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={cardStaggerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="no-scrollbar mt-9 flex snap-x gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible lg:grid-cols-5"
          >
            {content.terrainTypes.map((terrain) => {
              const Icon = TERRAIN_ICONS[terrain];
              const count = territories.filter((t) => t.terrain_type === terrain).length;
              return (
                <motion.div key={terrain} variants={cardRevealVariants} className="shrink-0">
                  <Link
                    to="/atlas"
                    search={{ terrain }}
                    className="group flex h-full min-w-[190px] flex-col justify-between gap-7 rounded-sm border border-stone bg-canvas p-5 transition-all duration-300 hover:-translate-y-1 hover:border-brass/60 hover:shadow-lift sm:min-w-0"
                  >
                    <span className="inline-flex size-12 items-center justify-center rounded-full border border-stone text-olive transition-colors duration-300 group-hover:border-brass group-hover:bg-brass/5 group-hover:text-brass">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="flex items-center justify-between gap-2 font-display text-[23px] leading-none text-ink">
                        {content.terrainMeta[terrain].label}
                        <span className="mono-label text-[10px] text-ink/40">{count}</span>
                      </p>
                      <p className="mt-2 text-[12px] leading-snug text-ink/55">
                        {content.terrainMeta[terrain].tagline}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}

            <motion.div variants={cardRevealVariants} className="shrink-0">
              <Link
                to={siteRoute(categoryRail.discoverySet.to)}
                className="group flex h-full min-w-[190px] flex-col justify-between gap-7 rounded-sm border border-brass/40 bg-ink p-5 text-canvas transition-all duration-300 hover:-translate-y-1 hover:shadow-lift sm:min-w-0"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-full border border-brass/40 bg-brass/10 text-brass">
                  <Gift className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="flex items-center justify-between gap-2 font-display text-[23px] leading-none">
                    {categoryRail.discoverySet.label}
                    <ChevronRight
                      className="size-4 text-brass transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </p>
                  <p className="mt-2 text-[12px] leading-snug text-canvas/60">
                    {categoryRail.discoverySet.tagline}
                  </p>
                </div>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Deal of the day */}
      <section aria-labelledby="deal-heading" className="bg-canvas">
        <div className="editorial-container py-14 lg:py-20">
          <motion.div
            variants={revealVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="relative grid grid-cols-1 items-center gap-10 overflow-hidden rounded-sm bg-ink p-7 text-canvas sm:p-11 lg:grid-cols-12 lg:gap-6"
          >
            <div className="pointer-events-none absolute inset-0 opacity-[0.12]" aria-hidden="true">
              <div className="animate-shine absolute inset-y-0 w-1/3 bg-canvas/60 blur-2xl" />
            </div>

            <div className="relative z-10 lg:col-span-7">
              <span className="inline-flex items-center gap-2 border border-brass/40 bg-brass/10 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-brass">
                <Sparkles className="size-3" aria-hidden="true" /> {dealCopy.badge}
              </span>
              <h2
                id="deal-heading"
                className="mt-5 max-w-xl font-display text-[34px] font-normal leading-[1.02] text-canvas sm:text-[46px]"
              >
                {deal.name},{" "}
                <span className="italic text-brass">
                  {deal.terrain_type.toLowerCase()} {dealCopy.headlineSuffix}
                </span>
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-canvas/65">
                {deal.one_liner}
              </p>

              <div className="mt-7 flex flex-wrap items-end gap-6">
                <div>
                  <p className="mono-label text-canvas/50">{dealCopy.unitLabel}</p>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-[42px] font-normal leading-none text-canvas">
                      {formatPrice(deal.price_50ml_cents)}
                    </span>
                    {dealSavings > 0 && (
                      <span className="text-[13px] text-canvas/50">
                        {dealCopy.savingsTemplate.replace("{amount}", formatPrice(dealSavings))}
                      </span>
                    )}
                  </p>
                </div>

                <div>
                  <p className="mono-label mb-1.5 text-brass">{dealCopy.endsInLabel}</p>
                  <div className="flex items-center gap-1.5" aria-live="polite">
                    {[
                      [countdown?.h ?? "--", "H"],
                      [countdown?.m ?? "--", "M"],
                      [countdown?.s ?? "--", "S"],
                    ].map(([value, unit]) => (
                      <span
                        key={unit}
                        className="flex min-w-[46px] flex-col items-center rounded-sm border border-canvas/15 bg-canvas/[0.06] px-2 py-1.5 text-canvas"
                      >
                        <span className="font-mono text-[17px] font-medium tabular-nums leading-none">
                          {value}
                        </span>
                        <span className="mt-1 text-[9px] uppercase tracking-[0.18em] text-canvas/50">
                          {unit}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/atlas/$slug"
                  params={{ slug: deal.slug }}
                  className="group inline-flex h-12 items-center gap-2 rounded-sm bg-canvas px-7 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:bg-brass"
                >
                  {dealCopy.primaryCta}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/atlas"
                  className="inline-flex h-12 items-center rounded-sm border border-canvas/30 px-7 text-[11px] font-medium uppercase tracking-[0.16em] text-canvas transition-colors hover:border-canvas hover:bg-canvas/10"
                >
                  {dealCopy.secondaryCta}
                </Link>
              </div>
            </div>

            <div className="relative z-10 lg:col-span-5">
              <div className="editorial-grain ml-auto w-full max-w-[320px] overflow-hidden rounded-sm border border-canvas/15 p-2">
                <img
                  src={dealAsset.src}
                  alt={dealAsset.alt}
                  width={dealAsset.width}
                  height={dealAsset.height}
                  loading="lazy"
                  className="aspect-[4/5] size-full rounded-[2px] object-cover"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Best sellers */}
      <section aria-labelledby="bestsellers-heading" className="bg-canvas">
        <div className="editorial-container pb-14 lg:pb-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">
                {hero.collectionEyebrow} · {territories.length} territories
              </p>
              <h2
                id="bestsellers-heading"
                className="mt-3 font-display text-[32px] font-normal leading-[1.04] text-ink lg:text-[44px]"
              >
                {hero.collectionHeading}
              </h2>
            </div>
            <Link to="/atlas" className="brass-underline-link mono-label self-start sm:self-end">
              {hero.collectionCta} <ChevronRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={cardStaggerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-5"
          >
            {territories.map((territory, index) => (
              <motion.div key={territory.id} variants={cardRevealVariants} className="h-full">
                <TerritoryCard territory={territory} aspectClass="aspect-[4/5]" rank={index + 1} />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-stone bg-canvas-alt">
        <div className="editorial-container grid grid-cols-2 divide-x divide-stone/70 py-9 sm:grid-cols-4 lg:py-11">
          {content.trustItems.map(({ icon, title, detail }) => {
            const Icon = TRUST_ICONS[icon];
            return (
              <div
                key={title}
                className="flex items-start gap-3 px-4 first:pl-0 last:pr-0 sm:px-5"
              >
                <Icon className="mt-0.5 size-5 shrink-0 text-brass" aria-hidden="true" />
                <div>
                  <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-ink">
                    {title}
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-ink/55">{detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Note Terrain */}
      <NoteTerrainSection territory={featuredTerrain} />

      <ContourDivider seed={305} />

      {/* Perfumer's field notes */}
      <section aria-labelledby="field-notes-heading" className="editorial-section bg-canvas-alt">
        <div className="editorial-container">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={EDITORIAL_VIEWPORT}
              className="lg:col-span-6"
            >
              <div className="overflow-hidden rounded-2xl border border-stone">
                <EditorialImage imageKey="perfumer-craft" aspectClass="aspect-[3/2]" />
              </div>
            </motion.div>

            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={EDITORIAL_VIEWPORT}
              className="lg:col-span-6 lg:pl-8"
            >
              <p className="eyebrow">{fieldNotes.eyebrow}</p>
              <blockquote
                id="field-notes-heading"
                className="mt-6 font-display text-[26px] font-normal italic leading-[1.28] text-ink lg:text-[40px]"
              >
                “{leadJournal?.pull_quote ?? fieldNotes.defaultQuote}”
              </blockquote>
              <p className="mono-label mt-8 text-ink/55">{fieldNotes.byline}</p>
              <div className="mt-8">
                <Link
                  to="/journal/$slug"
                  params={{ slug: leadJournal?.slug ?? fieldNotes.defaultSlug }}
                  className="brass-underline-link mono-label transition-colors duration-200 hover:text-olive"
                >
                  {fieldNotes.cta} <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Worn by */}
      <section
        aria-labelledby="worn-by-heading"
        className="editorial-section overflow-hidden bg-stone"
      >
        <div className="editorial-container mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{wornBy.eyebrow}</p>
            <h2
              id="worn-by-heading"
              className="mt-3 font-display text-[32px] font-normal leading-[1.04] text-ink lg:text-[44px]"
            >
              {wornBy.heading}
            </h2>
          </div>
          <div className="flex items-center gap-1 text-brass">
            {[0, 1, 2, 3, 4].map((index) => (
              <Star key={index} className="size-4 fill-brass" aria-hidden="true" />
            ))}
            <span className="mono-label ml-2 text-ink/60">{wornBy.lovedByLabel}</span>
          </div>
        </div>

        <div className="hover-marquee-pause relative flex w-full overflow-hidden">
          <div className="animate-marquee flex w-max gap-5 px-3">
            {marqueeQuotes.map((entry, idx) => (
              <article
                key={`${entry.id}-${idx}`}
                aria-hidden={idx >= wornQuotes.length}
                className="flex w-[min(85vw,20rem)] shrink-0 flex-col justify-between rounded-xl border border-ink/10 bg-canvas p-6 shadow-soft sm:w-[360px]"
              >
                <div>
                  <div className="flex items-center gap-0.5 text-brass">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <Star key={index} className="size-3.5 fill-brass" aria-hidden="true" />
                    ))}
                  </div>
                  <p className="mt-3 font-display text-[19px] italic leading-[1.45] text-ink">
                    “{entry.quote}”
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-3 border-t border-stone pt-4">
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-olive/10 font-display text-[16px] text-olive">
                    {entry.wearer_name.charAt(0)}
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{entry.wearer_name}</p>
                    <p className="mono-label mt-0.5 text-brass">Wears {entry.territory_name}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Survey CTA */}
      <section aria-labelledby="survey-cta-heading" className="editorial-section bg-canvas">
        <div className="editorial-container">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={EDITORIAL_VIEWPORT}
              className="lg:col-span-6"
            >
              <SurveyCompassTopo />
            </motion.div>

            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={EDITORIAL_VIEWPORT}
              className="lg:col-span-6 lg:pl-8"
            >
              <p className="eyebrow">{surveyCta.eyebrow}</p>
              <h2
                id="survey-cta-heading"
                className="mt-4 font-display text-[34px] font-normal leading-[1.04] text-ink lg:text-[46px]"
              >
                {surveyCta.heading}
              </h2>
              <p className="mt-5 max-w-md text-[16px] leading-[1.65] text-ink/70">
                {surveyCta.body}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/survey"
                  className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-olive px-7 font-mono text-[11px] uppercase tracking-[0.1em] text-canvas transition-colors hover:bg-ink"
                >
                  {surveyCta.primaryCta}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/atlas"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-ink/25 px-6 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:border-ink hover:bg-canvas-alt"
                >
                  {surveyCta.secondaryCta}
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <ContourDivider seed={812} />

      {/* Journal */}
      <section aria-labelledby="journal-heading" className="editorial-section bg-canvas-alt">
        <div className="editorial-container">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">{journal.eyebrow}</p>
              <h2
                id="journal-heading"
                className="mt-3 font-display text-[32px] font-normal leading-[1.04] text-ink lg:text-[44px]"
              >
                {journal.heading}
              </h2>
            </div>
            <Link to="/journal" className="brass-underline-link mono-label self-start md:self-end">
              {journal.cta} <ChevronRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={EDITORIAL_VIEWPORT}
            className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {journalPosts.slice(0, 3).map((post) => (
              <motion.article
                key={post.id}
                variants={revealVariants}
                className="group overflow-hidden rounded-xl border border-stone bg-canvas transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <Link to="/journal/$slug" params={{ slug: post.slug }} className="block">
                  <div className="overflow-hidden">
                    <EditorialImage imageKey={post.image_key} aspectClass="aspect-[3/2]" />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-canvas-alt px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] text-brass">
                        {post.category}
                      </span>
                      <span className="mono-label text-ink/45">
                        {post.reading_time_minutes} min read
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-[23px] leading-snug text-ink transition-colors group-hover:text-olive">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink/60">{post.excerpt}</p>
                  </div>
                </Link>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>
    </motion.div>
  );
}
