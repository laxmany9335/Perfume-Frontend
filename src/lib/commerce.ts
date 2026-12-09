import { saveBlob } from "@/lib/api";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import type { NoteStratumItem, TerrainType, Territory } from "@/lib/catalog";

export const ORDER_STATUSES = [
  "Placed",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function orderStatusLabel(status: OrderStatus | string): string {
  return status === "Shipped" ? "Dispatched" : status;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note: string;
}

export interface ShippingAddress {
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
}

export interface SavedAddress extends ShippingAddress {
  id: string;
  label: string;
  fullName: string;
  phone?: string;
  isDefault?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type SavedAddressInput = Omit<SavedAddress, "id" | "createdAt" | "updatedAt">;

export interface AddressListResponse {
  addresses: SavedAddress[];
  max: number;
}

export interface Review {
  id: string;
  productSlug: string;
  userId: string | null;
  authorName: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  status?: "pending" | "approved" | "rejected" | "flagged";
  adminNote?: string | null;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface ReviewList {
  reviews: Review[];
  summary: ReviewSummary;
}

export interface OrderItem {
  slug: string;
  name: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
}

export interface OrderSummaryRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  totalCents: number;
  items: OrderItem[];
  trackingNumber?: string | null;
}

export interface AdminOrder extends OrderSummaryRow {
  email: string;
  fullName: string;
  subtotalCents: number;
  shippingCents: number;
  statusHistory: OrderStatusEvent[];
  carrier?: string | null;
  courierTrackingUrl?: string | null;
  paymentStatus?: string;
  estimatedDelivery?: string;
  canCancel?: boolean;
  shippingAddress: ShippingAddress;
}

export interface TrackedOrder {
  orderNumber: string;
  email: string;
  fullName: string;
  status: OrderStatus;
  statusHistory: OrderStatusEvent[];
  trackingNumber: string | null;
  carrier: string | null;
  courierTrackingUrl?: string | null;
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  shippingAddress: AdminOrder["shippingAddress"];
  createdAt: string;
  estimatedDelivery: string;
}

export interface AdminSummary {
  products: number;
  activeProducts: number;
  orders: number;
  openOrders: number;
  reviews: number;
  revenueCents: number;
}

export interface ProductDraft {
  name: string;
  slug?: string;
  terrain_type: TerrainType;
  one_liner: string;
  story: string;
  perfumer_note: string;
  coordinates: string;
  elevation_range: string;
  concentration: string;
  batch_number: string;
  maceration_weeks: number;
  harvest_season: string;
  topo_seed: number;
  image_key: string;
  image_url?: string;
  image_public_id?: string;
  price_50ml_cents: number;
  price_100ml_cents: number;
  price_sample_cents: number;
  top_notes: NoteStratumItem[];
  heart_notes: NoteStratumItem[];
  base_notes: NoteStratumItem[];
  sort_order: number;
  is_active: boolean;
}

export type ProductPatch = Partial<ProductDraft>;

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
  authorName?: string;
  email?: string;
}

export interface OtpRequestResult {
  sent: boolean;
  expiresInSeconds: number;
  code?: string;
}

export function fetchProductReviews(slug: string): Promise<ReviewList> {
  return apiConnector.get<ReviewList>(API_ROUTES.reviews.product(slug));
}

export function submitProductReview(slug: string, input: ReviewInput): Promise<ReviewList> {
  return apiConnector.post<ReviewList>(API_ROUTES.reviews.product(slug), input);
}

export function trackOrder(input: { orderNumber: string; email: string }): Promise<TrackedOrder> {
  return apiConnector.post<TrackedOrder>(API_ROUTES.orders.track, input);
}

export function getMyOrders(): Promise<AdminOrder[]> {
  return apiConnector.get<AdminOrder[]>(API_ROUTES.orders.list);
}

export function getOrder(id: string): Promise<AdminOrder & { canCancel?: boolean }> {
  return apiConnector.get<AdminOrder & { canCancel?: boolean }>(API_ROUTES.orders.byNumber(id));
}

export function getSavedAddresses(): Promise<AddressListResponse> {
  return apiConnector.get<AddressListResponse>(API_ROUTES.addresses.list);
}

export function createSavedAddress(
  input: SavedAddressInput,
): Promise<AddressListResponse & { address: SavedAddress }> {
  return apiConnector.post<AddressListResponse & { address: SavedAddress }>(
    API_ROUTES.addresses.create,
    input,
  );
}

export function updateSavedAddress(
  id: string,
  input: Partial<SavedAddressInput>,
): Promise<AddressListResponse & { address: SavedAddress }> {
  return apiConnector.patch<AddressListResponse & { address: SavedAddress }>(
    API_ROUTES.addresses.update(id),
    input,
  );
}

export function deleteSavedAddress(id: string): Promise<AddressListResponse> {
  return apiConnector.delete<AddressListResponse>(API_ROUTES.addresses.remove(id));
}

export function adminGetSummary(): Promise<AdminSummary> {
  return apiConnector.get<AdminSummary>(API_ROUTES.admin.summary);
}

export function adminGetProducts(): Promise<Territory[]> {
  return apiConnector.get<Territory[]>(API_ROUTES.admin.products);
}

export function adminCreateProduct(draft: ProductDraft): Promise<Territory> {
  return apiConnector.post<Territory>(API_ROUTES.admin.products, draft);
}

export function adminUpdateProduct(slug: string, patch: ProductPatch): Promise<Territory> {
  return apiConnector.patch<Territory>(API_ROUTES.admin.product(slug), patch);
}

export function adminDeleteProduct(slug: string): Promise<{ deleted: boolean }> {
  return apiConnector.delete<{ deleted: boolean }>(API_ROUTES.admin.product(slug));
}

export interface UploadedProductImage {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
}

export function adminUploadProductImage(dataUrl: string): Promise<UploadedProductImage> {
  return apiConnector.post<UploadedProductImage>(API_ROUTES.admin.uploadProductImage, {
    dataUrl,
  });
}

export function adminGetOrders(): Promise<AdminOrder[]> {
  return apiConnector.get<AdminOrder[]>(API_ROUTES.admin.orders);
}

export function adminUpdateOrder(
  orderNumber: string,
  input: {
    status: OrderStatus;
    note?: string;
    trackingNumber?: string;
    carrier?: string;
    courierTrackingUrl?: string;
    estimatedDelivery?: string;
  },
): Promise<AdminOrder> {
  return apiConnector.patch<AdminOrder>(API_ROUTES.admin.order(orderNumber), input);
}

export function adminGetReviews(): Promise<Review[]> {
  return apiConnector.get<Review[]>(API_ROUTES.admin.reviews);
}

export function adminDeleteReview(id: string): Promise<{ deleted: boolean }> {
  return apiConnector.delete<{ deleted: boolean }>(API_ROUTES.admin.review(id));
}

export function requestOtpCode(email: string): Promise<OtpRequestResult> {
  return apiConnector.post<OtpRequestResult>(API_ROUTES.auth.otpRequest, { email });
}

// ---------------------------------------------------------------------------
// Payments & invoices
// ---------------------------------------------------------------------------

export interface PaymentCartItem {
  slug: string;
  size: string;
  quantity: number;
}

export interface PaymentOrderInput {
  email: string;
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
  savedAddressId: string;
  items: PaymentCartItem[];
}

export interface PaymentOrderResult {
  internal_order_id: string;
  orderNumber: string;
  razorpay_order_id: string;
  amount: number;
  currency: string;
  key_id: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  orderId?: string;
  orderNumber: string;
  status?: OrderStatus;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
  amountPaidCents?: number;
  alreadyPaid?: boolean;
}

export function createPaymentOrder(input: PaymentOrderInput): Promise<PaymentOrderResult> {
  return apiConnector.post<PaymentOrderResult>(API_ROUTES.payments.createOrder, input);
}

export function verifyPayment(input: {
  internal_order_id: string;
  orderNumber: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<VerifyPaymentResult> {
  return apiConnector.post<VerifyPaymentResult>(API_ROUTES.payments.verify, input);
}

export async function downloadInvoice(orderNumber: string): Promise<void> {
  const blob = await apiConnector.blob(API_ROUTES.orders.invoice(orderNumber));
  saveBlob(blob, `${orderNumber}-invoice.pdf`);
}

export function cancelOrder(
  orderNumber: string,
  reason: string,
): Promise<{ cancelled: boolean; status: OrderStatus }> {
  return apiConnector.post<{ cancelled: boolean; status: OrderStatus }>(
    API_ROUTES.orders.cancel(orderNumber),
    { reason },
  );
}

export function requestReturn(
  orderNumber: string,
  reason: string,
): Promise<{ returned: boolean; status: OrderStatus }> {
  return apiConnector.post<{ returned: boolean; status: OrderStatus }>(
    API_ROUTES.orders.requestReturn(orderNumber),
    { reason },
  );
}

// ---------------------------------------------------------------------------
// Support tickets
// ---------------------------------------------------------------------------

export const TICKET_CATEGORIES = ["Order issue", "Payment", "Product", "Refund", "Other"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = "low" | "normal" | "high" | "urgent";

export interface TicketAttachment {
  name: string;
  url: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string | null;
  senderRole: "customer" | "admin" | "system";
  senderName: string;
  message: string;
  isInternal: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string | null;
  email: string;
  name: string;
  subject: string;
  category: TicketCategory;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  attachments: TicketAttachment[];
  slaDueAt: string;
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  assignedTo?: string;
  messages?: TicketMessage[];
  slaOverdue?: boolean;
}

export interface SupportFaq {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export function getSupportFaqs(): Promise<SupportFaq[]> {
  return apiConnector.get<SupportFaq[]>(API_ROUTES.support.faqs);
}

export function createSupportTicket(input: {
  email?: string;
  name?: string;
  subject: string;
  category: TicketCategory;
  description: string;
  attachments?: TicketAttachment[];
}): Promise<SupportTicket> {
  return apiConnector.post<SupportTicket>(API_ROUTES.support.tickets, input);
}

export function lookupSupportTicket(ticketNumber: string, email: string): Promise<SupportTicket> {
  return apiConnector.post<SupportTicket>(API_ROUTES.support.lookup, { ticketNumber, email });
}

export function getMyTickets(): Promise<SupportTicket[]> {
  return apiConnector.get<SupportTicket[]>(API_ROUTES.support.mine);
}

export function getSupportTicket(ticketNumber: string, email?: string): Promise<SupportTicket> {
  return apiConnector.get<SupportTicket>(
    API_ROUTES.support.byNumber(ticketNumber),
    email ? { email } : undefined,
  );
}

export function replyToTicket(
  ticketNumber: string,
  message: string,
  email?: string,
): Promise<{ message: TicketMessage; ticket: SupportTicket }> {
  return apiConnector.post<{ message: TicketMessage; ticket: SupportTicket }>(
    API_ROUTES.support.messages(ticketNumber),
    { message, ...(email ? { email } : {}) },
  );
}

export function adminGetTickets(): Promise<SupportTicket[]> {
  return apiConnector.get<SupportTicket[]>(API_ROUTES.admin.tickets);
}

export function adminUpdateTicket(
  ticketNumber: string,
  input: { status?: TicketStatus; priority?: TicketPriority; assignedTo?: string },
): Promise<SupportTicket> {
  return apiConnector.patch<SupportTicket>(API_ROUTES.admin.ticket(ticketNumber), input);
}

export function adminReplyTicket(
  ticketNumber: string,
  message: string,
  options?: { isInternal?: boolean },
): Promise<{ message: TicketMessage; ticket: SupportTicket }> {
  return apiConnector.post<{ message: TicketMessage; ticket: SupportTicket }>(
    API_ROUTES.support.messages(ticketNumber),
    { message, ...(options?.isInternal ? { isInternal: true } : {}) },
  );
}

// ---------------------------------------------------------------------------
// Review moderation & refunds
// ---------------------------------------------------------------------------

export type ReviewModerationStatus = "pending" | "approved" | "rejected" | "flagged";

export function adminModerateReview(
  id: string,
  input: { status: ReviewModerationStatus; adminNote?: string },
): Promise<Review> {
  return apiConnector.patch<Review>(API_ROUTES.admin.review(id), input);
}

export interface AdminRefundResult {
  refund: { id: string; amountCents: number; status: string; reason: string };
  order: AdminOrder;
}

export function adminRefundOrder(
  orderNumber: string,
  input: { amountCents?: number; reason?: string },
): Promise<AdminRefundResult> {
  return apiConnector.post<AdminRefundResult>(API_ROUTES.admin.orderRefund(orderNumber), input);
}

export function adminRegenerateInvoice(
  orderNumber: string,
): Promise<{ invoiceNumber: string; invoiceUrl: string }> {
  return apiConnector.post<{ invoiceNumber: string; invoiceUrl: string }>(
    API_ROUTES.admin.orderInvoiceRegenerate(orderNumber),
  );
}

export interface AdminInvoiceResult {
  invoiceNumber: string;
  invoiceUrl: string;
  emailed?: boolean;
}

export function adminResendInvoice(orderNumber: string): Promise<AdminInvoiceResult> {
  return apiConnector.post<AdminInvoiceResult>(API_ROUTES.admin.orderInvoiceResend(orderNumber));
}

// ---------------------------------------------------------------------------
// Admin analytics
// ---------------------------------------------------------------------------

export interface ProductLoveRow {
  slug: string;
  name: string;
  views: number;
  wishlists: number;
  cartAdds: number;
  purchases: number;
  avgRating: number;
  loveScore: number;
  conversionRate: number;
}

export interface AnalyticsDashboard {
  range: { from: string; to: string; preset: "today" | "7d" | "30d" | "90d" | "custom" };
  traffic: {
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    bounceRate: number;
    avgSessionDurationSeconds: number;
    realtimeVisitors: number;
    devices: Array<{ name: string; count: number }>;
    sources: Array<{ name: string; count: number }>;
    topPaths: Array<{ name: string; count: number }>;
  };
  productLove: {
    top: ProductLoveRow[];
    all: ProductLoveRow[];
    funnel: { views: number; cartAdds: number; checkouts: number; purchases: number };
    bestSellers: ProductLoveRow[];
    lowConverting: ProductLoveRow[];
    sentiment: { positive: number; neutral: number; negative: number; totalReviews: number };
  };
  kpis: {
    revenueCents: number;
    orders: { today: number; week: number; month: number; inRange: number };
    newCustomers: number;
    returningCustomers: number;
    repeatPurchaseRate: number;
    customerLifetimeValueCents: number;
    averageOrderValueCents: number;
    cartAbandonmentRate: number;
  };
  series: Array<{
    date: string;
    pageViews: number;
    sessions: number;
    orders: number;
    revenueCents: number;
  }>;
}

export type AnalyticsRangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export function adminGetAnalytics(range?: {
  range?: AnalyticsRangePreset;
  from?: string;
  to?: string;
}): Promise<AnalyticsDashboard> {
  return apiConnector.get<AnalyticsDashboard>(API_ROUTES.admin.analytics, {
    range: range?.range,
    from: range?.from,
    to: range?.to,
  });
}

export type AnalyticsEventType =
  | "page_view"
  | "product_view"
  | "wishlist_add"
  | "add_to_cart"
  | "checkout_start"
  | "purchase"
  | "search"
  | "signup"
  | "login"
  | "review_submitted"
  | "ticket_created";

export interface AnalyticsEventInput {
  eventType: AnalyticsEventType;
  sessionId?: string;
  productSlug?: string;
  path?: string;
  referrer?: string;
  metadata?: Record<string, unknown>;
}

export function trackAnalyticsEvents(events: AnalyticsEventInput[]): Promise<{ received: number }> {
  return apiConnector.post<{ received: number }>(API_ROUTES.analytics.events, { events });
}
