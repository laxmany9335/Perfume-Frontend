import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import type { NoteStratumItem, Territory } from "@/lib/catalog";
import { EASE_EDITORIAL, EDITORIAL_VIEWPORT } from "@/lib/motion";

interface StratumRow {
  key: "top" | "heart" | "base";
  label: string;
  elevation: string;
  bgClass: string;
  notes: NoteStratumItem[];
}

function BottleSilhouetteSvg() {
  return (
    <svg
      viewBox="0 0 180 280"
      className="mx-auto h-52 w-auto md:h-64"
      fill="none"
      role="img"
      aria-label="Architectural flacon silhouette overlaid on fragrance elevation strata"
    >
      {/* Cap */}
      <rect
        x="64"
        y="18"
        width="52"
        height="50"
        stroke="var(--ink)"
        strokeWidth="1.2"
        fill="var(--ink)"
      />
      {/* Neck collar */}
      <rect
        x="74"
        y="68"
        width="32"
        height="14"
        stroke="var(--ink)"
        strokeWidth="1.1"
        fill="var(--canvas)"
      />
      {/* Shoulder & body */}
      <path
        d="M42 96 L74 82 L106 82 L138 96 L138 258 L42 258 Z"
        stroke="var(--ink)"
        strokeWidth="1.2"
        fill="var(--canvas)"
        fillOpacity="0.92"
      />
      {/* Label frame */}
      <rect
        x="54"
        y="122"
        width="72"
        height="96"
        stroke="var(--brass)"
        strokeWidth="1"
        fill="var(--canvas-alt)"
      />
      <line x1="64" y1="146" x2="116" y2="146" stroke="var(--brass)" strokeWidth="0.8" />
      <line x1="64" y1="194" x2="116" y2="194" stroke="var(--stone)" strokeWidth="0.8" />
      <text
        x="90"
        y="168"
        textAnchor="middle"
        fill="var(--ink)"
        fontSize="8"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.4"
      >
        EXTRAIT
      </text>
      <text
        x="90"
        y="182"
        textAnchor="middle"
        fill="var(--brass)"
        fontSize="7"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1.2"
      >
        STRATA
      </text>
      {/* Thick glass base line */}
      <line x1="42" y1="240" x2="138" y2="240" stroke="var(--stone)" strokeWidth="1" />
    </svg>
  );
}

/**
 * Homepage Section 3 — Scroll-driven sticky Note Terrain.
 * As the reader scrolls, Top / Heart / Base geological strata animate 0 -> full height.
 */
export function NoteTerrainSection({ territory }: { territory: Territory }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const topScale = useTransform(scrollYProgress, [0.05, 0.34], [0, 1]);
  const heartScale = useTransform(scrollYProgress, [0.32, 0.64], [0, 1]);
  const baseScale = useTransform(scrollYProgress, [0.6, 0.92], [0, 1]);

  const strata: Array<StratumRow & { progress: typeof topScale }> = [
    {
      key: "top",
      label: "Top Stratum · Atmosphere",
      elevation: "0 – 25 MIN",
      bgClass: "bg-canvas",
      notes: territory.top_notes,
      progress: topScale,
    },
    {
      key: "heart",
      label: "Heart Stratum · Canopy",
      elevation: "25 MIN – 4 HRS",
      bgClass: "bg-canvas-alt",
      notes: territory.heart_notes,
      progress: heartScale,
    },
    {
      key: "base",
      label: "Base Stratum · Bedrock",
      elevation: "4 – 14 HRS",
      bgClass: "bg-stone",
      notes: territory.base_notes,
      progress: baseScale,
    },
  ];

  return (
    <section
      ref={containerRef}
      aria-labelledby="note-terrain-heading"
      className="relative bg-canvas lg:min-h-[210vh]"
    >
      <div className="editorial-section lg:sticky lg:top-[var(--header-h)] lg:flex lg:min-h-[calc(100svh-var(--header-h))] lg:items-center">
        <div className="editorial-container">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="mono-label text-brass">Section 03 · Note Terrain</p>
              <h2
                id="note-terrain-heading"
                className="mt-4 font-display text-[36px] leading-[1.08] text-ink lg:text-[48px]"
              >
                Geological strata of {territory.name}.
              </h2>
              <p className="mt-5 max-w-md text-[17px] leading-[1.6] text-ink/70">
                Scroll to descend from volatile atmosphere to bedrock resin. Every composition is
                weighted like an elevation cross-section.
              </p>
              <div className="mt-8 flex items-center gap-6">
                <Link
                  to="/atlas/$slug"
                  params={{ slug: territory.slug }}
                  className="brass-underline-link mono-label"
                >
                  Inspect {territory.name} →
                </Link>
                <span className="mono-label text-ink/55">{territory.concentration}</span>
              </div>
            </div>

            <div className="relative lg:col-span-7">
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                <div className="flex flex-col items-center justify-center md:col-span-4">
                  <BottleSilhouetteSvg />
                  <span className="mono-label mt-3 text-brass">{territory.elevation_range}</span>
                </div>

                <div className="space-y-4 md:col-span-8">
                  {strata.map((band) => (
                    <div key={band.key} className="border border-stone bg-canvas">
                      <div className="flex items-center justify-between border-b border-stone px-5 py-3">
                        <span className="mono-label text-ink">{band.label}</span>
                        <span className="mono-label text-brass">{band.elevation}</span>
                      </div>
                      {/* Desktop scroll-driven reveal; always visible on narrow screens */}
                      <motion.div
                        style={{ scaleY: band.progress, transformOrigin: "top center" }}
                        className={`hidden overflow-hidden lg:block ${band.bgClass}`}
                      >
                        <StrataNotesList notes={band.notes} />
                      </motion.div>
                      <div className={`lg:hidden ${band.bgClass}`}>
                        <StrataNotesList notes={band.notes} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StrataNotesList({ notes }: { notes: NoteStratumItem[] }) {
  return (
    <ul className="divide-y divide-stone/70 px-5 py-2">
      {notes.map((note) => (
        <li key={note.name} className="flex items-center justify-between gap-4 py-2.5">
          <div>
            <span className="mono-label text-[12px] text-ink">{note.name}</span>
            <span className="mono-label ml-3 text-[10px] text-ink/55">{note.origin}</span>
          </div>
          <span className="mono-label text-[12px] text-brass">{note.percentage}%</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Scroll-revealed strata section for the Territory Detail (PDP) page.
 */
export function TerritoryStrataReveal({ territory }: { territory: Territory }) {
  const strata: StratumRow[] = [
    {
      key: "top",
      label: "01 · Top Stratum",
      elevation: "0 – 25 MIN",
      bgClass: "bg-canvas",
      notes: territory.top_notes,
    },
    {
      key: "heart",
      label: "02 · Heart Stratum",
      elevation: "25 MIN – 4 HRS",
      bgClass: "bg-canvas-alt",
      notes: territory.heart_notes,
    },
    {
      key: "base",
      label: "03 · Base Stratum",
      elevation: "4 – 14 HRS",
      bgClass: "bg-stone",
      notes: territory.base_notes,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {strata.map((band, index) => (
        <motion.div
          key={band.key}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={EDITORIAL_VIEWPORT}
          transition={{ duration: 0.6, delay: index * 0.08, ease: EASE_EDITORIAL }}
          className={`border border-stone ${band.bgClass}`}
        >
          <div className="flex items-center justify-between border-b border-stone px-5 py-4">
            <span className="mono-label text-ink">{band.label}</span>
            <span className="mono-label text-brass">{band.elevation}</span>
          </div>
          <StrataNotesList notes={band.notes} />
        </motion.div>
      ))}
    </div>
  );
}
