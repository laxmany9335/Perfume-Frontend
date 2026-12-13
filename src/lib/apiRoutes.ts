/**
 * Central registry of every server API endpoint.
 *
 * One place to add, rename or audit routes. The backend mounts every router
 * under `/api` (see `server/src/app.ts`), so all paths below are absolute.
 * Dynamic segments are exposed as builders so callers never hand-build a URL.
 *
 * Nothing in this file performs network I/O — pair it with `apiConnector`.
 */

const API = "/api";
const enc = encodeURIComponent;

export type QueryValue = string | number | boolean | undefined;

export const API_ROUTES = {
  health: `${API}/health`,

  // -------------------------------------------------------------------------
  // Authentication
  // -------------------------------------------------------------------------
  auth: {
    me: `${API}/auth/me`,
    loginPassword: `${API}/auth/login-password`,
    login: `${API}/auth/login`,
    register: `${API}/auth/register`,
    loginOtp: `${API}/auth/login-otp`,
    sendOtp: `${API}/auth/send-otp`,
    otpRequest: `${API}/auth/otp/request`,
    verifyOtp: `${API}/auth/verify-otp`,
    otpVerify: `${API}/auth/otp/verify`,
    resetPassword: `${API}/auth/reset-password`,
    refresh: `${API}/auth/refresh`,
    refreshToken: `${API}/auth/refresh-token`,
    logout: `${API}/auth/logout`,
  },

  // -------------------------------------------------------------------------
  // Storefront content & settings
  // -------------------------------------------------------------------------
  content: {
    site: `${API}/site-content`,
  },

  // -------------------------------------------------------------------------
  // Catalog, journal & worn quotes
  // -------------------------------------------------------------------------
  catalog: {
    territories: `${API}/territories`,
    territory: (slug: string) => `${API}/territories/${enc(slug)}`,
    journal: `${API}/journal`,
    journalPost: (slug: string) => `${API}/journal/${enc(slug)}`,
    wornQuotes: `${API}/worn-quotes`,
  },

  // -------------------------------------------------------------------------
  // Scent survey
  // -------------------------------------------------------------------------
  survey: {
    questions: `${API}/survey`,
    recommend: `${API}/survey/recommend`,
  },

  // -------------------------------------------------------------------------
  // Reviews
  // -------------------------------------------------------------------------
  reviews: {
    product: (slug: string) => `${API}/products/${enc(slug)}/reviews`,
    moderate: (id: string) => `${API}/reviews/${enc(id)}`,
    helpful: (id: string) => `${API}/reviews/${enc(id)}/helpful`,
  },

  // -------------------------------------------------------------------------
  // Orders & invoices
  // -------------------------------------------------------------------------
  orders: {
    create: `${API}/orders`,
    list: `${API}/orders`,
    mine: `${API}/orders/me`,
    lookup: `${API}/orders/lookup`,
    track: `${API}/orders/track`,
    status: `${API}/track`,
    byNumber: (orderNumber: string) => `${API}/orders/${enc(orderNumber)}`,
    cancel: (orderNumber: string) => `${API}/orders/${enc(orderNumber)}/cancel`,
    requestReturn: (orderNumber: string) => `${API}/orders/${enc(orderNumber)}/return`,
    invoice: (orderNumber: string) => `${API}/orders/${enc(orderNumber)}/invoice`,
  },

  invoices: {
    public: (token: string) => `${API}/invoices/${enc(token)}`,
    publicPdf: (token: string) => `${API}/invoices/${enc(token)}/pdf`,
  },

  // -------------------------------------------------------------------------
  // Saved addresses
  // -------------------------------------------------------------------------
  addresses: {
    list: `${API}/addresses`,
    create: `${API}/addresses`,
    update: (id: string) => `${API}/addresses/${enc(id)}`,
    remove: (id: string) => `${API}/addresses/${enc(id)}`,
  },

  // -------------------------------------------------------------------------
  // Payments & shipping webhooks
  // -------------------------------------------------------------------------
  payments: {
    createOrder: `${API}/payment/create-order`,
    verify: `${API}/payment/verify`,
    webhook: `${API}/payment/webhook`,
  },

  shipping: {
    webhook: `${API}/shipping/webhook`,
  },

  // -------------------------------------------------------------------------
  // Support tickets
  // -------------------------------------------------------------------------
  support: {
    faqs: `${API}/support/faqs`,
    tickets: `${API}/support/tickets`,
    lookup: `${API}/support/tickets/lookup`,
    mine: `${API}/support/tickets/me`,
    byNumber: (ticketNumber: string) => `${API}/support/tickets/${enc(ticketNumber)}`,
    messages: (ticketNumber: string) => `${API}/support/tickets/${enc(ticketNumber)}/messages`,
  },

  newsletter: `${API}/newsletter`,

  // -------------------------------------------------------------------------
  // Analytics
  // -------------------------------------------------------------------------
  analytics: {
    events: `${API}/analytics/events`,
  },

  // -------------------------------------------------------------------------
  // Admin
  // -------------------------------------------------------------------------
  admin: {
    summary: `${API}/admin/summary`,
    products: `${API}/admin/products`,
    product: (slug: string) => `${API}/admin/products/${enc(slug)}`,
    uploadProductImage: `${API}/admin/uploads/product-image`,
    orders: `${API}/admin/orders`,
    order: (orderNumber: string) => `${API}/admin/orders/${enc(orderNumber)}`,
    orderRefund: (orderNumber: string) => `${API}/admin/orders/${enc(orderNumber)}/refund`,
    orderInvoiceRegenerate: (orderNumber: string) =>
      `${API}/admin/orders/${enc(orderNumber)}/invoice/regenerate`,
    orderInvoiceResend: (orderNumber: string) =>
      `${API}/admin/orders/${enc(orderNumber)}/invoice/resend`,
    reviews: `${API}/admin/reviews`,
    review: (id: string) => `${API}/admin/reviews/${enc(id)}`,
    tickets: `${API}/admin/tickets`,
    ticket: (ticketNumber: string) => `${API}/admin/tickets/${enc(ticketNumber)}`,
    analytics: `${API}/admin/analytics`,
    siteContent: `${API}/admin/site-content`,
    contentJournal: `${API}/admin/content/journal`,
    contentWornQuotes: `${API}/admin/content/worn-quotes`,
    contentSurveySteps: `${API}/admin/content/survey-steps`,
    contentFaqs: `${API}/admin/content/faqs`,
    users: `${API}/admin/users`,
    user: (id: string) => `${API}/admin/users/${enc(id)}`,
    newsletter: `${API}/admin/newsletter`,
    subscriber: (id: string) => `${API}/admin/newsletter/${enc(id)}`,
  },
} as const;

export type ApiRoutes = typeof API_ROUTES;

/**
 * Auth routes are excluded from the 401 refresh/redirect cycle in `api.ts`
 * because a failed login should not trigger a session refresh or a redirect.
 */
export const AUTH_ACTION_PATHS: readonly string[] = [
  API_ROUTES.auth.sendOtp,
  API_ROUTES.auth.otpRequest,
  API_ROUTES.auth.verifyOtp,
  API_ROUTES.auth.otpVerify,
  API_ROUTES.auth.loginOtp,
  API_ROUTES.auth.loginPassword,
  API_ROUTES.auth.login,
  API_ROUTES.auth.register,
  API_ROUTES.auth.resetPassword,
  API_ROUTES.auth.refresh,
  API_ROUTES.auth.refreshToken,
];

/** Append only the defined query params to a route. */
export function withQuery(route: string, query?: Record<string, QueryValue>): string {
  if (!query) return route;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `${route}?${search}` : route;
}
