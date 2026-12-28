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
      hex: "#FAF7F0",
      oklch: "oklch(0.975 0.007 86)",
      role: "Base background (60% of page) — warm ivory",
    },
    canvasAlt: {
      token: "--canvas-alt",
      hex: "#F1ECE1",
      oklch: "oklch(0.953 0.012 84)",
      role: "Alternate section background (soft bone) for vertical rhythm",
    },
    stone: {
      token: "--stone",
      hex: "#DCD3C4",
      oklch: "oklch(0.89 0.014 80)",
      role: "1px dividers, hover card borders, tags, input backgrounds, marquee band",
    },
    ink: {
      token: "--ink",
      hex: "#171614",
      oklch: "oklch(0.225 0.012 58)",
      role: "Primary text, body copy, secondary button hover fill",
    },
    heading: {
      token: "--heading",
      hex: "#3A2E26",
      oklch: "oklch(0.29 0.018 52)",
      role: "Default display heading colour; any text-* utility overrides it",
    },
    olive: {
      token: "--olive",
      hex: "#2E221D",
      oklch: "oklch(0.238 0.026 46)",
      role: "Primary filled CTA buttons, active navigation (dark espresso)",
    },
    brass: {
      token: "--brass",
      hex: "#7A5B2C",
      oklch: "oklch(0.5 0.082 72)",
      role: "Restrained antique gold accent — hairline rules, coordinates, hover underlines, tags, focus rings",
    },
    gold: {
      token: "--gold",
      hex: "#CDA96F",
      oklch: "oklch(0.8 0.086 84)",
      role: "Champagne gold for decorative accents and text on dark surfaces",
    },
    goldSoft: {
      token: "--gold-soft",
      hex: "#E3CDA2",
      oklch: "oklch(0.885 0.052 86)",
      role: "Soft champagne gold reserved for faint gradients and metallic text",
    },
    goldDeep: {
      token: "--gold-deep",
      hex: "#56401F",
      oklch: "oklch(0.41 0.062 70)",
      role: "Deep burnished gold for metallic text gradients",
    },
    sale: {
      token: "--sale",
      hex: "#9C4A33",
      oklch: "oklch(0.53 0.11 38)",
      role: "Sale badges and error text on light surfaces",
    },
    saleSoft: {
      token: "--sale-soft",
      hex: "#E0A086",
      oklch: "oklch(0.8 0.085 50)",
      role: "Error text on dark surfaces",
    },
  },
  typography: {
    families: {
      display: '"Playfair Display", Georgia, "Times New Roman", serif',
      body: '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
      mono: '"DM Sans", ui-monospace, monospace',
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
