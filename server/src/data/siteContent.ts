import {
  DISCOVERY_SET_PRICE_CENTS,
  DISCOVERY_SET_SKU,
  FREE_SHIPPING_THRESHOLD_CENTS,
  STANDARD_SHIPPING_CENTS,
} from "../lib/pricing.js";

export type SiteTerrainType = "Coastal" | "Woodland" | "Mineral" | "Floral";

export interface SiteLink {
  label: string;
  to: string;
  terrain?: SiteTerrainType;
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

const FREE_SHIPPING_RUPEES = FREE_SHIPPING_THRESHOLD_CENTS / 100;

export interface SiteContent {
  brand: { name: string; tagline: string };
  announcements: string[];
  navLinks: SiteLink[];
  terrainTypes: SiteTerrainType[];
  terrainMeta: Record<SiteTerrainType, SiteTerrainMeta>;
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

export const SITE_CONTENT: SiteContent = {
  brand: { name: "gameofperfumes", tagline: "Olfactory Cartography" },
  announcements: [
    `Complimentary dispatch over ₹${FREE_SHIPPING_RUPEES}`,
    "30-day returns on unopened flacons",
    "Hand-compounded extraits · Pune atelier",
    "Free 5ml survey vial with every discovery set",
  ],
  navLinks: [
    { label: "Atlas", to: "/atlas" },
    { label: "Survey", to: "/survey" },
    { label: "Journal", to: "/journal" },
    { label: "Track", to: "/track" },
  ],
  terrainTypes: ["Coastal", "Woodland", "Mineral", "Floral"],
  terrainMeta: {
    Coastal: {
      label: "Coastal",
      tagline: "Salt, wind, wet stone",
      description: "Monsoon cliffs, crushed fennel and rain-cooled vetiver.",
    },
    Woodland: {
      label: "Woodland",
      tagline: "Cedar, resin, altitude",
      description: "High dry ridges, toasted spice and quiet timber.",
    },
    Mineral: {
      label: "Mineral",
      tagline: "Petrichor, basalt, orris",
      description: "First rain on volcanic rock and cold limestone dust.",
    },
    Floral: {
      label: "Floral",
      tagline: "Neroli, moss, blossom",
      description: "Misty highland orchards and snapped bitter-orange stem.",
    },
  },
  trustItems: [
    { icon: "truck", title: "Free dispatch", detail: `On orders over ₹${FREE_SHIPPING_RUPEES}` },
    { icon: "rotate", title: "30-day returns", detail: "On unopened flacons" },
    { icon: "leaf", title: "Hand-compounded", detail: "28–35% extrait" },
    { icon: "shield", title: "Secure checkout", detail: "UPI, cards & COD" },
  ],
  hero: {
    badgePrefix: "New batch",
    ratingLabel: "Small-batch extraits",
    headline: "Scent is a place you carry.",
    subhead:
      "An atlas of hand-compounded extraits, built from memory, mineral, and monsoon. Browse by terrain, discover your match, and wear an elevation.",
    primaryCta: { label: "Shop the Atlas", to: "/atlas" },
    secondaryCta: { label: "Find your terrain", to: "/survey" },
    stats: [
      { value: "5", label: "Territories" },
      { value: "28–35%", label: "Extrait" },
      { value: "30-day", label: "Returns" },
    ],
    featuredLabel: "Featured territory",
    shopLabel: "Shop",
    topNotesLabel: "Top notes",
    collectionEyebrow: "The atlas",
    collectionHeading: "Best sellers this season",
    collectionCta: "View complete atlas",
  },
  categoryRail: {
    eyebrow: "Shop by terrain",
    heading: "Find your geography",
    allLabel: "All territories",
    underLabel: "Under ₹2,000",
    discoverySet: { label: "Discovery Set", tagline: "All five 5ml vials", to: "/survey" },
  },
  deal: {
    badge: "Deal of the day",
    headlineSuffix: "in a flacon.",
    unitLabel: "50ml extrait",
    savingsTemplate: "100ml saves {amount}",
    endsInLabel: "Ends in",
    primaryCta: "Claim this territory",
    secondaryCta: "Browse all",
  },
  wornBy: {
    eyebrow: "Field impressions",
    heading: "Worn by",
    lovedByLabel: "Loved by 2,400+ wearers",
  },
  fieldNotes: {
    eyebrow: "The perfumer's field notes",
    byline: "Raghav Kulkarni · Chief Perfumer, Pune Atelier",
    defaultQuote:
      "A fragrance should behave like weather moving across topography—never a static wall of sweetness.",
    defaultSlug: "monsoon-vetiver-elevation",
    cta: "Read the field note",
  },
  surveyCta: {
    eyebrow: "Olfactory survey · 3 questions",
    heading: "Three questions. One terrain that fits.",
    body: "Match your preferred elevation, material texture, and trail density to a territory—or order all five 5ml survey vials in a discovery set.",
    primaryCta: "Begin the survey",
    secondaryCta: "Browse first",
  },
  journal: {
    eyebrow: "Atelier journal",
    heading: "Field notes & specimens",
    cta: "All journal entries",
  },
  footer: {
    shippingNote: `Complimentary dispatch over ₹${FREE_SHIPPING_RUPEES} · 30-day returns on unopened flacons`,
    secureNote: "Secure checkout · UPI, cards & COD",
    tagline:
      "Small-batch extraits compounded in Pune. Mapped by elevation, mineral substrate, and seasonal harvest.",
    dispatchEyebrow: "Quarterly field dispatches",
    dispatchBody:
      "Batch releases, harvest elevation logs, and maceration notes from the compounding room.",
    subscribeLabel: "Subscribe",
    columns: [
      {
        heading: "Territories",
        links: [
          { label: "Complete Atlas", to: "/atlas" },
          { label: "Coastal", to: "/atlas", terrain: "Coastal" },
          { label: "Woodland", to: "/atlas", terrain: "Woodland" },
          { label: "Mineral", to: "/atlas", terrain: "Mineral" },
          { label: "Floral", to: "/atlas", terrain: "Floral" },
        ],
      },
      {
        heading: "Atelier",
        links: [
          { label: "Find Your Terrain", to: "/survey" },
          { label: "Field Journal", to: "/journal" },
          { label: "My Orders", to: "/orders" },
          { label: "Account", to: "/account" },
        ],
      },
      {
        heading: "Support",
        links: [
          { label: "Track Order", to: "/track" },
          { label: "Help & Contact", to: "/support" },
          { label: "Checkout", to: "/checkout" },
          { label: "Sign In", to: "/login" },
        ],
      },
    ],
    coordinates: "18.5204° N · 73.8567° E",
    copyrightSuffix: "gameofperfumes · Olfactory Cartography",
  },
  product: {
    sampleEyebrow: "Not ready for a full flacon?",
    sampleLabel: "5ml field vial",
    sampleCta: "Add vial",
    storyTitle: "The story",
    shippingTitle: "Shipping & returns",
    shippingBody: `Complimentary courier dispatch on orders over ₹${FREE_SHIPPING_RUPEES}. Flacons ship within 2 business days in protective stoneware cases. Unopened flacons are returnable within 30 days.`,
    compositionTitle: "Composition & care",
  },
  commerce: {
    freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
    standardShippingCents: STANDARD_SHIPPING_CENTS,
    discoverySetSku: DISCOVERY_SET_SKU,
    discoverySetName: "Complete Atlas Discovery Set",
    discoverySetPriceCents: DISCOVERY_SET_PRICE_CENTS,
    discoverySetSizeLabel: "5 × 5ml Extraits",
    discoverySetTerrainLabel: "All 5 Territories",
    discoverySetDescription:
      "The Discovery Set includes 5 × 5ml extraits of all five gameofperfumes territories with an archival contour map booklet.",
  },
};
