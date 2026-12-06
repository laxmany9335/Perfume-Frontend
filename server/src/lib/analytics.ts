import { randomUUID } from "node:crypto";
import { store } from "./store.js";
import type { AnalyticsEvent, AnalyticsEventType } from "../types.js";

export interface RecordEventInput {
  eventType: AnalyticsEventType;
  userId?: string | null;
  sessionId?: string;
  productSlug?: string;
  path?: string;
  metadata?: Record<string, unknown>;
  userAgent?: string;
  ip?: string;
  device?: AnalyticsEvent["device"];
  referrer?: string;
}

export function recordAnalyticsEvent(input: RecordEventInput): AnalyticsEvent {
  const event: AnalyticsEvent = {
    id: randomUUID(),
    userId: input.userId ?? null,
    sessionId: input.sessionId || `server-${randomUUID()}`,
    eventType: input.eventType,
    productSlug: input.productSlug,
    path: input.path,
    metadata: input.metadata,
    userAgent: input.userAgent,
    ip: input.ip,
    device: input.device ?? "unknown",
    referrer: input.referrer,
    createdAt: new Date().toISOString(),
  };
  store.addAnalyticsEvents([event]);
  return event;
}
