import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import type { TerrainType } from "@/lib/catalog";

export type SiteRoute =
  | "/"
  | "/atlas"
  | "/survey"
  | "/journal"
  | "/track"
  | "/orders"
  | "/account"
  | "/support"
  | "/checkout"
  | "/login";

/** Backend links arrive as plain strings; narrow them for TanStack's typed `Link`. */
export function siteRoute(to: string): SiteRoute {
  return to as SiteRoute;
}

export interface SiteLink {
  label: string;
  to: string;
  terrain?: TerrainType;
}

export interface SiteTerrainMeta {
  label: string;
  tagline: string;
  description: string;
}

export interface SiteTrustItem {
  icon: "truck" | "rotate" | "leaf" | "shield";
  title: string;
  detail: string;
}

export interface SiteHeroStat {
  value: string;
  label: string;
}

export interface SiteContent {
  brand: { name: string; tagline: string };
  announcements: string[];
  navLinks: SiteLink[];
  terrainTypes: TerrainType[];
  terrainMeta: Record<TerrainType, SiteTerrainMeta>;
  trustItems: SiteTrustItem[];
  hero: {
    badgePrefix: string;
    ratingLabel: string;
    headline: string;
    subhead: string;
    primaryCta: SiteLink;
    secondaryCta: SiteLink;
    stats: SiteHeroStat[];
    featuredLabel: string;
    shopLabel: string;
    topNotesLabel: string;
    collectionEyebrow: string;
    collectionHeading: string;
    collectionCta: string;
  };
  categoryRail: {
    eyebrow: string;
    heading: string;
    allLabel: string;
    underLabel: string;
    discoverySet: { label: string; tagline: string; to: string };
  };
  deal: {
    badge: string;
    headlineSuffix: string;
    unitLabel: string;
    savingsTemplate: string;
    endsInLabel: string;
    primaryCta: string;
    secondaryCta: string;
  };
  wornBy: {
    eyebrow: string;
    heading: string;
    lovedByLabel: string;
  };
  fieldNotes: {
    eyebrow: string;
    byline: string;
    defaultQuote: string;
    defaultSlug: string;
    cta: string;
  };
  surveyCta: {
    eyebrow: string;
    heading: string;
    body: string;
    primaryCta: string;
    secondaryCta: string;
  };
  journal: {
    eyebrow: string;
    heading: string;
    cta: string;
  };
  footer: {
    shippingNote: string;
    secureNote: string;
    tagline: string;
    dispatchEyebrow: string;
    dispatchBody: string;
    subscribeLabel: string;
    columns: Array<{ heading: string; links: SiteLink[] }>;
    coordinates: string;
    copyrightSuffix: string;
  };
  product: {
    sampleEyebrow: string;
    sampleLabel: string;
    sampleCta: string;
    storyTitle: string;
    shippingTitle: string;
    shippingBody: string;
    compositionTitle: string;
  };
  commerce: {
    freeShippingThresholdCents: number;
    standardShippingCents: number;
    discoverySetSku: string;
    discoverySetName: string;
    discoverySetPriceCents: number;
    discoverySetSizeLabel: string;
    discoverySetTerrainLabel: string;
    discoverySetDescription: string;
  };
}

export const siteContentQueryOptions = () =>
  queryOptions({
    queryKey: ["site_content"],
    staleTime: 5 * 60_000,
    queryFn: () => apiConnector.get<SiteContent>(API_ROUTES.content.site),
  });

/** Site content is ensured by the root route loader, so it is always available. */
export function useSiteContent(): SiteContent {
  return useSuspenseQuery(siteContentQueryOptions()).data;
}
