export type TerrainType = "Coastal" | "Woodland" | "Mineral" | "Floral";

export const TERRAIN_TYPES: readonly TerrainType[] = ["Coastal", "Woodland", "Mineral", "Floral"];

export type BottleSize = "50ml" | "100ml" | "5ml" | "5x5ml";

export interface NoteStratumItem {
  name: string;
  percentage: number;
  origin: string;
}

export interface Territory {
  id: string;
  slug: string;
  name: string;
  terrain_type: TerrainType;
  is_active?: boolean;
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
}

export interface JournalPost {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  reading_time_minutes: number;
  published_date: string;
  coordinates: string;
  image_key: string;
  excerpt: string;
  pull_quote: string;
  body_paragraphs: string[];
  sort_order: number;
}

export interface WornQuote {
  id: string;
  quote: string;
  wearer_name: string;
  wearer_role: string;
  territory_slug: string;
  territory_name: string;
  sort_order: number;
}

export interface SurveyOption {
  id: string;
  label: string;
  detail: string;
  weights: Record<string, number>;
}

export interface SurveyStep {
  stepNumber: string;
  prompt: string;
  subtitle: string;
  options: SurveyOption[];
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

export interface StoredOrderItem {
  slug: string;
  name: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
  /** GST included in the line total, in cents. */
  taxCents?: number;
}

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

export const CANCELLABLE_STATUSES: readonly OrderStatus[] = [
  "Placed",
  "Confirmed",
  "Processing",
  "Packed",
];

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note: string;
}

export type PaymentStatus =
  "pending" | "paid" | "failed" | "refunded" | "partially_refunded" | "paid_on_delivery";

export interface RefundRecord {
  id: string;
  amountCents: number;
  reason: string;
  status: string;
  razorpayRefundId?: string;
  createdAt: string;
  createdBy?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  email: string;
  fullName: string;
  shippingAddress: ShippingAddress;
  items: StoredOrderItem[];
  subtotalCents: number;
  shippingCents: number;
  taxCents?: number;
  discountCents?: number;
  totalCents: number;
  currency?: string;
  status: OrderStatus;
  statusHistory: OrderStatusEvent[];
  paymentStatus?: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountPaidCents?: number;
  paidAt?: string;
  razorpayRefunds?: RefundRecord[];
  invoiceNumber?: string;
  invoiceUrl?: string;
  invoicePdfUrl?: string;
  invoiceToken?: string;
  invoiceGeneratedAt?: string;
  trackingNumber?: string;
  carrier?: string;
  courierTrackingUrl?: string;
  estimatedDelivery?: string;
  courierEventKeys?: string[];
  cancelReason?: string;
  returnReason?: string;
  createdAt: string;
  updatedAt?: string;
}

export type UserRole = "customer" | "admin";

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  /** Legacy scrypt salt. New accounts use bcrypt and leave this empty. */
  passwordSalt: string;
  /** bcrypt hash (preferred) or legacy scrypt hash. */
  passwordHash: string;
  emailVerified?: boolean;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  addresses?: SavedAddress[];
  createdAt: string;
}

export type ReviewStatus = "pending" | "approved" | "rejected" | "flagged";

export interface Review {
  id: string;
  productSlug: string;
  productId?: string;
  orderId?: string;
  userId: string | null;
  authorName: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  images?: string[];
  isVerified?: boolean;
  status?: ReviewStatus;
  helpfulUserIds?: string[];
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface ReviewList {
  reviews: Review[];
  summary: ReviewSummary;
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
  sort?: string;
}

export interface Subscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface OrderConfirmation {
  orderNumber: string;
  email: string;
  fullName: string;
  subtotalCents: number;
  shippingCents: number;
  taxCents?: number;
  totalCents: number;
  currency?: string;
  paymentStatus?: PaymentStatus;
  invoiceUrl?: string | null;
  createdAt: string;
  items: StoredOrderItem[];
}

// ---------------------------------------------------------------------------
// Auth, OTP, and security records
// ---------------------------------------------------------------------------

export type OtpPurpose = "signup" | "login" | "reset";

export interface OtpRecord {
  id: string;
  email: string;
  purpose: OtpPurpose;
  otpHash: string;
  expiresAt: string;
  attempts: number;
  createdAt: string;
  ip: string;
  consumedAt?: string;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
  remember: boolean;
  revokedAt?: string;
  replacedBy?: string;
}

export interface LoginAttempt {
  id: string;
  email: string;
  ip: string;
  success: boolean;
  reason?: string;
  createdAt: string;
}

export interface PaymentAuditEvent {
  id: string;
  eventId?: string;
  orderNumber?: string;
  type: string;
  payload: unknown;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Customer support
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

export interface Ticket {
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
  assignedTo?: string;
  slaDueAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string | null;
  senderRole: UserRole | "system";
  senderName: string;
  message: string;
  isInternal: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export const ANALYTICS_EVENT_TYPES = [
  "page_view",
  "product_view",
  "wishlist_add",
  "add_to_cart",
  "checkout_start",
  "purchase",
  "search",
  "signup",
  "login",
  "review_submitted",
  "ticket_created",
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export interface AnalyticsEvent {
  id: string;
  userId: string | null;
  sessionId: string;
  eventType: AnalyticsEventType;
  productSlug?: string;
  path?: string;
  metadata?: Record<string, unknown>;
  userAgent?: string;
  ip?: string;
  country?: string;
  device?: "desktop" | "mobile" | "tablet" | "unknown";
  referrer?: string;
  createdAt: string;
}
