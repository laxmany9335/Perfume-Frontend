import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { config } from "../config.js";
import { recordAnalyticsEvent } from "../lib/analytics.js";
import { sendInvoiceEmail } from "../lib/email.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { ensureInvoice } from "../lib/invoice.js";
import { priceCart } from "../lib/pricing.js";
import {
  createRazorpayOrder,
  createRazorpayRefund,
  isRazorpayConfigured,
  verifyPaymentSignature,
  verifyWebhookSignature,
  type RazorpayWebhookPayload,
} from "../lib/razorpay.js";
import { store } from "../lib/store.js";
import { createPaymentOrderSchema, refundSchema, verifyPaymentSchema } from "../lib/validation.js";
import type { Order, OrderStatusEvent, RefundRecord } from "../types.js";
import { requireAdmin, requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { orderLimiter } from "../middleware/rateLimit.js";

export const paymentsRouter = Router();

function generateOrderNumber(): string {
  const year = new Date().getUTCFullYear().toString().slice(-2);
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return `GOP-${year}-${suffix}`;
}

function uniqueOrderNumber(): string {
  let candidate = generateOrderNumber();
  while (store.findOrderByNumber(candidate)) candidate = generateOrderNumber();
  return candidate;
}

function appendHistory(order: Order, status: Order["status"], note: string): OrderStatusEvent[] {
  const history = Array.isArray(order.statusHistory)
    ? order.statusHistory
    : [{ status: order.status, at: order.createdAt, note: "Order received" }];
  history.push({ status, at: new Date().toISOString(), note });
  return history;
}

/**
 * Creates a pending order from the cart + shipping details, then opens a
 * Razorpay order. Razorpay is never trusted with prices — they are recomputed
 * server-side by `priceCart`.
 */
paymentsRouter.post(
  "/payment/create-order",
  orderLimiter,
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = createPaymentOrderSchema.parse(req.body);
    const authUser = (req as AuthedRequest).authUser!;
    const account = store.findUserById(authUser.id);
    if (!account) throw new ApiError(401, "Account not found", "unauthorized");
    const address = account.addresses?.find((entry) => entry.id === data.savedAddressId);
    if (!address) {
      throw new ApiError(400, "Select a saved delivery address before payment", "address_required");
    }
    const priced = priceCart(data.items, store.listProducts(false));

    const now = new Date().toISOString();
    const orderNumber = uniqueOrderNumber();
    const estimatedDelivery = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

    let order: Order = {
      id: randomUUID(),
      orderNumber,
      userId: account.id,
      email: account.email.toLowerCase(),
      fullName: address.fullName,
      shippingAddress: {
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        region: address.region,
        postalCode: address.postalCode,
        country: address.country,
        latitude: address.latitude,
        longitude: address.longitude,
      },
      items: priced.items,
      subtotalCents: priced.subtotalCents,
      shippingCents: priced.shippingCents,
      totalCents: priced.totalCents,
      currency: config.razorpayCurrency,
      status: "Placed",
      statusHistory: [{ status: "Placed", at: now, note: "Awaiting payment" }],
      paymentStatus: "pending",
      estimatedDelivery,
      createdAt: now,
    };

    if (!isRazorpayConfigured()) {
      throw new ApiError(
        503,
        "Online payments are not configured. Please contact support.",
        "payment_not_configured",
      );
    }

    store.addOrder(order);

    try {
      const razorpayOrder = await createRazorpayOrder({
        amountCents: order.totalCents,
        currency: order.currency ?? config.razorpayCurrency,
        receipt: order.orderNumber,
        notes: { orderNumber: order.orderNumber, orderId: order.id, email: order.email },
      });
      order = { ...order, razorpayOrderId: razorpayOrder.id };
      store.updateOrder(order);

      res.status(201).json({
        internal_order_id: order.id,
        orderNumber: order.orderNumber,
        razorpay_order_id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key_id: config.razorpayKeyId,
      });
    } catch (error) {
      console.error("[payment] Could not create Razorpay order", error);
      order = { ...order, status: "Cancelled", paymentStatus: "failed" };
      order.statusHistory = appendHistory(order, "Cancelled", "Payment initialization failed");
      store.updateOrder(order);
      throw new ApiError(
        502,
        "Could not start the payment. Please try again.",
        "payment_init_failed",
      );
    }
  }),
);

async function finalizePaidOrder(
  order: Order,
  payment: { paymentId: string; signature?: string; amountCents?: number },
): Promise<Order> {
  const alreadyPaid =
    order.paymentStatus === "paid" && order.razorpayPaymentId === payment.paymentId;
  if (alreadyPaid) return order;

  const now = new Date().toISOString();
  const updated: Order = {
    ...order,
    paymentStatus: "paid",
    status: order.status === "Placed" ? "Confirmed" : order.status,
    razorpayPaymentId: payment.paymentId,
    razorpaySignature: payment.signature ?? order.razorpaySignature,
    amountPaidCents: payment.amountCents ?? order.totalCents,
    paidAt: now,
    statusHistory: appendHistory(
      { ...order, status: order.status === "Placed" ? "Confirmed" : order.status },
      order.status === "Placed" ? "Confirmed" : order.status,
      "Payment received",
    ),
  };
  store.updateOrder(updated);

  store.addPaymentEvent({
    id: randomUUID(),
    orderNumber: updated.orderNumber,
    type: "payment.success",
    payload: {
      razorpayPaymentId: payment.paymentId,
      razorpayOrderId: updated.razorpayOrderId,
      amountCents: updated.amountPaidCents,
    },
    createdAt: now,
  });

  // Invoice generation + email should never fail the payment flow.
  void (async () => {
    try {
      const invoice = await ensureInvoice(updated);
      await sendInvoiceEmail(invoice.order, invoice.pdf, invoice.invoiceNumber, invoice.invoiceUrl);
    } catch (error) {
      console.error("[invoice] Could not generate or email invoice", error);
    }
  })();

  recordAnalyticsEvent({
    eventType: "purchase",
    userId: updated.userId ?? null,
    metadata: {
      orderNumber: updated.orderNumber,
      totalCents: updated.totalCents,
      items: updated.items.length,
    },
  });

  return updated;
}

paymentsRouter.post(
  "/payment/verify",
  asyncHandler(async (req, res) => {
    const data = verifyPaymentSchema.parse(req.body);
    const order = data.internal_order_id
      ? store.findOrderById(data.internal_order_id)
      : data.orderNumber
        ? store.findOrderByNumber(data.orderNumber)
        : undefined;
    if (!order) throw notFound("Order not found");

    if (order.razorpayOrderId !== data.razorpay_order_id) {
      throw new ApiError(400, "Payment order does not match this order", "payment_mismatch");
    }

    if (order.paymentStatus === "paid" && order.razorpayPaymentId === data.razorpay_payment_id) {
      res.json({
        verified: true,
        orderId: order.id,
        orderNumber: order.orderNumber,
        invoiceUrl: order.invoiceUrl ?? null,
        invoiceNumber: order.invoiceNumber ?? null,
        alreadyPaid: true,
      });
      return;
    }

    if (!isRazorpayConfigured()) {
      throw new ApiError(503, "Online payments are not configured", "payment_not_configured");
    }
    const valid = verifyPaymentSignature({
      orderId: data.razorpay_order_id,
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
    });

    if (!valid) {
      store.addPaymentEvent({
        id: randomUUID(),
        orderNumber: order.orderNumber,
        type: "payment.signature_failed",
        payload: {
          razorpayOrderId: data.razorpay_order_id,
          razorpayPaymentId: data.razorpay_payment_id,
        },
        createdAt: new Date().toISOString(),
      });
      throw new ApiError(400, "Payment verification failed", "invalid_signature");
    }

    const updated = await finalizePaidOrder(order, {
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
    });

    res.json({
      verified: true,
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      invoiceUrl: updated.invoiceUrl ?? null,
      invoiceNumber: updated.invoiceNumber ?? null,
      amountPaidCents: updated.amountPaidCents,
      status: updated.status,
    });
  }),
);

function findOrderForWebhook(payload: RazorpayWebhookPayload): Order | undefined {
  const payment = payload.payload?.payment?.entity;
  const refund = payload.payload?.refund?.entity;
  if (payment?.order_id) {
    const byOrder = store.findOrderByRazorpayOrderId(payment.order_id);
    if (byOrder) return byOrder;
  }
  if (payment?.id) {
    const byPayment = store.listOrders().find((order) => order.razorpayPaymentId === payment.id);
    if (byPayment) return byPayment;
  }
  if (refund?.payment_id) {
    return store.listOrders().find((order) => order.razorpayPaymentId === refund.payment_id);
  }
  return undefined;
}

export async function razorpayWebhookHandler(
  req: express.Request,
  res: express.Response,
): Promise<void> {
  const signatureHeader = req.headers["x-razorpay-signature"];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? "");

  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    res
      .status(400)
      .json({ error: { message: "Invalid webhook signature", code: "invalid_signature" } });
    return;
  }

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody.toString("utf8")) as RazorpayWebhookPayload;
  } catch {
    res.status(400).json({ error: { message: "Malformed webhook payload", code: "invalid_json" } });
    return;
  }

  const eventIdHeader = req.headers["x-razorpay-event-id"];
  const eventId = Array.isArray(eventIdHeader) ? eventIdHeader[0] : eventIdHeader;
  if (eventId && store.hasPaymentEvent(eventId)) {
    res.json({ received: true, duplicate: true });
    return;
  }

  const now = new Date().toISOString();
  const order = findOrderForWebhook(payload);

  try {
    switch (payload.event) {
      case "payment.captured": {
        const payment = payload.payload?.payment?.entity;
        if (order && payment?.id) {
          await finalizePaidOrder(order, {
            paymentId: payment.id,
            amountCents: payment.amount,
          });
        }
        break;
      }
      case "payment.failed": {
        const payment = payload.payload?.payment?.entity;
        if (order) {
          order.statusHistory = appendHistory(order, order.status, "Payment failed");
          store.updateOrder({ ...order, paymentStatus: "failed" });
        }
        break;
      }
      case "refund.processed":
      case "refund.created": {
        const refund = payload.payload?.refund?.entity;
        if (order && refund?.id) {
          const refunds = Array.isArray(order.razorpayRefunds) ? order.razorpayRefunds : [];
          if (!refunds.some((entry) => entry.razorpayRefundId === refund.id)) {
            const record: RefundRecord = {
              id: randomUUID(),
              amountCents: refund.amount ?? 0,
              reason: "Razorpay refund",
              status: refund.status ?? "processed",
              razorpayRefundId: refund.id,
              createdAt: now,
            };
            const total = order.razorpayRefunds ?? [];
            const refundedTotal = [...total, record].reduce(
              (sum, entry) => sum + entry.amountCents,
              0,
            );
            order.razorpayRefunds = [...total, record];
            order.paymentStatus =
              refundedTotal >= (order.amountPaidCents ?? order.totalCents)
                ? "refunded"
                : "partially_refunded";
            store.updateOrder(order);
          }
        }
        break;
      }
      default:
        break;
    }

    store.addPaymentEvent({
      id: randomUUID(),
      eventId,
      orderNumber: order?.orderNumber,
      type: `webhook.${payload.event}`,
      payload,
      createdAt: now,
    });

    res.json({ received: true });
  } catch (error) {
    console.error("[payment] Webhook handling failed", error);
    // Acknowledge so Razorpay does not retry indefinitely; the event is logged above when possible.
    res.status(200).json({ received: true, error: "processed_with_errors" });
  }
}

paymentsRouter.post(
  "/payment/webhook",
  express.raw({ type: "application/json" }),
  asyncHandler(razorpayWebhookHandler),
);

paymentsRouter.post(
  "/admin/orders/:orderNumber/refund",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");
    if (!order.razorpayPaymentId) {
      throw new ApiError(
        400,
        "This order has no captured online payment to refund",
        "not_refundable",
      );
    }
    if (!isRazorpayConfigured()) {
      throw new ApiError(503, "Online payments are not configured", "payment_not_configured");
    }

    const data = refundSchema.parse(req.body);
    const alreadyRefunded = (order.razorpayRefunds ?? []).reduce(
      (sum, entry) => sum + entry.amountCents,
      0,
    );
    const paid = order.amountPaidCents ?? order.totalCents;
    const remaining = paid - alreadyRefunded;
    if (remaining <= 0) {
      throw new ApiError(400, "This order has already been fully refunded", "already_refunded");
    }
    const amountCents = data.amountCents ?? remaining;
    if (amountCents > remaining) {
      throw new ApiError(
        400,
        "Refund amount exceeds the remaining paid balance",
        "refund_too_large",
      );
    }

    const refund = await createRazorpayRefund({
      paymentId: order.razorpayPaymentId,
      amountCents,
      reason: data.reason,
    });

    const authUser = (req as AuthedRequest).authUser;
    const record: RefundRecord = {
      id: randomUUID(),
      amountCents,
      reason: data.reason,
      status: refund.status,
      razorpayRefundId: refund.id,
      createdAt: new Date().toISOString(),
      createdBy: authUser?.email,
    };
    const refunds = [...(order.razorpayRefunds ?? []), record];
    const refundedTotal = refunds.reduce((sum, entry) => sum + entry.amountCents, 0);
    const updated: Order = {
      ...order,
      razorpayRefunds: refunds,
      paymentStatus: refundedTotal >= paid ? "refunded" : "partially_refunded",
      statusHistory: appendHistory(order, order.status, `Refund of ${amountCents} cents issued`),
    };
    store.updateOrder(updated);

    store.addPaymentEvent({
      id: randomUUID(),
      orderNumber: order.orderNumber,
      type: "refund.created",
      payload: record,
      createdAt: record.createdAt,
    });

    res.json({ refund: record, order: updated });
  }),
);
