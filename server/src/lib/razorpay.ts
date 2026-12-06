import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { config } from "../config.js";
import { ApiError } from "./http.js";

let client: Razorpay | null = null;

export function isRazorpayConfigured(): boolean {
  return Boolean(config.razorpayKeyId && config.razorpayKeySecret);
}

export function isDemoPaymentEnabled(): boolean {
  return config.paymentDemoMode || !isRazorpayConfigured();
}

export function getRazorpay(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      "Online payments are not configured yet. Please try again later.",
      "payment_not_configured",
    );
  }
  if (!client) {
    client = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret,
    });
  }
  return client;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
}

export interface RazorpayRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: string;
  created_at?: number;
}

export async function createRazorpayOrder(input: {
  amountCents: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  const razorpay = getRazorpay();
  const order = await razorpay.orders.create({
    amount: input.amountCents,
    currency: input.currency,
    receipt: input.receipt,
    notes: input.notes,
  });
  return order as unknown as RazorpayOrder;
}

export async function createRazorpayRefund(input: {
  paymentId: string;
  amountCents: number;
  reason: string;
}): Promise<RazorpayRefund> {
  const razorpay = getRazorpay();
  const refund = await razorpay.payments.refund(input.paymentId, {
    amount: input.amountCents,
    notes: { reason: input.reason },
  });
  return refund as unknown as RazorpayRefund;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Razorpay checkout signature: HMAC_SHA256(`${razorpay_order_id}|${razorpay_payment_id}`, secret).
 */
export function verifyPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (!config.razorpayKeySecret) return false;
  const expected = createHmac("sha256", config.razorpayKeySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  return safeEqual(expected, input.signature.trim());
}

/**
 * Webhook signature: HMAC_SHA256(rawBody, webhookSecret) compared to the
 * `x-razorpay-signature` header.
 */
export function verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
  if (!config.razorpayWebhookSecret || !signature) return false;
  const expected = createHmac("sha256", config.razorpayWebhookSecret).update(rawBody).digest("hex");
  return safeEqual(expected, signature.trim());
}

export interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        status?: string;
      };
    };
  };
}
