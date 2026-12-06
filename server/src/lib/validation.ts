import { z } from "zod";
import {
  ANALYTICS_EVENT_TYPES,
  ORDER_STATUSES,
  TICKET_CATEGORIES,
  TICKET_STATUSES,
} from "../types.js";

export const bottleSizeSchema = z.enum(["50ml", "100ml", "5ml", "5x5ml"]);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .refine((value) => /[A-Z]/.test(value), "Add at least one uppercase letter")
  .refine((value) => /[0-9]/.test(value), "Add at least one number")
  .refine((value) => /[^A-Za-z0-9]/.test(value), "Add at least one special character");

export const orderItemSchema = z.object({
  slug: z.string().min(1).max(80),
  size: bottleSizeSchema,
  quantity: z.number().int().min(1).max(20),
});

export const submitOrderSchema = z.object({
  savedAddressId: z.string().trim().min(1, "Select a saved delivery address").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  line1: z.string().trim().min(3, "Enter a street address").max(200),
  line2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "Enter a city").max(100),
  region: z.string().trim().min(2, "Enter a state or region").max(100),
  postalCode: z.string().trim().min(3, "Enter a postal code").max(24),
  country: z.string().trim().min(2, "Enter a country").max(100),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  saveAddress: z.boolean().optional().default(false),
  items: z.array(orderItemSchema).min(1, "Your bag is empty"),
});

export type SubmitOrderInput = z.infer<typeof submitOrderSchema>;

export const savedAddressSchema = z.object({
  label: z.string().trim().min(1).max(40).optional().default("Home"),
  fullName: z.string().trim().min(2, "Enter the recipient name").max(120),
  phone: z.string().trim().max(30).optional().default(""),
  line1: z.string().trim().min(3, "Enter a street address").max(200),
  line2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "Enter a city").max(100),
  region: z.string().trim().min(2, "Enter a state or region").max(100),
  postalCode: z.string().trim().min(3, "Enter a postal code").max(24),
  country: z.string().trim().min(2, "Enter a country").max(100),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional().default(false),
});

export const savedAddressUpdateSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  fullName: z.string().trim().min(2, "Enter the recipient name").max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  line1: z.string().trim().min(3, "Enter a street address").max(200).optional(),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter a city").max(100).optional(),
  region: z.string().trim().min(2, "Enter a state or region").max(100).optional(),
  postalCode: z.string().trim().min(3, "Enter a postal code").max(24).optional(),
  country: z.string().trim().min(2, "Enter a country").max(100).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional(),
});

export type SavedAddressInput = z.infer<typeof savedAddressSchema>;

export const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: passwordSchema,
  name: z.string().trim().min(2, "Enter your full name").max(120).optional(),
  fullName: z.string().trim().min(2, "Enter your full name").max(120).optional(),
  signupToken: z.string().min(10).max(2000).optional(),
  otp_token: z.string().min(10).max(2000).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(128),
  remember: z.boolean().optional().default(false),
});

export const otpPurposeSchema = z.enum(["signup", "login", "reset"]);

export const sendOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  purpose: otpPurposeSchema.optional(),
});

export const verifyOtpSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit code")
      .optional(),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit code")
      .optional(),
    purpose: otpPurposeSchema.optional(),
    fullName: z.string().trim().max(120).optional(),
    name: z.string().trim().max(120).optional(),
    remember: z.boolean().optional().default(false),
  })
  .refine((value) => Boolean(value.otp || value.code), {
    message: "Enter the 6-digit code",
    path: ["otp"],
  });

export const resetPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  resetToken: z.string().min(10).max(2000),
  password: passwordSchema,
});

export const surveyRecommendSchema = z.object({
  answers: z.array(z.string().min(1)).min(1).max(10),
});

export const territoryQuerySchema = z.object({
  terrain: z.enum(["Coastal", "Woodland", "Mineral", "Floral"]).optional(),
});

const noteItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  percentage: z.number().min(0).max(100),
  origin: z.string().trim().max(120).default(""),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name").max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and dashes")
    .optional(),
  terrain_type: z.enum(["Coastal", "Woodland", "Mineral", "Floral"]),
  one_liner: z.string().trim().min(2, "Add a one-line summary").max(240),
  story: z.string().trim().max(4000).optional().default(""),
  perfumer_note: z.string().trim().max(1000).optional().default(""),
  coordinates: z.string().trim().max(80).optional().default(""),
  elevation_range: z.string().trim().max(80).optional().default(""),
  concentration: z.string().trim().max(80).optional().default("32% Extrait"),
  batch_number: z.string().trim().max(40).optional().default(""),
  maceration_weeks: z.number().int().min(0).max(104).optional().default(12),
  harvest_season: z.string().trim().max(80).optional().default(""),
  topo_seed: z.number().int().min(0).max(9999).optional().default(1),
  image_key: z.string().trim().max(80).optional().default("malabar-salt"),
  image_url: z
    .string()
    .trim()
    .url("Enter a valid image URL")
    .max(1000)
    .optional()
    .or(z.literal("")),
  image_public_id: z.string().trim().max(200).optional().or(z.literal("")),
  price_50ml_cents: z.number().int().min(0).max(10_000_000),
  price_100ml_cents: z.number().int().min(0).max(10_000_000),
  price_sample_cents: z.number().int().min(0).max(10_000_000),
  top_notes: z.array(noteItemSchema).max(12).optional().default([]),
  heart_notes: z.array(noteItemSchema).max(12).optional().default([]),
  base_notes: z.array(noteItemSchema).max(12).optional().default([]),
  sort_order: z.number().int().min(0).max(9999).optional().default(100),
  is_active: z.boolean().optional().default(true),
});

export const productUpdateSchema = productCreateSchema.partial();

export const productImageUploadSchema = z.object({
  dataUrl: z.string().min(1, "Choose an image to upload").max(20_000_000),
});

export const reviewCreateSchema = z
  .object({
    rating: z.number().int().min(1, "Choose a rating").max(5),
    title: z.string().trim().min(2, "Add a short title").max(120),
    body: z.string().trim().min(10, "Share at least a sentence").max(2000).optional(),
    comment: z.string().trim().min(10, "Share at least a sentence").max(2000).optional(),
    images: z.array(z.string().url("Images must be valid URLs")).max(4).optional().default([]),
  })
  .refine((value) => Boolean(value.body || value.comment), {
    message: "Share at least a sentence",
    path: ["comment"],
  });

export const reviewUpdateSchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    title: z.string().trim().min(2).max(120).optional(),
    body: z.string().trim().min(10).max(2000).optional(),
    comment: z.string().trim().min(10).max(2000).optional(),
    images: z.array(z.string().url()).max(4).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Nothing to update");

export const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(8),
  sort: z.enum(["recent", "highest", "lowest", "helpful"]).optional().default("recent"),
  status: z.enum(["pending", "approved", "rejected", "flagged", "all"]).optional(),
});

export const reviewModerationSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "flagged"]),
  adminNote: z.string().trim().max(500).optional(),
});

export const orderTrackSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  email: z.string().trim().email("Enter a valid email address"),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(300).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  carrier: z.string().trim().max(80).optional(),
  courierTrackingUrl: z.string().trim().url().max(1000).optional().or(z.literal("")),
  estimatedDelivery: z.string().trim().datetime().optional().or(z.literal("")),
});

export const orderCancelSchema = z.object({
  reason: z.string().trim().min(3, "Tell us why you are cancelling").max(500),
});

export const orderReturnSchema = z.object({
  reason: z.string().trim().min(3, "Tell us why you are returning").max(500),
});

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export const createPaymentOrderSchema = submitOrderSchema;

export const verifyPaymentSchema = z
  .object({
    orderNumber: z.string().trim().min(1).max(40).optional(),
    internal_order_id: z.string().trim().min(1).max(120).optional(),
    razorpay_order_id: z.string().trim().min(1).max(200),
    razorpay_payment_id: z.string().trim().min(1).max(200),
    razorpay_signature: z.string().trim().min(1).max(400),
  })
  .refine((value) => Boolean(value.orderNumber || value.internal_order_id), {
    message: "Order reference is required",
  });

export const refundSchema = z.object({
  amountCents: z.number().int().min(1).max(10_000_000).optional(),
  reason: z.string().trim().min(3).max(500).optional().default("Customer refund"),
});

// ---------------------------------------------------------------------------
// Support
// ---------------------------------------------------------------------------

export const ticketCreateSchema = z.object({
  subject: z.string().trim().min(4, "Add a subject").max(160),
  category: z.enum(TICKET_CATEGORIES),
  description: z.string().trim().min(20, "Describe the issue in a little more detail").max(5000),
  email: z.string().trim().email("Enter a valid email address").optional(),
  name: z.string().trim().min(2).max(120).optional(),
  attachments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        url: z.string().url("Attachment URL is invalid").max(2000),
      }),
    )
    .max(5)
    .optional()
    .default([]),
});

export const ticketReplySchema = z.object({
  message: z.string().trim().min(1, "Write a reply").max(5000),
  isInternal: z.boolean().optional().default(false),
});

export const ticketUpdateSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  assignedTo: z.string().trim().max(120).optional().or(z.literal("")),
});

export const ticketAttachmentSchema = z.object({
  dataUrl: z.string().min(1).max(20_000_000),
  name: z.string().trim().min(1).max(160),
});

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export const analyticsEventSchema = z.object({
  eventType: z.enum(ANALYTICS_EVENT_TYPES),
  sessionId: z.string().trim().min(8).max(100).optional(),
  productSlug: z.string().trim().max(80).optional(),
  path: z.string().trim().max(300).optional(),
  referrer: z.string().trim().max(1000).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const analyticsBatchSchema = z.object({
  events: z.array(analyticsEventSchema).min(1).max(30),
});

export const analyticsRangeSchema = z.object({
  range: z.enum(["today", "7d", "30d", "90d", "custom"]).optional().default("30d"),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
