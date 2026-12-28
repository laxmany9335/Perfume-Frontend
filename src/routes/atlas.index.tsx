import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Flower2,
  Mountain,
  SlidersHorizontal,
  Search,
  Trees,
  Waves,
  X,
} from "lucide-react";
import { territoriesQueryOptions, type TerrainType } from "@/lib/catalog";
import { useSiteContent } from "@/lib/content";
import { trackSearch } from "@/lib/analytics";
import { cardRevealVariants, cardStaggerVariants, pageTransitionVariants } from "@/lib/motion";
import { TerritoryCard } from "@/components/TerritoryCard";

type SortKey = "featured" | "price-asc" | "price-desc" | "name-asc";

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

const TERRAIN_ICONS: Record<TerrainType, typeof Waves> = {
  Coastal: Waves,
  Woodland: Trees,
  Mineral: Mountain,
  Floral: Flower2,
};

interface AtlasSearch {
  terrain?: TerrainType | undefined;
  q?: string | undefined;
  sort?: SortKey | undefined;
}

function isSortKey(value: unknown): value is SortKey {
  return SORT_OPTIONS.some((option) => option.value === value);
}

export const Route = createFileRoute("/atlas/")({
  validateSearch: (search: Record<string, unknown>): AtlasSearch => {
    const result: AtlasSearch = {};
    const raw = search["terrain"];
    if (raw === "Coastal" || raw === "Woodland" || raw === "Mineral" || raw === "Floral") {
      result.terrain = raw;
    }
    const q = search["q"];
    if (typeof q === "string" && q.trim()) result.q = q.trim();
    if (isSortKey(search["sort"])) result.sort = search["sort"];
    return result;
  },
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(territoriesQueryOptions());
  },
  head: () => ({
    meta: [
      { title: "Shop All Fragrances — OGOFF Fragrance" },
      {
        name: "description",
        content:
          "Shop all five OGOFF extrait de parfum fragrances. Browse by family — Coastal, Woodland, Mineral and Floral — with free shipping over ₹180.",
      },
      { property: "og:title", content: "Shop All Fragrances — OGOFF Fragrance" },
      {
        property: "og:description",
        content:
          "Shop all five OGOFF extrait de parfum fragrances. Browse by family — Coastal, Woodland, Mineral and Floral — with free shipping over ₹180.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AtlasPage,
});

function AtlasPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: territories } = useSuspenseQuery(territoriesQueryOptions());
  const content = useSiteContent();
  const [query, setQuery] = useState(search.q ?? "");

  const terrain = search.terrain;
  const sort = search.sort ?? "featured";
  const text = (search.q ?? "").trim().toLowerCase();

  function updateSearch(patch: Partial<AtlasSearch>) {
    const next: AtlasSearch = { terrain, q: search.q, sort: search.sort, ...patch };
    const clean: AtlasSearch = {};
    if (next.terrain) clean.terrain = next.terrain;
    if (next.q && next.q.trim()) clean.q = next.q.trim();
    if (next.sort && next.sort !== "featured") clean.sort = next.sort;
    navigate({ search: clean, replace: true });
  }

  function selectTerrain(next?: TerrainType) {
    updateSearch({ terrain: next });
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const nextQuery = query.trim();
    if (nextQuery) trackSearch(nextQuery);
    updateSearch({ q: nextQuery || undefined });
  }

  function clearSearch() {
    setQuery("");
    updateSearch({ q: undefined });
  }

  function resetAll() {
    setQuery("");
    navigate({ search: {}, replace: true });
  }

  const filtered = territories.filter((item) => {
    if (terrain && item.terrain_type !== terrain) return false;
    if (!text) return true;
    const haystack = [
      item.name,
      item.one_liner,
      item.story,
      ...item.top_notes.map((note) => note.name),
      ...item.heart_notes.map((note) => note.name),
      ...item.base_notes.map((note) => note.name),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(text);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "price-asc") return a.price_50ml_cents - b.price_50ml_cents;
    if (sort === "price-desc") return b.price_50ml_cents - a.price_50ml_cents;
    if (sort === "name-asc") return a.name.localeCompare(b.name);
    return a.sort_order - b.sort_order;
  });

  const activeFilters = (terrain ? 1 : 0) + (text ? 1 : 0) + (sort !== "featured" ? 1 : 0);

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="bg-canvas"
    >
      {/* Breadcrumb + header */}
      <section className="gold-sheen relative overflow-hidden border-b border-stone bg-canvas-alt">
        <div className="editorial-container relative z-10 py-10 lg:py-14">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 mono-label text-ink/60">
            <Link to="/" className="transition-colors hover:text-olive">
              Home
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <span className="text-ink/75">Shop</span>
            {terrain && (
              <>
                <ChevronRight className="size-3" aria-hidden="true" />
                <span className="text-ink/75">{terrain}</span>
              </>
            )}
          </nav>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mono-label text-brass">Shop all fragrances</p>
              <h1 className="mt-2 font-display text-[28px] leading-tight text-ink lg:text-[36px]">
                All Fragrances
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-[1.65] text-ink/65 sm:text-[16px]">
                {territories.length} hand-blended extraits, grouped by fragrance family rather than
                gender. Search by note or browse a family to find your next scent.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-stone bg-canvas px-4 py-3 shadow-soft">
              <span className="font-display text-[28px] leading-none text-ink">
                {territories.length}
              </span>
              <span className="mono-label max-w-[72px] leading-tight text-ink/60">
                Fragrances
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky controls */}
      <div
        className="z-30 border-b border-stone bg-canvas/95 backdrop-blur-md lg:sticky"
        style={{ top: "var(--header-h)" }}
      >
        <div className="editorial-container flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter fragrances by family"
            className="no-scrollbar flex items-center gap-2 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!terrain}
              onClick={() => selectTerrain(undefined)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                !terrain
                  ? "bg-olive text-canvas"
                  : "border border-stone bg-canvas text-ink/70 hover:border-ink hover:text-ink"
              }`}
            >
              All
              <span
                className={`rounded-full px-1.5 text-[10px] ${!terrain ? "bg-canvas/20" : "bg-canvas-alt"}`}
              >
                {territories.length}
              </span>
            </button>

            {content.terrainTypes.map((type) => {
              const active = terrain === type;
              const count = territories.filter((t) => t.terrain_type === type).length;
              const Icon = TERRAIN_ICONS[type];
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTerrain(type)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                    active
                      ? "bg-olive text-canvas"
                      : "border border-stone bg-canvas text-ink/70 hover:border-ink hover:text-ink"
                  }`}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {type}
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${active ? "bg-canvas/20" : "bg-canvas-alt"}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={submitSearch} className="relative flex-1 sm:flex-none" role="search">
              <label htmlFor="atlas-search" className="sr-only">
                Search territories
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/45"
                aria-hidden="true"
              />
              <input
                id="atlas-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search notes, name…"
                className="h-10 w-full rounded-full border border-stone bg-canvas-alt/60 pl-10 pr-8 font-sans text-[13px] text-ink placeholder:text-ink/45 focus:border-olive focus:bg-canvas focus:outline-none sm:w-60"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink/45 hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </form>

            <div className="relative">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink/45"
                aria-hidden="true"
              />
              <label htmlFor="atlas-sort" className="sr-only">
                Sort territories
              </label>
              <select
                id="atlas-sort"
                value={sort}
                onChange={(event) => updateSearch({ sort: event.target.value as SortKey })}
                className="h-10 appearance-none rounded-full border border-stone bg-canvas py-0 pl-9 pr-8 font-mono text-[10px] uppercase tracking-[0.06em] text-ink focus:border-olive focus:outline-none"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <section className="editorial-section bg-canvas">
        <div className="editorial-container">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="mono-label text-ink/65">
              {sorted.length} {sorted.length === 1 ? "fragrance" : "fragrances"}
              {terrain ? ` · ${terrain}` : ""}
            </p>
            {activeFilters > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink/60 transition-colors hover:border-ink hover:text-ink"
              >
                <X className="size-3" aria-hidden="true" />
                Clear filters ({activeFilters})
              </button>
            )}
          </div>

          {sorted.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone bg-canvas-alt p-12 text-center">
              <p className="font-display text-[28px] text-ink">No fragrances match your search.</p>
              <p className="mt-2 text-[15px] text-ink/65">
                Try a note like “vetiver”, “cedar”, or “neroli”, or clear the filters.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="brass-underline-link mono-label mt-6"
              >
                Clear search &amp; filters <ChevronRight className="size-3" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <motion.div
              key={`${terrain ?? "all"}-${sort}-${text}`}
              variants={cardStaggerVariants}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            >
              {sorted.map((territory) => (
                <motion.div key={territory.id} variants={cardRevealVariants} className="h-full">
                  <TerritoryCard territory={territory} aspectClass="aspect-[4/5]" />
                </motion.div>
              ))}
            </motion.div>
          )}

          <div className="mt-12 rounded-2xl bg-ink p-6 text-canvas sm:flex sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="mono-label text-gold">Not sure where to start?</p>
              <p className="mt-2 font-display text-[24px] leading-tight">
                Answer three quick questions and we'll recommend your best match.
              </p>
            </div>
            <Link
              to="/survey"
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-lg bg-canvas px-6 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-gold sm:mt-0"
            >
              Take the scent quiz <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
