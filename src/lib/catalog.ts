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
 * The catalog API can hold draft/test records that were never finished in the
 * admin studio. Only surface records that have the editorial fields a real
 * territory needs, so junk rows never leak into the storefront.
 */
export function isPublishedTerritory(territory: Territory): boolean {
  const noteCount =
    (territory.top_notes?.length ?? 0) +
    (territory.heart_notes?.length ?? 0) +
    (territory.base_notes?.length ?? 0);
  return Boolean(territory.batch_number?.trim()) && noteCount > 0;
}

/** Real bundle saving when buying the 100ml flacon instead of two 50ml flacons. */
export function bundleSavingsCents(territory: Territory): number {
  return Math.max(0, territory.price_50ml_cents * 2 - territory.price_100ml_cents);
}

export const territoriesQueryOptions = () =>
  queryOptions({
    queryKey: ["territories"],
    staleTime: 60_000,
    queryFn: async () => {
      const list = await apiConnector.get<Territory[]>(API_ROUTES.catalog.territories);
      return list.filter(isPublishedTerritory).sort((a, b) => a.sort_order - b.sort_order);
    },
  });

export const territoryBySlugQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["territories", slug],
    staleTime: 60_000,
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
