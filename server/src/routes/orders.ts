import { randomInt, randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import { config } from "../config.js";
import { sendOrderStatusEmail } from "../lib/email.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { priceCart } from "../lib/pricing.js";
import { store } from "../lib/store.js";
import {
  orderCancelSchema,
  orderReturnSchema,
  orderTrackSchema,
  submitOrderSchema,
} from "../lib/validation.js";
import {
  CANCELLABLE_STATUSES,
  type Order,
  type OrderConfirmation,
  type OrderStatusEvent,
} from "../types.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { orderLimiter, orderLookupLimiter } from "../middleware/rateLimit.js";

export const ordersRouter = Router();

function generateOrderNumber(): string {
  const year = new Date().getUTCFullYear().toString().slice(-2);
  return `GOP-${year}-${randomInt(100000, 1000000)}`;
}

function toConfirmation(order: Order): OrderConfirmation {
  return {
    orderNumber: order.orderNumber,
    email: order.email,
    fullName: order.fullName,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    createdAt: order.createdAt,
    items: order.items,
  };
}

function statusHistoryFor(order: Order): OrderStatusEvent[] {
  if (Array.isArray(order.statusHistory) && order.statusHistory.length > 0) {
    return order.statusHistory;
  }
  return [{ status: order.status, at: order.createdAt, note: "Order received" }];
}

function estimatedDeliveryFor(order: Order): string {
  const placed = new Date(order.createdAt).getTime();
  return new Date(placed + 5 * 24 * 60 * 60 * 1000).toISOString();
}

ordersRouter.post(
  "/orders",
  orderLimiter,
  requireAuth,
  asyncHandler((req, res) => {
    const data = submitOrderSchema.parse(req.body);
    const authUser = (req as AuthedRequest).authUser!;
    const account = store.findUserById(authUser.id);
    if (!account) throw new ApiError(401, "Account not found", "unauthorized");
    const address = account.addresses?.find((entry) => entry.id === data.savedAddressId);
    if (!address) {
      throw new ApiError(
        400,
        "Select a saved delivery address before placing an order",
        "address_required",
      );
    }
    const priced = priceCart(data.items, store.listProducts(false));

    let orderNumber = generateOrderNumber();
    while (store.findOrderByNumber(orderNumber)) {
      orderNumber = generateOrderNumber();
    }

    const now = new Date().toISOString();
    const order: Order = {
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
      status: "Confirmed",
      statusHistory: [{ status: "Confirmed", at: now, note: "Order received" }],
      paymentStatus: "paid_on_delivery",
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now,
    };

    store.addOrder(order);

    res.status(201).json(toConfirmation(order));
  }),
);

ordersRouter.post(
  "/orders/lookup",
  orderLookupLimiter,
  asyncHandler((req, res) => {
    const { orderNumber, email } = orderTrackSchema.parse(req.body);
    const order = store.findOrderByNumber(orderNumber);
    if (!order || order.email.toLowerCase() !== email.toLowerCase()) {
      throw notFound("No order matches that number and email");
    }
    res.json(toConfirmation(order));
  }),
);

function trackOrderResponse(orderNumber: string, email: string, res: Response): void {
  const order = store.findOrderByNumber(orderNumber);
  if (!order || order.email.toLowerCase() !== email.toLowerCase()) {
    throw notFound("No order matches that number and email");
  }
  res.json({
    orderNumber: order.orderNumber,
    email: order.email,
    fullName: order.fullName,
    status: order.status,
    statusHistory: statusHistoryFor(order),
    trackingNumber: order.trackingNumber ?? null,
    carrier: order.carrier ?? null,
    items: order.items,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt,
    estimatedDelivery: order.estimatedDelivery ?? estimatedDeliveryFor(order),
    courierTrackingUrl: order.courierTrackingUrl ?? null,
    canCancel: CANCELLABLE_STATUSES.includes(order.status),
    invoiceNumber: order.invoiceNumber ?? null,
    invoiceUrl: order.invoiceUrl ?? null,
    invoicePdfUrl: order.invoicePdfUrl ?? null,
  });
}

ordersRouter.post(
  "/orders/track",
  orderLookupLimiter,
  asyncHandler((req, res) => {
    const { orderNumber, email } = orderTrackSchema.parse(req.body);
    trackOrderResponse(orderNumber, email, res);
  }),
);

// Public contract alias: GET /api/track?orderId=&email=
ordersRouter.get(
  "/track",
  asyncHandler((req, res) => {
    const orderId = typeof req.query["orderId"] === "string" ? req.query["orderId"] : "";
    const email = typeof req.query["email"] === "string" ? req.query["email"] : "";
    const { orderNumber, email: validEmail } = orderTrackSchema.parse({
      orderNumber: orderId,
      email,
    });
    trackOrderResponse(orderNumber, validEmail, res);
  }),
);

function listMyOrders(req: AuthedRequest, res: Response): void {
  const authUser = req.authUser!;
  res.json(store.ordersForUser(authUser.id));
}

ordersRouter.get(
  "/orders/me",
  requireAuth,
  asyncHandler((req, res) => {
    listMyOrders(req as AuthedRequest, res);
  }),
);

// Contract alias
ordersRouter.get(
  "/orders",
  requireAuth,
  asyncHandler((req, res) => {
    listMyOrders(req as AuthedRequest, res);
  }),
);

function assertOwnership(order: Order, authUser: AuthedRequest["authUser"]): void {
  if (!authUser) throw new ApiError(401, "Authentication required", "unauthorized");
  if (order.userId !== authUser.id && authUser.role !== "admin") {
    throw new ApiError(403, "You do not have access to this order", "forbidden");
  }
}

ordersRouter.post(
  "/orders/:orderNumber/cancel",
  requireAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");
    assertOwnership(order, authUser);

    if (order.status === "Cancelled") {
      res.json({ cancelled: true, status: order.status, orderNumber: order.orderNumber });
      return;
    }
    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw new ApiError(
        409,
        "This order can no longer be cancelled online. Contact support for help.",
        "not_cancellable",
      );
    }

    const { reason } = orderCancelSchema.parse(req.body);
    const at = new Date().toISOString();
    const history: OrderStatusEvent[] = statusHistoryFor(order);
    history.push({ status: "Cancelled", at, note: `Cancelled by customer: ${reason}` });
    const updated: Order = {
      ...order,
      status: "Cancelled",
      cancelReason: reason,
      statusHistory: history,
      updatedAt: at,
    };
    store.updateOrder(updated);
    void sendOrderStatusEmail(updated, "Cancelled", reason).catch((error) => {
      console.error("[email] Could not send cancellation email", error);
    });

    res.json({ cancelled: true, status: updated.status, orderNumber: updated.orderNumber });
  }),
);

ordersRouter.post(
  "/orders/:orderNumber/return",
  requireAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const orderNumber = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(orderNumber);
    if (!order) throw notFound("Order not found");
    assertOwnership(order, authUser);

    if (order.status === "Returned") {
      res.json({ returned: true, status: order.status, orderNumber: order.orderNumber });
      return;
    }
    if (order.status !== "Delivered") {
      throw new ApiError(
        409,
        "A return can only be requested after the order is delivered.",
        "not_returnable",
      );
    }

    const { reason } = orderReturnSchema.parse(req.body);
    const at = new Date().toISOString();
    const history: OrderStatusEvent[] = statusHistoryFor(order);
    history.push({ status: "Returned", at, note: `Return requested: ${reason}` });
    const updated: Order = {
      ...order,
      status: "Returned",
      returnReason: reason,
      statusHistory: history,
      updatedAt: at,
    };
    store.updateOrder(updated);
    void sendOrderStatusEmail(updated, "Returned", reason).catch((error) => {
      console.error("[email] Could not send return email", error);
    });

    res.json({ returned: true, status: updated.status, orderNumber: updated.orderNumber });
  }),
);

ordersRouter.get(
  "/orders/:orderNumber",
  requireAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const id = req.params.orderNumber ?? "";
    const order = store.findOrderByNumber(id) ?? store.findOrderById(id);
    if (!order) throw notFound("Order not found");
    if (order.userId !== authUser.id && authUser.role !== "admin") {
      throw new ApiError(403, "You do not have access to this order", "forbidden");
    }
    res.json({ ...order, canCancel: CANCELLABLE_STATUSES.includes(order.status) });
  }),
);
