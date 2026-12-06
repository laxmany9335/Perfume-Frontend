import { timingSafeEqual } from "node:crypto";
import { Router, type Request } from "express";
import { config } from "../config.js";
import { sendOrderStatusEmail } from "../lib/email.js";
import { ApiError, asyncHandler } from "../lib/http.js";
import {
  courierEventFingerprint,
  formatCourierNote,
  parseCourierWebhook,
  resolveNextOrderStatus,
  type CourierEvent,
} from "../lib/courier.js";
import { store } from "../lib/store.js";
import type { Order, OrderStatusEvent } from "../types.js";

export const shippingRouter = Router();

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function bearerToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

function providedTokens(req: Request): string[] {
  return [
    req.get("x-api-key"),
    req.get("x-webhook-token"),
    req.get("x-courier-token"),
    bearerToken(req.get("authorization")),
  ]
    .map((token) => token?.trim())
    .filter((token): token is string => Boolean(token));
}

function assertAuthorised(req: Request): void {
  const expected = [
    config.shiprocketWebhookToken,
    config.delhiveryWebhookToken,
    config.courierWebhookToken,
  ].filter(Boolean);

  if (expected.length === 0) {
    throw new ApiError(
      503,
      "Courier webhook is not configured. Set COURIER_WEBHOOK_TOKEN.",
      "courier_webhook_not_configured",
    );
  }

  const provided = providedTokens(req);
  const authorised = provided.some((token) => expected.some((secret) => safeEqual(token, secret)));

  if (!authorised) {
    throw new ApiError(401, "Invalid courier webhook token", "invalid_courier_token");
  }
}

function orderNumberCandidates(value: string | undefined): string[] {
  if (!value) return [];
  const candidates = new Set<string>([value.trim()]);
  const match = value.match(/GOP-\d{2}-\d+/i);
  if (match) candidates.add(match[0]);
  return [...candidates].filter(Boolean);
}

function findOrderForEvent(event: CourierEvent): Order | undefined {
  if (event.awb) {
    const byTracking = store.findOrderByTrackingNumber(event.awb);
    if (byTracking) return byTracking;
  }

  for (const candidate of orderNumberCandidates(event.orderNumber)) {
    const byNumber = store.findOrderByNumber(candidate);
    if (byNumber) return byNumber;
  }

  return undefined;
}

interface AppliedEvent {
  matched: boolean;
  duplicate: boolean;
  changed: boolean;
  orderNumber?: string;
  status?: string;
}

function applyCourierEvent(event: CourierEvent): AppliedEvent {
  const order = findOrderForEvent(event);
  if (!order) {
    console.warn(
      `[courier] No order matched provider=${event.provider} awb=${event.awb ?? "-"} order=${event.orderNumber ?? "-"} status=${event.courierStatus}`,
    );
    return { matched: false, duplicate: false, changed: false };
  }

  const fingerprint = courierEventFingerprint(event);
  const priorKeys = Array.isArray(order.courierEventKeys) ? order.courierEventKeys : [];
  if (priorKeys.includes(fingerprint)) {
    return {
      matched: true,
      duplicate: true,
      changed: false,
      orderNumber: order.orderNumber,
      status: order.status,
    };
  }

  const history: OrderStatusEvent[] =
    Array.isArray(order.statusHistory) && order.statusHistory.length > 0
      ? [...order.statusHistory]
      : [{ status: order.status, at: order.createdAt, note: "Order received" }];

  const nextStatus = resolveNextOrderStatus(order.status, event.status);
  const statusChanged = nextStatus !== order.status;
  const note = formatCourierNote(event);
  const historyEvent: OrderStatusEvent = {
    status: nextStatus,
    at: event.occurredAt,
    note,
  };

  const alreadyInHistory = history.some(
    (entry) => entry.at === historyEvent.at && entry.note === historyEvent.note,
  );
  if (!alreadyInHistory) {
    history.push(historyEvent);
    history.sort((a, b) => a.at.localeCompare(b.at));
  }

  const updated: Order = {
    ...order,
    status: nextStatus,
    statusHistory: history,
    ...(event.awb ? { trackingNumber: event.awb } : {}),
    ...(event.carrier ? { carrier: event.carrier } : {}),
    ...(event.trackingUrl ? { courierTrackingUrl: event.trackingUrl } : {}),
    ...(event.estimatedDelivery ? { estimatedDelivery: event.estimatedDelivery } : {}),
    courierEventKeys: [...priorKeys, fingerprint].slice(-200),
    updatedAt: new Date().toISOString(),
  };

  if (statusChanged && nextStatus === "Delivered" && updated.paymentStatus === "paid_on_delivery") {
    updated.paymentStatus = "paid";
    updated.amountPaidCents = updated.totalCents;
    updated.paidAt = event.occurredAt;
  }

  store.updateOrder(updated);

  if (statusChanged) {
    void sendOrderStatusEmail(updated, nextStatus, note).catch((error) => {
      console.error("[email] Could not send courier status email", error);
    });
  }

  return {
    matched: true,
    duplicate: false,
    changed: statusChanged,
    orderNumber: updated.orderNumber,
    status: updated.status,
  };
}

shippingRouter.post(
  "/shipping/webhook",
  asyncHandler((req, res) => {
    assertAuthorised(req);

    const payloads = Array.isArray(req.body) ? req.body : [req.body];
    const results = payloads.map((payload) => {
      const event = parseCourierWebhook(payload);
      if (!event) {
        console.warn("[courier] Could not parse webhook payload");
        return { matched: false, duplicate: false, changed: false, parsed: false };
      }
      return { ...applyCourierEvent(event), parsed: true };
    });

    res.status(200).json({
      received: true,
      matched: results.some((result) => result.matched),
      results,
    });
  }),
);
