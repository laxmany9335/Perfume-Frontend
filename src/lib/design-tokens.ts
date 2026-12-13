/**
 * Olfactory Cartography — Design Tokens Reference
 * Brand: OGOFF Fragrance ("Scent as Territory")
 *
 * Modern-luxury palette: warm ivory surfaces, charcoal ink, and muted antique
 * gold used sparingly as an accent.
 */
export const DESIGN_TOKENS = {
  colors: {
    canvas: {
      token: "--canvas",
      hex: "#FAF8F3",
      oklch: "oklch(0.976 0.008 85)",
      role: "Base background (60% of page) — warm ivory",
    },
    canvasAlt: {
      token: "--canvas-alt",
      hex: "#F3EFE6",
      oklch: "oklch(0.953 0.012 84)",
      role: "Alternate section background (soft bone) for vertical rhythm",
    },
    stone: {
      token: "--stone",
      hex: "#E4DED2",
      oklch: "oklch(0.892 0.015 82)",
      role: "1px dividers, hover card borders, tags, input backgrounds, marquee band",
    },
    ink: {
      token: "--ink",
      hex: "#1C1B18",
      oklch: "oklch(0.235 0.006 75)",
      role: "Primary text, headings, secondary button hover fill, footer background",
    },
    olive: {
      token: "--olive",
      hex: "#2A2823",
      oklch: "oklch(0.28 0.012 75)",
      role: "Primary filled CTA buttons, active navigation (dark charcoal)",
    },
    brass: {
      token: "--brass",
      hex: "#8A6A3B",
      oklch: "oklch(0.55 0.075 76)",
      role: "Restrained gold accent — hairline rules, coordinates, hover underlines, tags, focus rings",
    },
    goldSoft: {
      token: "--gold-soft",
      hex: "#D9C08B",
      oklch: "oklch(0.82 0.06 85)",
      role: "Soft champagne gold reserved for faint gradients and metallic text",
    },
    goldDeep: {
      token: "--gold-deep",
      hex: "#6E5527",
      oklch: "oklch(0.48 0.065 75)",
      role: "Deep burnished gold for metallic text gradients",
    },
  },
  typography: {
    families: {
      display: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
      body: '"Jost", "Inter", system-ui, -apple-system, sans-serif',
      mono: '"Jost", "Inter", ui-monospace, monospace',
    },
    scaleDesktopPx: [96, 64, 48, 32, 24, 17, 14, 12] as const,
    scaleMobilePx: [48, 36, 28, 22, 17, 14] as const,
    tracking: {
      display: "-0.015em",
      body: "0em",
      mono: "0.14em",
    },
  },
  layout: {
    columns: 12,
    maxContentWidthPx: 1280,
    gutterPx: 24,
    outerMarginDesktopPx: 64,
    outerMarginMobilePx: 20,
    sectionPaddingDesktopPx: 120,
    sectionPaddingMobilePx: 64,
    breakpointsPx: {
      sm: 640,
      lg: 1024,
      xl: 1280,
    },
    radiiPx: {
      default: 0,
      button: 2,
      input: 2,
    },
  },
  motion: {
    easing: [0.22, 1, 0.36, 1] as const,
    durationsMs: {
      hover: 200,
      topoHover: 400,
      pageTransition: 400,
      scrollReveal: 600,
      staggerChild: 80,
      heroTopoLoop: 60000,
    },
  },
} as const;
