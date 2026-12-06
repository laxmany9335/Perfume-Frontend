import type { Request } from "express";
import { config } from "../config.js";

export function clientIp(req: Request): string {
  if (config.trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      return forwarded.split(",")[0]!.trim();
    }
    const realIp = req.headers["x-real-ip"];
    if (typeof realIp === "string" && realIp.trim()) return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (typeof header !== "string" || !header.trim()) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function userAgent(req: Request): string {
  const value = req.headers["user-agent"];
  return typeof value === "string" ? value.slice(0, 400) : "";
}

export function deviceFromUserAgent(value: string): "desktop" | "mobile" | "tablet" | "unknown" {
  const ua = value.toLowerCase();
  if (/ipad|tablet/.test(ua)) return "tablet";
  if (/mobile|iphone|android/.test(ua)) return "mobile";
  if (/windows|macintosh|linux|cros/.test(ua)) return "desktop";
  return "unknown";
}

export function originAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (config.corsAllowAll) return true;
  return config.corsOrigins.includes(origin);
}
