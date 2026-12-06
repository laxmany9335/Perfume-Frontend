import { Router } from "express";
import { SURVEY_STEPS, TERRITORIES } from "../data/seed.js";
import { ApiError, asyncHandler } from "../lib/http.js";
import { store } from "../lib/store.js";
import { recommendTerritory } from "../lib/survey.js";
import { surveyRecommendSchema } from "../lib/validation.js";

export const surveyRouter = Router();

surveyRouter.get("/survey", (_req, res) => {
  res.json({ totalSteps: SURVEY_STEPS.length, steps: SURVEY_STEPS });
});

surveyRouter.post(
  "/survey/recommend",
  asyncHandler((req, res) => {
    const { answers } = surveyRecommendSchema.parse(req.body);
    const ordered = [...TERRITORIES].sort((a, b) => a.sort_order - b.sort_order);
    const territory = recommendTerritory(answers, ordered);
    if (!territory) {
      throw new ApiError(404, "No territories available", "no_territories");
    }
    res.json({ territory });
  }),
);
