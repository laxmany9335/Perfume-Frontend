import { useMemo } from "react";
import { motion } from "framer-motion";
import { generateDividerPath, generateTopoContours } from "@/lib/topo";
import { EASE_EDITORIAL } from "@/lib/motion";

/**
 * Full-viewport Hero topographic contour SVG field with slow 60s continuous drift.
 */
export function HeroTopoField({ seed = 1852 }: { seed?: number }) {
  const primary = useMemo(() => generateTopoContours(seed, 1440, 900, 11), [seed]);
  const secondary = useMemo(() => generateTopoContours(seed + 77, 1440, 900, 8), [seed]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="animate-topo-drift size-full"
        fill="none"
      >
        {primary.contours.map((contour, idx) => (
          <path
            key={contour.id}
            d={contour.d}
            stroke={contour.isMajor ? "var(--brass)" : "var(--stone)"}
            strokeOpacity={contour.isMajor ? 0.36 : 0.72}
            strokeWidth={contour.isMajor ? 1.15 : 0.85}
            strokeDasharray={idx % 4 === 0 ? "4 6" : undefined}
          />
        ))}
        {secondary.contours.map((contour) => (
          <path
            key={`sec-${contour.id}`}
            d={contour.d}
            transform="translate(260, -140)"
            stroke="var(--stone)"
            strokeOpacity={0.58}
            strokeWidth={0.8}
          />
        ))}
        <line
          x1={primary.peakX - 10}
          y1={primary.peakY}
          x2={primary.peakX + 10}
          y2={primary.peakY}
          stroke="var(--brass)"
          strokeOpacity={0.5}
          strokeWidth={1}
        />
        <line
          x1={primary.peakX}
          y1={primary.peakY - 10}
          x2={primary.peakX}
          y2={primary.peakY + 10}
          stroke="var(--brass)"
          strokeOpacity={0.5}
          strokeWidth={1}
        />
      </svg>
    </div>
  );
}

/**
 * Deterministic per-fragrance topographic mini-map.
 * On hover (`isHovered`), contour lines shift subtly over 400ms.
 */
export function TopoMiniMap({
  topoSeed,
  isHovered = false,
  coordinates,
  className = "h-20 w-full",
}: {
  topoSeed: number;
  isHovered?: boolean;
  coordinates?: string;
  className?: string;
}) {
  const data = useMemo(() => generateTopoContours(topoSeed, 320, 120, 6), [topoSeed]);

  return (
    <div className={`relative overflow-hidden border-y border-stone bg-canvas/70 ${className}`}>
      <svg
        viewBox="0 0 320 120"
        preserveAspectRatio="xMidYMid slice"
        className="size-full"
        fill="none"
        aria-hidden="true"
      >
        {data.contours.map((contour) => (
          <motion.path
            key={contour.id}
            d={contour.d}
            stroke={contour.isMajor ? "var(--brass)" : "var(--ink)"}
            strokeOpacity={contour.isMajor ? 0.65 : 0.22}
            strokeWidth={contour.isMajor ? 1.05 : 0.75}
            animate={isHovered ? { x: contour.shiftX, y: contour.shiftY } : { x: 0, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
          />
        ))}
        <circle cx={data.peakX} cy={data.peakY} r="2" fill="var(--brass)" />
      </svg>
      {coordinates && (
        <span className="mono-label pointer-events-none absolute bottom-1.5 right-2.5 text-[10px] text-ink/60">
          {coordinates}
        </span>
      )}
    </div>
  );
}

/**
 * Single topographic contour rule that draws on scroll via pathLength / stroke-dashoffset.
 */
export function ContourDivider({ seed = 42 }: { seed?: number }) {
  const path = useMemo(() => generateDividerPath(seed, 1280, 28), [seed]);

  return (
    <div aria-hidden="true" className="editorial-container py-2">
      <svg viewBox="0 0 1280 28" preserveAspectRatio="none" className="h-7 w-full" fill="none">
        <motion.path
          d={path}
          stroke="var(--brass)"
          strokeOpacity={0.55}
          strokeWidth={1}
          initial={{ pathLength: 0, opacity: 0.25 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.9, ease: EASE_EDITORIAL }}
        />
      </svg>
    </div>
  );
}

/**
 * Compass + topographic contour illustration for the Find Your Terrain CTA section.
 */
export function SurveyCompassTopo() {
  const data = useMemo(() => generateTopoContours(731, 440, 360, 8), []);

  return (
    <div className="relative border border-stone bg-canvas-alt p-6 md:p-10">
      <svg
        viewBox="0 0 440 360"
        className="h-auto w-full"
        fill="none"
        role="img"
        aria-label="Topographic elevation contours overlaid with cartographic compass bearings"
      >
        {data.contours.map((contour) => (
          <motion.path
            key={contour.id}
            d={contour.d}
            stroke={contour.isMajor ? "var(--brass)" : "var(--ink)"}
            strokeOpacity={contour.isMajor ? 0.65 : 0.18}
            strokeWidth={contour.isMajor ? 1.1 : 0.8}
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.1, ease: EASE_EDITORIAL }}
          />
        ))}
        {/* Cartographic compass reticle */}
        <circle
          cx="220"
          cy="180"
          r="96"
          stroke="var(--ink)"
          strokeOpacity={0.35}
          strokeWidth={0.9}
        />
        <circle
          cx="220"
          cy="180"
          r="64"
          stroke="var(--brass)"
          strokeOpacity={0.55}
          strokeWidth={0.8}
          strokeDasharray="3 5"
        />
        <line
          x1="220"
          y1="62"
          x2="220"
          y2="298"
          stroke="var(--ink)"
          strokeOpacity={0.35}
          strokeWidth={0.8}
        />
        <line
          x1="102"
          y1="180"
          x2="338"
          y2="180"
          stroke="var(--ink)"
          strokeOpacity={0.35}
          strokeWidth={0.8}
        />
        <polygon points="220,104 226,180 220,170 214,180" fill="var(--olive)" />
        <polygon
          points="220,256 226,180 220,190 214,180"
          fill="var(--stone)"
          stroke="var(--ink)"
          strokeWidth={0.7}
        />
        <circle cx="220" cy="180" r="4" fill="var(--brass)" />
        <text
          x="220"
          y="52"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="2"
        >
          N
        </text>
        <text
          x="220"
          y="316"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="2"
        >
          S
        </text>
        <text
          x="352"
          y="184"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="2"
        >
          E
        </text>
        <text
          x="88"
          y="184"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="2"
        >
          W
        </text>
      </svg>
      <div className="mt-4 flex items-center justify-between border-t border-stone pt-3">
        <span className="mono-label text-ink/60">SURVEY INSTRUMENT 04</span>
        <span className="mono-label text-brass">18.5204° N · 73.8567° E</span>
      </div>
    </div>
  );
}

/**
 * Brass seal illustration for Order Confirmation.
 */
export function BrassOrderSeal({ orderNumber }: { orderNumber: string }) {
  const data = useMemo(() => generateTopoContours(909, 140, 140, 4), []);

  return (
    <svg
      viewBox="0 0 140 140"
      className="mx-auto size-32"
      fill="none"
      role="img"
      aria-label={`Brass confirmation seal for order ${orderNumber}`}
    >
      <circle cx="70" cy="70" r="66" stroke="var(--brass)" strokeWidth={1.2} />
      <circle
        cx="70"
        cy="70"
        r="58"
        stroke="var(--brass)"
        strokeOpacity={0.55}
        strokeWidth={0.8}
        strokeDasharray="2 4"
      />
      <g opacity={0.45}>
        {data.contours.map((contour) => (
          <path key={contour.id} d={contour.d} stroke="var(--brass)" strokeWidth={0.75} />
        ))}
      </g>
      <text
        x="70"
        y="64"
        textAnchor="middle"
        fill="var(--ink)"
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.6"
      >
        VERIFIED
      </text>
      <text
        x="70"
        y="80"
        textAnchor="middle"
        fill="var(--brass)"
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.2"
      >
        {orderNumber}
      </text>
    </svg>
  );
}
