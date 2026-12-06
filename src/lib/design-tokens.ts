/**
 * Olfactory Cartography — Design Tokens Reference
 * Brand: gameofperfumes ("Scent as Territory")
 *
 * Strictly six flat matte surface/ink/accent tokens.
 * No pure white (#FFFFFF), no pure black (#000000), no gradients, no drop shadows.
 */
export const DESIGN_TOKENS = {
  colors: {
    canvas: {
      token: "--canvas",
      hex: "#F6F3ED",
      oklch: "oklch(0.9625 0.009 88.2)",
      role: "Base background (60% of page)",
    },
    canvasAlt: {
      token: "--canvas-alt",
      hex: "#EFEAE0",
      oklch: "oklch(0.9372 0.0135 85.4)",
      role: "Alternate section background for vertical rhythm",
    },
    stone: {
      token: "--stone",
      hex: "#DFD8CA",
      oklch: "oklch(0.8812 0.0195 82.8)",
      role: "1px dividers, hover card borders, tags, input backgrounds, marquee band",
    },
    ink: {
      token: "--ink",
      hex: "#1E1B17",
      oklch: "oklch(0.2235 0.009 73.1)",
      role: "Primary text, headings, secondary button hover fill, footer background",
    },
    olive: {
      token: "--olive",
      hex: "#3D4A3A",
      oklch: "oklch(0.391 0.032 138.2)",
      role: "Primary filled CTA buttons, active navigation, focus rings",
    },
    brass: {
      token: "--brass",
      hex: "#A8895C",
      oklch: "oklch(0.642 0.068 78.6)",
      role: "Micro-accent only — 1px rules, coordinates, hover underlines, tags, cursor ring",
    },
  },
  typography: {
    families: {
      display: '"Fraunces", Georgia, serif',
      body: '"Inter", system-ui, -apple-system, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, monospace',
    },
    scaleDesktopPx: [96, 64, 48, 32, 24, 17, 14, 12] as const,
    scaleMobilePx: [48, 36, 28, 22, 17, 14] as const,
    tracking: {
      display: "-0.02em",
      body: "0em",
      mono: "0.08em",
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
