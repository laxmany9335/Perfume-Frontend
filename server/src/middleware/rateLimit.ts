import type { NextFunction, Request, RequestHandler, Response } from "express";
import { config } from "../config.js";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}, 60 * 1000);
cleanup.unref?.();

function clientIp(req: Request): string {
  if (config.trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      return forwarded.split(",")[0]!.trim();
    }
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export interface RateLimitOptions {
  windowMs?: number;
  max?: number;
  keyPrefix?: string;
  message?: string;
}

export function rateLimit({
  windowMs = 15 * 60 * 1000,
  max = 10,
  keyPrefix = "",
  message,
}: RateLimitOptions = {}): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (config.rateLimitDisabled) {
      next();
      return;
    }

    const key = `${keyPrefix || `${req.baseUrl}${req.path}`}|${clientIp(req)}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(retryAfter));
      res.status(429).json({
        error: {
          message: message || "Too many requests. Please try again later.",
          code: "rate_limited",
          details: { retryAfter },
        },
      });
      return;
    }

    next();
  };
}

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyPrefix: "auth:register",
  message: "Too many account creations from this address. Please try again later.",
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: "auth:login",
  message: "Too many login attempts. Please try again later.",
});

export const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: "auth:otp-request",
  message: "Too many code requests. Please try again later.",
});

export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: "auth:otp-verify",
  message: "Too many verification attempts. Please try again later.",
});

export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyPrefix: "auth:refresh",
  message: "Too many session refreshes. Please sign in again.",
});

export const ticketLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyPrefix: "support:create",
  message: "Too many support requests. Please try again later.",
});

export const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyPrefix: "analytics:ingest",
  message: "Too many analytics events.",
});

export const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyPrefix: "orders:create",
  message: "Too many orders placed from this address. Please try again later.",
});

export const orderLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: "orders:lookup",
  message: "Too many order lookups. Please try again later.",
});

export const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyPrefix: "reviews:create",
  message: "Too many reviews submitted. Please try again later.",
});

export const newsletterLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyPrefix: "newsletter:subscribe",
  message: "Too many subscription attempts. Please try again later.",
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyPrefix: "admin:upload",
  message: "Too many uploads. Please try again later.",
});
