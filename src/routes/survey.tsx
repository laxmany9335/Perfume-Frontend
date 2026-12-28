import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  formatPrice,
  recommendTerritory,
  surveyStepsQueryOptions,
  territoriesQueryOptions,
} from "@/lib/catalog";
import { useSiteContent } from "@/lib/content";
import { EASE_EDITORIAL, pageTransitionVariants } from "@/lib/motion";
import { useCartStore } from "@/store/cart";
import { EditorialButton, EditorialImage, EditorialTag } from "@/components/EditorialPrimitives";
import { TopoMiniMap } from "@/components/TopoMap";

export const Route = createFileRoute("/survey")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(territoriesQueryOptions()),
      context.queryClient.ensureQueryData(surveyStepsQueryOptions()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Find Your Scent — OGOFF Fragrance" },
      {
        name: "description",
        content:
          "Answer three quick questions about the scents you like and find your best-match OGOFF extrait de parfum.",
      },
      { property: "og:title", content: "Find Your Scent — OGOFF Fragrance" },
      {
        property: "og:description",
        content:
          "Answer three quick questions about the scents you like and find your best-match OGOFF extrait de parfum.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SurveyPage,
});

function SurveyPage() {
  const { data: territories } = useSuspenseQuery(territoriesQueryOptions());
  const { data: survey } = useSuspenseQuery(surveyStepsQueryOptions());
  const content = useSiteContent();
  const commerce = content.commerce;
  const steps = survey.steps;
  const addItem = useCartStore((s) => s.addItem);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);

  const completed = stepIndex >= steps.length;
  const currentStep = steps[stepIndex];
  const recommended = completed ? recommendTerritory(answers, territories, steps) : null;
  const totalLabel = String(steps.length).padStart(2, "0");

  function handleChoose(optionId: string) {
    const nextAnswers = [...answers.slice(0, stepIndex), optionId];
    setAnswers(nextAnswers);
    setStepIndex((prev) => prev + 1);
  }

  function handleBack() {
    if (stepIndex === 0) return;
    setStepIndex((prev) => prev - 1);
  }

  function handleReset() {
    setAnswers([]);
    setStepIndex(0);
  }

  function handleAddDiscoverySet() {
    addItem({
      slug: commerce.discoverySetSku,
      name: commerce.discoverySetName,
      terrainType: commerce.discoverySetTerrainLabel,
      size: "5x5ml",
      sizeLabel: commerce.discoverySetSizeLabel,
      unitPriceCents: commerce.discoverySetPriceCents,
      imageKey: recommended?.image_key ?? "deccan-cedar",
      imageUrl: recommended?.image_url,
    });
  }

  function handleAddBottle() {
    if (!recommended) return;
    addItem({
      slug: recommended.slug,
      name: recommended.name,
      terrainType: recommended.terrain_type,
      size: "50ml",
      sizeLabel: "50 ml extrait",
      unitPriceCents: recommended.price_50ml_cents,
      imageKey: recommended.image_key,
      imageUrl: recommended.image_url,
    });
  }

  return (
    <motion.div
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="editorial-section min-h-[calc(100svh-4rem)] bg-canvas"
    >
      <div className="editorial-container max-w-4xl">
        <div className="flex items-center justify-between border-b border-stone pb-5">
          <p className="mono-label text-brass">Scent Finder</p>
          <span className="mono-label text-ink">
            {completed
              ? `RESULT · ${totalLabel} / ${totalLabel}`
              : `STEP ${currentStep?.stepNumber ?? "01"} / ${totalLabel}`}
          </span>
        </div>

        {/* Brass progress rule */}
        <div className="h-px w-full bg-stone" aria-hidden="true">
          <motion.div
            className="h-full bg-brass"
            animate={{
              width: `${Math.min(100, ((completed ? steps.length : stepIndex + 1) / Math.max(1, steps.length)) * 100)}%`,
            }}
            transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
          />
        </div>

        <AnimatePresence mode="wait">
          {!completed && currentStep ? (
            <motion.div
              key={currentStep.stepNumber}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
              className="mt-12"
            >
              <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">
                {currentStep.prompt}
              </h1>
              <p className="mt-3 text-[17px] text-ink/70">{currentStep.subtitle}</p>

              <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
                {currentStep.options.map((option, idx) => {
                  const selected = answers[stepIndex] === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleChoose(option.id)}
                      className={`group flex flex-col justify-between border p-6 text-left transition-colors duration-200 ${
                        selected
                          ? "border-olive bg-canvas-alt"
                          : "border-stone bg-canvas-alt/60 hover:border-ink"
                      }`}
                    >
                      <span className="mono-label text-brass">0{idx + 1}</span>
                      <p className="mt-4 font-display text-[24px] leading-snug text-ink">
                        {option.label}
                      </p>
                      <p className="mt-2 text-[14px] text-ink/65">{option.detail}</p>
                    </button>
                  );
                })}
              </div>

              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="brass-underline-link mono-label mt-10"
                >
                  ← Previous question
                </button>
              )}
            </motion.div>
          ) : recommended ? (
            <motion.div
              key="survey-result"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
              className="mt-12"
            >
              <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <EditorialImage
                    imageKey={recommended.image_key}
                    imageUrl={recommended.image_url}
                    alt={`${recommended.name} extrait bottle`}
                    aspectClass="aspect-[4/5]"
                  />
                  <TopoMiniMap
                    topoSeed={recommended.topo_seed}
                    coordinates={recommended.coordinates}
                    isHovered
                    className="h-24 w-full"
                  />
                </div>

                <div className="lg:col-span-7">
                  <EditorialTag>Best match · {recommended.terrain_type}</EditorialTag>
                  <h1 className="mt-4 font-display text-[28px] leading-tight text-ink lg:text-[36px]">
                    {recommended.name}
                  </h1>
                  <p className="mt-4 text-[17px] leading-[1.6] text-ink/75">{recommended.story}</p>

                  <div className="mt-6 border-y border-stone py-4">
                    <p className="mono-label text-brass">Key notes</p>
                    <p className="mono-label mt-2 text-ink">
                      {[
                        ...recommended.top_notes.slice(0, 1),
                        ...recommended.heart_notes.slice(0, 1),
                        ...recommended.base_notes.slice(0, 1),
                      ]
                        .map((n) => `${n.name} (${n.percentage}%)`)
                        .join(" · ")}
                    </p>
                  </div>

                  <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <EditorialButton onClick={handleAddBottle}>
                      Add {recommended.name} · {formatPrice(recommended.price_50ml_cents)}
                    </EditorialButton>
                    <button
                      type="button"
                      onClick={handleAddDiscoverySet}
                      className="inline-flex h-12 items-center justify-center rounded-md border border-ink px-8 font-mono text-[12px] uppercase tracking-[0.08em] text-ink transition-colors duration-200 hover:bg-ink hover:text-canvas"
                    >
                      Add Discovery Set · {formatPrice(commerce.discoverySetPriceCents)}
                    </button>
                  </div>

                  <Link
                    to="/atlas/$slug"
                    params={{ slug: recommended.slug }}
                    className="brass-underline-link mono-label mt-5 inline-flex"
                  >
                    View {recommended.name} →
                  </Link>

                  <p className="mt-5 text-[14px] leading-relaxed text-ink/65">
                    {commerce.discoverySetDescription}
                  </p>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="brass-underline-link mono-label mt-8"
                  >
                    Retake the survey
                  </button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
