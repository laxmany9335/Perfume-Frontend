import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(serverRoot, ".env") });

function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readFloat(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  return raw.trim().toLowerCase() === "true";
}

const nodeEnv = process.env.NODE_ENV?.trim() || "development";
const isProduction = nodeEnv === "production";

function readList(name: string, fallback: string[]): string[] {
  const raw = process.env[name];
  if (!raw) return fallback;
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export const config = {
  nodeEnv,
  isProduction,
  port: readInt("PORT", 4000),
  appUrl: (process.env.APP_URL?.trim() || "http://localhost:8080").replace(/\/+$/, ""),
  apiPublicUrl: (process.env.API_PUBLIC_URL?.trim() || "http://localhost:4000").replace(/\/+$/, ""),
  corsOrigins: readList("CORS_ORIGIN", [
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]),
  corsAllowAll: process.env.CORS_ORIGIN?.trim() === "*",
  trustProxy: readBool("TRUST_PROXY", false),
  rateLimitDisabled: readBool("RATE_LIMIT_DISABLED", false),
  logRequests: process.env.LOG_REQUESTS?.trim() !== "false",
  authSecret: process.env.AUTH_SECRET?.trim() || "dev-insecure-secret-change-me",
  accessTokenTtlSeconds: readInt("ACCESS_TOKEN_TTL_SECONDS", 15 * 60),
  refreshTokenTtlSeconds: readInt("REFRESH_TOKEN_TTL_SECONDS", 7 * 24 * 60 * 60),
  refreshTokenRememberTtlSeconds: readInt("REFRESH_TOKEN_REMEMBER_TTL_SECONDS", 30 * 24 * 60 * 60),
  cookieName: process.env.REFRESH_COOKIE_NAME?.trim() || "gop_refresh",
  cookieSecure: readBool("COOKIE_SECURE", isProduction),
  dataFile: path.resolve(serverRoot, process.env.DATA_FILE?.trim() || "./data/db.json"),
  adminEmail: (process.env.ADMIN_EMAIL?.trim() || "admin@gameofperfumes.com").toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD?.trim() || "admin12345",
  adminName: process.env.ADMIN_NAME?.trim() || "Atelier Admin",
  otpTtlSeconds: readInt("OTP_TTL_SECONDS", 5 * 60),
  otpMaxAttempts: readInt("OTP_MAX_ATTEMPTS", 5),
  otpPerHourPerEmail: readInt("OTP_PER_HOUR_PER_EMAIL", 5),
  otpPerHourPerIp: readInt("OTP_PER_HOUR_PER_IP", 20),
  otpPepper: process.env.OTP_PEPPER?.trim() || process.env.AUTH_SECRET?.trim() || "otp-dev-pepper",
  exposeOtpCode: readBool("OTP_DEV_CODE", !isProduction),
  bcryptRounds: readInt("BCRYPT_ROUNDS", 12),
  loginMaxFailures: readInt("LOGIN_MAX_FAILURES", 5),
  loginLockMinutes: readInt("LOGIN_LOCK_MINUTES", 15),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY?.trim() || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || "",
  cloudinaryFolder: process.env.CLOUDINARY_FOLDER?.trim() || "gameofperfumes/products",
  smtpHost: process.env.SMTP_HOST?.trim() || process.env.NODEMAILER_HOST?.trim() || "",
  smtpPort: readInt("SMTP_PORT", readInt("NODEMAILER_PORT", 587)),
  smtpSecure: readBool("SMTP_SECURE", false),
  smtpUser: process.env.SMTP_USER?.trim() || process.env.NODEMAILER_EMAIL?.trim() || "",
  smtpPass: process.env.SMTP_PASS?.trim() || process.env.NODEMAILER_PASSWORD?.trim() || "",
  mailFromName: process.env.MAIL_FROM_NAME?.trim() || "gameofperfumes",
  mailFromEmail:
    process.env.MAIL_FROM_EMAIL?.trim() ||
    process.env.NODEMAILER_EMAIL?.trim() ||
    "no-reply@gameofperfumes.com",
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || "care@gameofperfumes.com",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID?.trim() || process.env.RAZORPAY_KEY?.trim() || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "",
  razorpayCurrency: process.env.RAZORPAY_CURRENCY?.trim() || "INR",
  paymentDemoMode: readBool("PAYMENT_DEMO_MODE", false),
  courierWebhookToken: process.env.COURIER_WEBHOOK_TOKEN?.trim() || "",
  shiprocketWebhookToken: process.env.SHIPROCKET_WEBHOOK_TOKEN?.trim() || "",
  delhiveryWebhookToken: process.env.DELHIVERY_WEBHOOK_TOKEN?.trim() || "",
  invoice: {
    companyName: process.env.COMPANY_NAME?.trim() || "gameofperfumes",
    address:
      process.env.COMPANY_ADDRESS?.trim() ||
      "The Perfume Atelier, 14 Stone Road, Pune, Maharashtra 411001, India",
    gstin: process.env.COMPANY_GSTIN?.trim() || "27AABCU9603R1ZM",
    email: process.env.COMPANY_EMAIL?.trim() || "care@gameofperfumes.com",
    phone: process.env.COMPANY_PHONE?.trim() || "+91 20 4000 0000",
    logoPath: process.env.COMPANY_LOGO_PATH?.trim() || "",
    gstRate: readFloat("GST_RATE", 0.18),
    storageDir: path.resolve(serverRoot, process.env.INVOICE_STORAGE_DIR?.trim() || "./storage"),
    s3Bucket: process.env.S3_BUCKET?.trim() || "",
    s3Region: process.env.S3_REGION?.trim() || "ap-south-1",
    s3Prefix: process.env.S3_PREFIX?.trim() || "invoices",
  },
  ga4MeasurementId: process.env.GA4_MEASUREMENT_ID?.trim() || "",
} as const;

export type AppConfig = typeof config;
