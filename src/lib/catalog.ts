import { queryOptions } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";

export type TerrainType = "Coastal" | "Woodland" | "Mineral" | "Floral";

export interface NoteStratumItem {
  name: string;
  percentage: number;
  origin: string;
}

export interface Territory {
  id: string;
  slug: string;
  name: string;
  terrain_type: TerrainType;
  is_active?: boolean;
  one_liner: string;
  story: string;
  perfumer_note: string;
  coordinates: string;
  elevation_range: string;
  concentration: string;
  batch_number: string;
  maceration_weeks: number;
  harvest_season: string;
  topo_seed: number;
  image_key: string;
  image_url?: string;
  image_public_id?: string;
  price_50ml_cents: number;
  price_100ml_cents: number;
  price_sample_cents: number;
  top_notes: NoteStratumItem[];
  heart_notes: NoteStratumItem[];
  base_notes: NoteStratumItem[];
  sort_order: number;
}

export interface JournalPost {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  reading_time_minutes: number;
  published_date: string;
  coordinates: string;
  image_key: string;
  excerpt: string;
  pull_quote: string;
  body_paragraphs: string[];
  sort_order: number;
}

export interface WornQuote {
  id: string;
  quote: string;
  wearer_name: string;
  wearer_role: string;
  territory_slug: string;
  territory_name: string;
  sort_order: number;
}

export function formatPrice(cents: number): string {
  const rupees = cents / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Publication is controlled solely by the admin studio's `is_active` toggle.
 *
 * The storefront must never second-guess that decision with editorial
 * requirements (batch number, notes, etc.). The admin can legitimately publish
 * a fragrance before those fields are filled in, and products created through
 * the admin form are saved with `is_active: true`. Legacy records without the
 * flag were all published, so they default to visible.
 */
export function isPublishedTerritory(territory: Territory): boolean {
  return territory.is_active !== false;
}

/** Real bundle saving when buying the 100ml flacon instead of two 50ml flacons. */
export function bundleSavingsCents(territory: Territory): number {
  return Math.max(0, territory.price_50ml_cents * 2 - territory.price_100ml_cents);
}

/**
 * Perfume cards must mirror the admin studio, so catalog data is kept warm:
 * refetch on focus/reconnect/mount and poll while the tab is visible.
 */
const LIVE_CATALOG_OPTIONS = {
  staleTime: 10_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
  refetchOnMount: "always" as const,
  refetchInterval: 10_000,
  refetchIntervalInBackground: false,
};

const CATALOG_CHANNEL_NAME = "gameofperfumes:catalog";
let catalogChannel: BroadcastChannel | null = null;

function catalogChannelRef(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!catalogChannel) catalogChannel = new BroadcastChannel(CATALOG_CHANNEL_NAME);
  return catalogChannel;
}

/** Announce a catalog mutation so other open tabs refresh immediately. */
export function broadcastCatalogChange(): void {
  catalogChannelRef()?.postMessage({ type: "catalog:changed" });
}

/** Listen for catalog mutations from other tabs; returns an unsubscribe function. */
export function subscribeCatalogChange(listener: () => void): () => void {
  const channel = catalogChannelRef();
  if (!channel) return () => {};
  const handler = (event: MessageEvent) => {
    if (event.data?.type === "catalog:changed") listener();
  };
  channel.addEventListener("message", handler);
  return () => channel.removeEventListener("message", handler);
}

export const territoriesQueryOptions = () =>
  queryOptions({
    queryKey: ["territories"],
    ...LIVE_CATALOG_OPTIONS,
    queryFn: async () => {
      const list = await apiConnector.get<Territory[]>(API_ROUTES.catalog.territories);
      return list.filter(isPublishedTerritory).sort((a, b) => a.sort_order - b.sort_order);
    },
  });

export const territoryBySlugQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["territories", slug],
    ...LIVE_CATALOG_OPTIONS,
    queryFn: async (): Promise<Territory | null> => {
      try {
        return await apiConnector.get<Territory>(API_ROUTES.catalog.territory(slug));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });

export const journalPostsQueryOptions = () =>
  queryOptions({
    queryKey: ["journal_posts"],
    staleTime: 60_000,
    queryFn: () => apiConnector.get<JournalPost[]>(API_ROUTES.catalog.journal),
  });

export const journalPostBySlugQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["journal_posts", slug],
    staleTime: 60_000,
    queryFn: async (): Promise<JournalPost | null> => {
      try {
        return await apiConnector.get<JournalPost>(API_ROUTES.catalog.journalPost(slug));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });

export const wornQuotesQueryOptions = () =>
  queryOptions({
    queryKey: ["worn_quotes"],
    staleTime: 60_000,
    queryFn: () => apiConnector.get<WornQuote[]>(API_ROUTES.catalog.wornQuotes),
  });

export interface SurveyOption {
  id: string;
  label: string;
  detail: string;
  weights: Record<string, number>;
}

export interface SurveyStep {
  stepNumber: string;
  prompt: string;
  subtitle: string;
  options: SurveyOption[];
}

export interface SurveyResponse {
  totalSteps: number;
  steps: SurveyStep[];
}

export const surveyStepsQueryOptions = () =>
  queryOptions({
    queryKey: ["survey_steps"],
    staleTime: 5 * 60_000,
    queryFn: () => apiConnector.get<SurveyResponse>(API_ROUTES.survey.questions),
  });

export function recommendTerritory(
  selectedOptionIds: string[],
  territories: Territory[],
  steps: readonly SurveyStep[],
): Territory | null {
  if (territories.length === 0) return null;
  const scores: Record<string, number> = {};

  for (const territory of territories) {
    scores[territory.slug] = 0;
  }

  for (const step of steps) {
    for (const option of step.options) {
      if (selectedOptionIds.includes(option.id)) {
        for (const [slug, weight] of Object.entries(option.weights)) {
          scores[slug] = (scores[slug] ?? 0) + weight;
        }
      }
    }
  }

  let best = territories[0]!;
  let bestScore = scores[best.slug] ?? 0;
  for (const territory of territories) {
    const score = scores[territory.slug] ?? 0;
    if (score > bestScore) {
      best = territory;
      bestScore = score;
    }
  }
  return best;
}
