import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { deleteProductImage, uploadProductImage } from "../lib/cloudinary.js";
import { sendOrderStatusEmail } from "../lib/email.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { store } from "../lib/store.js";
import {
  orderStatusUpdateSchema,
  productCreateSchema,
  productImageUploadSchema,
  productUpdateSchema,
  reviewModerationSchema,
} from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";
import { uploadLimiter } from "../middleware/rateLimit.js";
import type { OrderStatusEvent, Territory } from "../types.js";

export const adminRouter = Router();

adminRouter.use("/admin", requireAdmin);

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || `product-${Date.now()}`;
}

adminRouter.get(
  "/admin/summary",
  asyncHandler((_req, res) => {
    const products = store.listProducts(true);
    const orders = store.listOrders();
    const reviews = store.listReviews();
    const revenueCents = orders
      .filter((order) => order.status !== "Cancelled")
      .reduce((sum, order) => sum + order.totalCents, 0);
    res.json({
      products: products.length,
      activeProducts: products.filter((product) => product.is_active !== false).length,
      orders: orders.length,
      openOrders: orders.filter(
        (order) => order.status !== "Delivered" && order.status !== "Cancelled",
      ).length,
      reviews: reviews.length,
      revenueCents,
    });
  }),
);

adminRouter.get(
  "/admin/products",
  asyncHandler((_req, res) => {
    res.json(store.listProducts(true));
  }),
);

adminRouter.post(
  "/admin/products",
  asyncHandler((req, res) => {
    const data = productCreateSchema.parse(req.body);
    const slug = data.slug ?? slugify(data.name);
    if (store.findProductBySlug(slug)) {
      throw new ApiError(409, `A product with slug "${slug}" already exists`, "slug_taken");
    }

    const product: Territory = {
      id: randomUUID(),
      slug,
      name: data.name,
      terrain_type: data.terrain_type,
      is_active: data.is_active,
      one_liner: data.one_liner,
      story: data.story,
      perfumer_note: data.perfumer_note,
      coordinates: data.coordinates,
      elevation_range: data.elevation_range,
      concentration: data.concentration,
      batch_number: data.batch_number,
      maceration_weeks: data.maceration_weeks,
      harvest_season: data.harvest_season,
      topo_seed: data.topo_seed,
      image_key: data.image_key,
      image_url: data.image_url || undefined,
      image_public_id: data.image_public_id || undefined,
      price_50ml_cents: data.price_50ml_cents,
      price_100ml_cents: data.price_100ml_cents,
      price_sample_cents: data.price_sample_cents,
      top_notes: data.top_notes,
      heart_notes: data.heart_notes,
      base_notes: data.base_notes,
      sort_order: data.sort_order,
    };

    store.addProduct(product);
    res.status(201).json(product);
  }),
);

adminRouter.patch(
  "/admin/products/:slug",
  asyncHandler((req, res) => {
    const slug = req.params.slug ?? "";
    const existing = store.findProductBySlug(slug);
    if (!existing) throw notFound(`No product with slug "${slug}"`);

    const patch = productUpdateSchema.parse(req.body);
    const nextSlug = patch.slug ?? existing.slug;
    if (nextSlug !== slug && store.findProductBySlug(nextSlug)) {
      throw new ApiError(409, `A product with slug "${nextSlug}" already exists`, "slug_taken");
    }

    const clearingImage = patch.image_url !== undefined && patch.image_url.trim().length === 0;
    let nextImagePublicId = existing.image_public_id;
    if (patch.image_public_id !== undefined) {
      nextImagePublicId = patch.image_public_id || undefined;
    } else if (
      clearingImage ||
      (patch.image_url !== undefined && patch.image_url !== existing.image_url)
    ) {
      nextImagePublicId = undefined;
    }

    const updated: Territory = {
      ...existing,
      ...patch,
      id: existing.id,
      slug: nextSlug,
      image_url: patch.image_url !== undefined ? patch.image_url || undefined : existing.image_url,
      image_public_id: nextImagePublicId,
    };
    store.updateProduct(slug, updated);

    if (existing.image_public_id && existing.image_public_id !== nextImagePublicId) {
      void deleteProductImage(existing.image_public_id).catch((error) => {
        console.error(`[cloudinary] Could not delete ${existing.image_public_id}`, error);
      });
    }

    res.json(updated);
  }),
);

adminRouter.post(
  "/admin/uploads/product-image",
  uploadLimiter,
  express.json({ limit: "16mb" }),
  asyncHandler(async (req, res) => {
    const { dataUrl } = productImageUploadSchema.parse(req.body);
    const image = await uploadProductImage(dataUrl);
    res.status(201).json(image);
  }),
);

adminRouter.delete(
  "/admin/products/:slug",
  asyncHandler((req, res) => {
    const slug = req.params.slug ?? "";
    const product = store.findProductBySlug(slug);
    if (!product) throw notFound(`No product with slug "${slug}"`);

    store.deleteProduct(slug);

    if (product.image_public_id) {
      void deleteProductImage(product.image_public_id).catch((error) => {
        console.error(`[cloudinary] Could not delete ${product.image_public_id}`, error);
      });
    }

    res.json({ deleted: true });
  }),
);

adminRouter.get(
  "/admin/orders",
  asyncHandler((_req, res) => {
    res.json(
      store.listOrders().map((order) => ({
        ...order,
        statusHistory:
          Array.isArray(order.statusHistory) && order.statusHistory.length > 0
            ? order.statusHistory
            : [{ status: order.status, at: order.createdAt, note: "Order received" }],
      })),
    );
  }),
);

adminRouter.patch(
  "/admin/orders/:orderNumber",
  asyncHandler((req, res) => {
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");

    const data = orderStatusUpdateSchema.parse(req.body);
    const at = new Date().toISOString();
    const history: OrderStatusEvent[] = Array.isArray(order.statusHistory)
      ? order.statusHistory
      : [{ status: order.status, at: order.createdAt, note: "Order received" }];

    const statusChanged = order.status !== data.status;
    if (statusChanged) {
      order.status = data.status;
      history.push({
        status: data.status,
        at,
        note: data.note ?? `Status updated to ${data.status}`,
      });
    } else if (data.note) {
      history.push({ status: order.status, at, note: data.note });
    }

    order.statusHistory = history;
    if (data.trackingNumber !== undefined) {
      order.trackingNumber = data.trackingNumber || undefined;
    }
    if (data.carrier !== undefined) {
      order.carrier = data.carrier || undefined;
    }
    if (data.courierTrackingUrl !== undefined) {
      order.courierTrackingUrl = data.courierTrackingUrl || undefined;
    }
    if (data.estimatedDelivery !== undefined) {
      order.estimatedDelivery = data.estimatedDelivery || undefined;
    }
    order.updatedAt = at;

    store.updateOrder(order);

    if (statusChanged) {
      const note =
        data.note ??
        (order.trackingNumber
          ? `Tracking number ${order.trackingNumber}${order.carrier ? ` (${order.carrier})` : ""}`
          : `Status updated to ${order.status}`);
      void sendOrderStatusEmail(order, order.status, note).catch((error) => {
        console.error("[email] Could not send order status email", error);
      });
    }

    res.json(order);
  }),
);

adminRouter.get(
  "/admin/reviews",
  asyncHandler((_req, res) => {
    res.json(store.listReviews());
  }),
);

adminRouter.patch(
  "/admin/reviews/:id",
  asyncHandler((req, res) => {
    const id = req.params.id ?? "";
    const review = store.findReviewById(id);
    if (!review) throw notFound("Review not found");
    const data = reviewModerationSchema.parse(req.body);
    const updated = store.updateReview({
      ...review,
      status: data.status,
      adminNote: data.adminNote ?? review.adminNote,
      updatedAt: new Date().toISOString(),
    });
    res.json(updated);
  }),
);

adminRouter.delete(
  "/admin/reviews/:id",
  asyncHandler((req, res) => {
    const id = req.params.id ?? "";
    if (!store.deleteReview(id)) throw notFound("Review not found");
    res.json({ deleted: true });
  }),
);
