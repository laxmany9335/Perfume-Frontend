import { SURVEY_STEPS } from "../data/seed.js";
import type { Territory } from "../types.js";
import { ApiError } from "./http.js";

export function recommendTerritory(
  selectedOptionIds: string[],
  territories: Territory[],
): Territory | null {
  if (selectedOptionIds.length !== SURVEY_STEPS.length) {
    throw new ApiError(
      400,
      `Expected ${SURVEY_STEPS.length} survey answers`,
      "invalid_survey_answers",
    );
  }

  SURVEY_STEPS.forEach((step, index) => {
    const option = step.options.find((candidate) => candidate.id === selectedOptionIds[index]);
    if (!option) {
      throw new ApiError(
        400,
        `Invalid answer for survey step ${index + 1}`,
        "invalid_survey_answer",
      );
    }
  });

  if (territories.length === 0) return null;

  const scores: Record<string, number> = {};
  for (const territory of territories) {
    scores[territory.slug] = 0;
  }

  for (const step of SURVEY_STEPS) {
    for (const option of step.options) {
      if (!selectedOptionIds.includes(option.id)) continue;
      for (const [slug, weight] of Object.entries(option.weights)) {
        scores[slug] = (scores[slug] ?? 0) + weight;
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
