import {
  trackAnalyticsEvents,
  type AnalyticsEventInput,
  type AnalyticsEventType,
} from "@/lib/commerce";

const SESSION_KEY = "gameofperfumes-session-id";
const QUEUE_LIMIT = 30;

let queue: AnalyticsEventInput[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let sessionId: string | null = null;
let listenersBound = false;

function getSessionId(): string {
  if (sessionId) return sessionId;
  if (typeof window === "undefined") return "server-session";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 8) {
      sessionId = existing;
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `gop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, generated);
    sessionId = generated;
    return generated;
  } catch {
    sessionId = `gop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    return sessionId;
  }
}

function bindFlushListeners(): void {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;
  const flush = () => {
    void flushQueue();
  };
  window.addEventListener("pagehide", flush);
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

function schedule(): void {
  bindFlushListeners();
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flushQueue();
  }, 1200);
}

async function flushQueue(): Promise<void> {
  if (queue.length === 0) return;
  const batch = queue.slice(0, QUEUE_LIMIT);
  queue = queue.slice(QUEUE_LIMIT);
  try {
    await trackAnalyticsEvents(batch);
  } catch {
    // Analytics is best-effort; never surface failures to the shopper.
  }
  if (queue.length > 0) schedule();
}

export function trackEvent(
  eventType: AnalyticsEventType,
  options: {
    path?: string;
    productSlug?: string;
    referrer?: string;
    metadata?: Record<string, unknown>;
  } = {},
): void {
  if (typeof window === "undefined") return;
  const path = options.path ?? (window.location.pathname + window.location.search || "/");
  const event: AnalyticsEventInput = {
    eventType,
    sessionId: getSessionId(),
    path,
  };
  if (options.productSlug) event.productSlug = options.productSlug;
  const referrer = options.referrer ?? (document.referrer || undefined);
  if (referrer) event.referrer = referrer;
  if (options.metadata) event.metadata = options.metadata;
  queue.push(event);
  schedule();
}

export function trackPageView(path: string): void {
  trackEvent("page_view", { path });
}

export function trackProductView(slug: string, name?: string): void {
  trackEvent(
    "product_view",
    name ? { productSlug: slug, metadata: { name } } : { productSlug: slug },
  );
}

export function trackAddToCart(
  slug: string,
  input: { size: string; quantity: number; unitPriceCents: number },
): void {
  trackEvent("add_to_cart", {
    productSlug: slug,
    metadata: input,
  });
}

export function trackCheckoutStart(input: { itemCount: number; totalCents: number }): void {
  trackEvent("checkout_start", { metadata: input });
}

export function trackPurchase(input: {
  orderNumber: string;
  totalCents: number;
  itemCount: number;
}): void {
  trackEvent("purchase", { metadata: input });
}

export function trackSearch(query: string, resultCount?: number): void {
  trackEvent("search", { metadata: { query, resultCount } });
}
