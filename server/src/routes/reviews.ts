import { randomUUID } from "node:crypto";
import { Router } from "express";
import { recordAnalyticsEvent } from "../lib/analytics.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { summarizeReviews } from "../lib/reviews.js";
import { store } from "../lib/store.js";
import { reviewCreateSchema, reviewQuerySchema, reviewUpdateSchema } from "../lib/validation.js";
import { optionalAuth, requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { reviewLimiter } from "../middleware/rateLimit.js";
import type { Order, Review, ReviewList } from "../types.js";

export const reviewsRouter = Router();

const EDIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function findDeliveredOrder(userId: string, productSlug: string): Order | undefined {
  return store
    .ordersForUser(userId)
    .filter((order) => order.status === "Delivered")
    .filter((order) => order.items.some((item) => item.slug === productSlug))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

function buildReviewList(
  slug: string,
  query: ReturnType<typeof reviewQuerySchema.parse>,
): ReviewList {
  const approved = store.listPublicReviews(slug);
  const summary = summarizeReviews(approved);
  const sorted = [...approved];
  if (query.sort === "highest") {
    sorted.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
  } else if (query.sort === "lowest") {
    sorted.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
  } else if (query.sort === "helpful") {
    sorted.sort(
      (a, b) =>
        (b.helpfulUserIds?.length ?? 0) - (a.helpfulUserIds?.length ?? 0) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  } else {
    sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.pageSize;
  return {
    reviews: sorted.slice(start, start + query.pageSize),
    summary,
    page,
    pageSize: query.pageSize,
    total,
    totalPages,
    sort: query.sort,
  };
}

reviewsRouter.get(
  "/products/:slug/reviews",
  optionalAuth,
  asyncHandler((req, res) => {
    const slug = req.params.slug ?? "";
    const product = store.findProductBySlug(slug);
    if (!product || product.is_active === false) {
      throw notFound(`No product with slug "${slug}"`);
    }
    const query = reviewQuerySchema.parse(req.query);
    const list = buildReviewList(slug, query);

    const authUser = (req as AuthedRequest).authUser;
    let myReview: Review | null = null;
    let canReview = false;
    let deliveredOrder: Order | undefined;
    if (authUser) {
      myReview = store.findReviewByUserAndProduct(authUser.id, slug) ?? null;
      deliveredOrder = findDeliveredOrder(authUser.id, slug);
      canReview = Boolean(deliveredOrder) && !myReview;
    }

    res.json({
      ...list,
      myReview,
      canReview,
      canReviewOrderNumber: deliveredOrder?.orderNumber ?? null,
    });
  }),
);

reviewsRouter.post(
  "/products/:slug/reviews",
  reviewLimiter,
  requireAuth,
  asyncHandler((req, res) => {
    const slug = req.params.slug ?? "";
    const product = store.findProductBySlug(slug);
    if (!product || product.is_active === false) {
      throw notFound(`No product with slug "${slug}"`);
    }

    const authUser = (req as AuthedRequest).authUser!;
    const account = store.findUserById(authUser.id);
    if (!account) throw new ApiError(401, "Account not found", "unauthorized");

    const deliveredOrder = findDeliveredOrder(authUser.id, slug);
    if (!deliveredOrder) {
      throw new ApiError(
        403,
        "Reviews are open to verified buyers. This product has not been delivered on your account yet.",
        "verified_purchase_required",
      );
    }

    if (store.findReviewByUserAndProduct(authUser.id, slug)) {
      throw new ApiError(
        409,
        "You have already reviewed this fragrance. You can edit your review for 7 days.",
        "review_exists",
      );
    }

    const data = reviewCreateSchema.parse(req.body);
    const now = new Date().toISOString();
    const review: Review = {
      id: randomUUID(),
      productSlug: slug,
      productId: product.id,
      orderId: deliveredOrder.id,
      userId: account.id,
      authorName: account.fullName || "Verified buyer",
      email: account.email.toLowerCase(),
      rating: data.rating,
      title: data.title,
      body: (data.body ?? data.comment ?? "").trim(),
      images: data.images,
      isVerified: true,
      status: "pending",
      helpfulUserIds: [],
      createdAt: now,
      updatedAt: now,
    };

    store.addReview(review);
    recordAnalyticsEvent({
      eventType: "review_submitted",
      userId: account.id,
      productSlug: slug,
      metadata: { rating: review.rating },
    });

    res.status(201).json({
      review,
      message: "Thanks! Your review is awaiting moderation.",
      summary: summarizeReviews(store.listPublicReviews(slug)),
    });
  }),
);

reviewsRouter.patch(
  "/reviews/:id",
  requireAuth,
  asyncHandler((req, res) => {
    const id = req.params.id ?? "";
    const authUser = (req as AuthedRequest).authUser!;
    const review = store.findReviewById(id);
    if (!review) throw notFound("Review not found");
    if (review.userId !== authUser.id && authUser.role !== "admin") {
      throw new ApiError(403, "You can only edit your own review", "forbidden");
    }
    const age = Date.now() - new Date(review.createdAt).getTime();
    if (authUser.role !== "admin" && age > EDIT_WINDOW_MS) {
      throw new ApiError(403, "The 7-day review editing window has closed", "edit_window_closed");
    }

    const data = reviewUpdateSchema.parse(req.body);
    const updated: Review = {
      ...review,
      ...(data.rating !== undefined ? { rating: data.rating } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.body !== undefined || data.comment !== undefined
        ? { body: (data.body ?? data.comment ?? "").trim() }
        : {}),
      ...(data.images !== undefined ? { images: data.images } : {}),
      status: authUser.role === "admin" ? (review.status ?? "approved") : "pending",
      updatedAt: new Date().toISOString(),
    };
    store.updateReview(updated);
    res.json({
      review: updated,
      message:
        authUser.role === "admin" ? "Review updated." : "Review updated and sent for moderation.",
    });
  }),
);

reviewsRouter.post(
  "/reviews/:id/helpful",
  requireAuth,
  asyncHandler((req, res) => {
    const id = req.params.id ?? "";
    const authUser = (req as AuthedRequest).authUser!;
    const review = store.findReviewById(id);
    if (!review) throw notFound("Review not found");
    if ((review.status ?? "approved") !== "approved") {
      throw new ApiError(404, "Review not found", "not_found");
    }
    const helpful = new Set(review.helpfulUserIds ?? []);
    if (helpful.has(authUser.id)) {
      helpful.delete(authUser.id);
    } else {
      helpful.add(authUser.id);
    }
    const updated = store.updateReview({ ...review, helpfulUserIds: [...helpful] });
    res.json({
      helpfulCount: updated.helpfulUserIds?.length ?? 0,
      marked: helpful.has(authUser.id),
    });
  }),
);
