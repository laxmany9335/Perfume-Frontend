import type { Review, ReviewSummary } from "../types.js";

export function summarizeReviews(reviews: Review[]): ReviewSummary {
  const distribution: ReviewSummary["distribution"] = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
  };

  let total = 0;
  for (const review of reviews) {
    const rating = Math.min(5, Math.max(1, Math.round(review.rating)));
    const bucket = String(rating) as keyof ReviewSummary["distribution"];
    distribution[bucket] += 1;
    total += rating;
  }

  return {
    averageRating: reviews.length === 0 ? 0 : Math.round((total / reviews.length) * 10) / 10,
    totalReviews: reviews.length,
    distribution,
  };
}
