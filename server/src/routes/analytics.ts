import { randomUUID } from "node:crypto";
import { Router } from "express";
import { ApiError, asyncHandler } from "../lib/http.js";
import { store } from "../lib/store.js";
import { analyticsBatchSchema, analyticsRangeSchema } from "../lib/validation.js";
import { recordAnalyticsEvent } from "../lib/analytics.js";
import type { AnalyticsEvent, Order } from "../types.js";
import { optionalAuth, requireAdmin, type AuthedRequest } from "../middleware/auth.js";
import { analyticsLimiter } from "../middleware/rateLimit.js";
import { clientIp, deviceFromUserAgent, userAgent } from "../lib/request.js";

export const analyticsRouter = Router();

analyticsRouter.post(
  "/analytics/events",
  analyticsLimiter,
  optionalAuth,
  asyncHandler((req, res) => {
    const { events } = analyticsBatchSchema.parse(req.body);
    const authUser = (req as AuthedRequest).authUser;
    const ua = userAgent(req);
    const ip = clientIp(req);
    const device = deviceFromUserAgent(ua);
    const now = new Date().toISOString();

    const records: AnalyticsEvent[] = events.map((event) => ({
      id: randomUUID(),
      userId: authUser?.id ?? null,
      sessionId: event.sessionId || `anon-${randomUUID()}`,
      eventType: event.eventType,
      productSlug: event.productSlug,
      path: event.path,
      metadata: event.metadata,
      userAgent: ua,
      ip,
      device,
      referrer: event.referrer ?? req.headers.referer,
      createdAt: now,
    }));

    store.addAnalyticsEvents(records);
    res.status(202).json({ received: records.length });
  }),
);

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function parseReferrerHost(referrer?: string): string {
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host || "direct";
  } catch {
    return "direct";
  }
}

function rangeBounds(range: string, from?: string, to?: string): { from: Date; to: Date } {
  const now = new Date();
  const end = to ? new Date(to) : new Date(now.getTime());
  if (range === "custom") {
    if (!from) throw new ApiError(400, "Custom range requires a from date", "range_required");
    return { from: new Date(from), to: end };
  }
  const start = new Date(end);
  if (range === "today") {
    start.setUTCHours(0, 0, 0, 0);
  } else if (range === "7d") {
    start.setUTCDate(start.getUTCDate() - 7);
  } else if (range === "90d") {
    start.setUTCDate(start.getUTCDate() - 90);
  } else {
    start.setUTCDate(start.getUTCDate() - 30);
  }
  return { from: start, to: end };
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

function topEntries(
  map: Map<string, number>,
  limit: number,
): Array<{ name: string; count: number }> {
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

analyticsRouter.get(
  "/admin/analytics",
  requireAdmin,
  asyncHandler((req, res) => {
    const query = analyticsRangeSchema.parse(req.query);
    const { from, to } = rangeBounds(query.range, query.from, query.to);
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    const events = store.listAnalyticsEvents(fromIso, toIso);
    const allOrders = store.listOrders();
    const orders = allOrders.filter(
      (order) => order.createdAt >= fromIso && order.createdAt <= toIso,
    );
    const products = store.listProducts(true);
    const reviews = store.listReviews();

    // ---- Traffic ---------------------------------------------------------
    const pageViews = events.filter((event) => event.eventType === "page_view");
    const sessionIds = new Set(events.map((event) => event.sessionId));
    const pageViewSessions = new Set(pageViews.map((event) => event.sessionId));
    const eventsPerSession = countBy(events, (event) => event.sessionId);
    const bounced = [...eventsPerSession.values()].filter((count) => count <= 1).length;

    const sessionTimes = new Map<string, { first: number; last: number }>();
    for (const event of events) {
      const ts = new Date(event.createdAt).getTime();
      const existing = sessionTimes.get(event.sessionId);
      if (!existing) sessionTimes.set(event.sessionId, { first: ts, last: ts });
      else {
        existing.first = Math.min(existing.first, ts);
        existing.last = Math.max(existing.last, ts);
      }
    }
    const durations = [...sessionTimes.values()].map((entry) => entry.last - entry.first);
    const avgSessionDurationSeconds =
      durations.length > 0
        ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length / 1000)
        : 0;

    const realtimeCutoff = Date.now() - 5 * 60 * 1000;
    const realtimeSessions = new Set(
      events
        .filter((event) => new Date(event.createdAt).getTime() >= realtimeCutoff)
        .map((event) => event.sessionId),
    );

    const traffic = {
      pageViews: pageViews.length,
      uniqueVisitors: pageViewSessions.size,
      sessions: sessionIds.size,
      bounceRate: sessionIds.size > 0 ? Math.round((bounced / sessionIds.size) * 1000) / 10 : 0,
      avgSessionDurationSeconds,
      realtimeVisitors: realtimeSessions.size,
      devices: topEntries(
        countBy(events, (event) => event.device ?? "unknown"),
        6,
      ),
      sources: topEntries(
        countBy(events, (event) => parseReferrerHost(event.referrer)),
        6,
      ),
      topPaths: topEntries(
        countBy(pageViews, (event) => event.path ?? "/"),
        8,
      ),
    };

    // ---- Product love ----------------------------------------------------
    const purchaseQty = new Map<string, number>();
    for (const order of orders) {
      if (order.status === "Cancelled") continue;
      for (const item of order.items) {
        purchaseQty.set(item.slug, (purchaseQty.get(item.slug) ?? 0) + item.quantity);
      }
    }

    const viewsBySlug = countBy(
      events.filter((event) => event.eventType === "product_view" && event.productSlug),
      (event) => event.productSlug ?? "",
    );
    const wishlistBySlug = countBy(
      events.filter((event) => event.eventType === "wishlist_add" && event.productSlug),
      (event) => event.productSlug ?? "",
    );
    const cartBySlug = countBy(
      events.filter((event) => event.eventType === "add_to_cart" && event.productSlug),
      (event) => event.productSlug ?? "",
    );

    const ratingBySlug = new Map<string, { total: number; count: number }>();
    for (const review of reviews) {
      if ((review.status ?? "approved") !== "approved") continue;
      const entry = ratingBySlug.get(review.productSlug) ?? { total: 0, count: 0 };
      entry.total += review.rating;
      entry.count += 1;
      ratingBySlug.set(review.productSlug, entry);
    }

    const productLove = products.map((product) => {
      const views = viewsBySlug.get(product.slug) ?? 0;
      const wishlists = wishlistBySlug.get(product.slug) ?? 0;
      const cartAdds = cartBySlug.get(product.slug) ?? 0;
      const purchases = purchaseQty.get(product.slug) ?? 0;
      const rating = ratingBySlug.get(product.slug);
      const avgRating = rating && rating.count > 0 ? rating.total / rating.count : 0;
      const loveScore =
        wishlists * 3 + cartAdds * 2 + purchases * 5 + Math.round(avgRating * 2 * 10) / 10;
      return {
        slug: product.slug,
        name: product.name,
        views,
        wishlists,
        cartAdds,
        purchases,
        avgRating: Math.round(avgRating * 10) / 10,
        loveScore: Math.round(loveScore * 10) / 10,
        conversionRate: views > 0 ? Math.round((purchases / views) * 1000) / 10 : 0,
      };
    });

    const topLoved = [...productLove].sort((a, b) => b.loveScore - a.loveScore).slice(0, 10);
    const bestSellers = [...productLove]
      .filter((product) => product.purchases > 0)
      .sort((a, b) => b.purchases - a.purchases)
      .slice(0, 8);
    const lowConverting = [...productLove]
      .filter((product) => product.views >= 3 && product.purchases === 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, 8);

    const funnel = {
      views: new Set(
        events
          .filter((event) => event.eventType === "product_view")
          .map((event) => event.sessionId),
      ).size,
      cartAdds: new Set(
        events.filter((event) => event.eventType === "add_to_cart").map((event) => event.sessionId),
      ).size,
      checkouts: new Set(
        events
          .filter((event) => event.eventType === "checkout_start")
          .map((event) => event.sessionId),
      ).size,
      purchases: orders.filter((order) => order.status !== "Cancelled").length,
    };

    const rangeReviews = reviews.filter(
      (review) =>
        review.createdAt >= fromIso &&
        review.createdAt <= toIso &&
        (review.status ?? "approved") === "approved",
    );
    let positive = 0;
    let neutral = 0;
    let negative = 0;
    for (const review of rangeReviews) {
      if (review.rating >= 4) positive += 1;
      else if (review.rating === 3) neutral += 1;
      else negative += 1;
    }
    const reviewTotal = rangeReviews.length || 1;

    // ---- Customers & KPIs ------------------------------------------------
    const paidOrders = orders.filter((order) => order.status !== "Cancelled");
    const revenueCents = paidOrders.reduce((sum, order) => sum + order.totalCents, 0);
    const customerOrders = new Map<string, number>();
    for (const order of paidOrders) {
      const key = (order.userId ?? order.email).toLowerCase();
      customerOrders.set(key, (customerOrders.get(key) ?? 0) + 1);
    }
    const customers = customerOrders.size;
    const repeatCustomers = [...customerOrders.values()].filter((count) => count > 1).length;

    // First-order date across all history, to distinguish new vs returning in range.
    const firstOrderByCustomer = new Map<string, string>();
    for (const order of allOrders) {
      const key = (order.userId ?? order.email).toLowerCase();
      const existing = firstOrderByCustomer.get(key);
      if (!existing || order.createdAt < existing) firstOrderByCustomer.set(key, order.createdAt);
    }
    let newCustomers = 0;
    let returningCustomers = 0;
    for (const key of customerOrders.keys()) {
      const first = firstOrderByCustomer.get(key);
      if (first && first >= fromIso) newCustomers += 1;
      else returningCustomers += 1;
    }

    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
    const countOrdersSince = (since: number) =>
      allOrders.filter(
        (order) => order.status !== "Cancelled" && new Date(order.createdAt).getTime() >= since,
      ).length;

    const cartSessions = funnel.cartAdds;
    const cartAbandonmentRate =
      cartSessions > 0
        ? Math.max(
            0,
            Math.round((1 - Math.min(funnel.purchases, cartSessions) / cartSessions) * 1000) / 10,
          )
        : 0;

    const kpis = {
      revenueCents,
      orders: {
        today: countOrdersSince(startOfToday.getTime()),
        week: countOrdersSince(weekAgo),
        month: countOrdersSince(monthAgo),
        inRange: paidOrders.length,
      },
      newCustomers,
      returningCustomers,
      repeatPurchaseRate: customers > 0 ? Math.round((repeatCustomers / customers) * 1000) / 10 : 0,
      customerLifetimeValueCents: customers > 0 ? Math.round(revenueCents / customers) : 0,
      averageOrderValueCents:
        paidOrders.length > 0 ? Math.round(revenueCents / paidOrders.length) : 0,
      cartAbandonmentRate,
    };

    // ---- Daily series ----------------------------------------------------
    const seriesMap = new Map<
      string,
      {
        date: string;
        pageViews: number;
        sessions: Set<string>;
        orders: number;
        revenueCents: number;
      }
    >();
    const ensureDay = (key: string) => {
      let entry = seriesMap.get(key);
      if (!entry) {
        entry = { date: key, pageViews: 0, sessions: new Set(), orders: 0, revenueCents: 0 };
        seriesMap.set(key, entry);
      }
      return entry;
    };
    for (const event of events) {
      const entry = ensureDay(dayKey(event.createdAt));
      entry.sessions.add(event.sessionId);
      if (event.eventType === "page_view") entry.pageViews += 1;
    }
    for (const order of paidOrders) {
      const entry = ensureDay(dayKey(order.createdAt));
      entry.orders += 1;
      entry.revenueCents += order.totalCents;
    }
    const series = [...seriesMap.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((entry) => ({
        date: entry.date,
        pageViews: entry.pageViews,
        sessions: entry.sessions.size,
        orders: entry.orders,
        revenueCents: entry.revenueCents,
      }));

    if (req.query.format === "csv") {
      const header = "date,pageViews,sessions,orders,revenueCents";
      const rows = series.map(
        (row) => `${row.date},${row.pageViews},${row.sessions},${row.orders},${row.revenueCents}`,
      );
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="analytics-${query.range}.csv"`);
      res.send([header, ...rows].join("\n"));
      return;
    }

    res.json({
      range: { from: fromIso, to: toIso, preset: query.range },
      traffic,
      productLove: {
        top: topLoved,
        all: productLove,
        funnel,
        bestSellers,
        lowConverting,
        sentiment: {
          positive: Math.round((positive / reviewTotal) * 1000) / 10,
          neutral: Math.round((neutral / reviewTotal) * 1000) / 10,
          negative: Math.round((negative / reviewTotal) * 1000) / 10,
          totalReviews: rangeReviews.length,
        },
      },
      kpis,
      series,
    });
  }),
);
