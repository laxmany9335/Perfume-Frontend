import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { ApiError } from "./http.js";
import { store } from "./store.js";
import type { OtpPurpose, OtpRecord } from "../types.js";

const DISPOSABLE_DOMAINS = new Set(
  [
    "mailinator.com",
    "guerrillamail.com",
    "guerrillamail.net",
    "sharklasers.com",
    "10minutemail.com",
    "10minutemail.net",
    "tempmail.com",
    "temp-mail.org",
    "temp-mail.io",
    "throwawaymail.com",
    "yopmail.com",
    "yopmail.fr",
    "trashmail.com",
    "trashmail.de",
    "dispostable.com",
    "fakeinbox.com",
    "getnada.com",
    "maildrop.cc",
    "mintemail.com",
    "spamgourmet.com",
    "mailnesia.com",
    "mohmal.com",
    "emailondeck.com",
    "burnermail.io",
    "inboxkitten.com",
    "moakt.com",
    "tmailinator.com",
    "tempr.email",
    "discard.email",
    "mailcatch.com",
  ].map((domain) => domain.toLowerCase()),
);

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isDisposableEmail(email: string): boolean {
  const domain = normalizeEmail(email).split("@")[1];
  if (!domain) return false;
  return DISPOSABLE_DOMAINS.has(domain);
}

export function assertEmailAllowed(email: string): void {
  if (isDisposableEmail(email)) {
    throw new ApiError(
      400,
      "Disposable email addresses are not supported. Use a permanent address.",
      "disposable_email",
    );
  }
}

function otpHash(email: string, purpose: OtpPurpose, code: string): string {
  return createHmac("sha256", config.otpPepper)
    .update(`${purpose}:${normalizeEmail(email)}:${code}`)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export interface OtpRequestResult {
  expiresInSeconds: number;
  code?: string;
}

export function requestOtp(email: string, purpose: OtpPurpose, ip: string): OtpRequestResult {
  const normalized = normalizeEmail(email);
  assertEmailAllowed(normalized);

  const now = Date.now();
  const recent = store.findLatestOtp(normalized, purpose);
  if (recent && now - new Date(recent.createdAt).getTime() < 30_000) {
    throw new ApiError(
      429,
      "A code was just sent. Wait 30 seconds before requesting another.",
      "otp_rate_limited",
    );
  }

  const hourAgo = new Date(now - 60 * 60 * 1000).toISOString();
  if (store.countOtpsSince(normalized, hourAgo) >= config.otpPerHourPerEmail) {
    throw new ApiError(
      429,
      "Too many codes requested for this email. Try again in an hour.",
      "otp_email_limit",
    );
  }
  if (store.countOtpsByIpSince(ip, hourAgo) >= config.otpPerHourPerIp) {
    throw new ApiError(
      429,
      "Too many codes requested from this network. Try again later.",
      "otp_ip_limit",
    );
  }

  if (recent) {
    store.updateOtp({ ...recent, consumedAt: new Date().toISOString() });
  }

  const code = String(randomInt(100_000, 1_000_000));
  store.addOtp({
    id: randomUUID(),
    email: normalized,
    purpose,
    otpHash: otpHash(normalized, purpose, code),
    expiresAt: new Date(now + config.otpTtlSeconds * 1000).toISOString(),
    attempts: 0,
    createdAt: new Date(now).toISOString(),
    ip,
  });

  console.log(`[otp] ${purpose} code for ${normalized} generated (valid ${config.otpTtlSeconds}s)`);

  if (config.exposeOtpCode) {
    return { expiresInSeconds: config.otpTtlSeconds, code };
  }
  return { expiresInSeconds: config.otpTtlSeconds };
}

export function verifyOtp(email: string, code: string, purpose: OtpPurpose): OtpRecord {
  const normalized = normalizeEmail(email);
  const entry = store.findLatestOtp(normalized, purpose);
  if (!entry) {
    throw new ApiError(401, "That code is invalid or expired", "invalid_otp");
  }

  if (Date.now() > new Date(entry.expiresAt).getTime()) {
    store.updateOtp({ ...entry, consumedAt: new Date().toISOString() });
    throw new ApiError(401, "That code is invalid or expired", "invalid_otp");
  }

  if (entry.attempts >= config.otpMaxAttempts) {
    store.updateOtp({ ...entry, consumedAt: new Date().toISOString() });
    throw new ApiError(429, "Too many incorrect attempts. Request a new code.", "otp_attempts");
  }

  const candidate = otpHash(normalized, purpose, code.trim());
  if (!safeEqualHex(candidate, entry.otpHash)) {
    store.updateOtp({ ...entry, attempts: entry.attempts + 1 });
    throw new ApiError(401, "That code is invalid or expired", "invalid_otp");
  }

  store.updateOtp({ ...entry, consumedAt: new Date().toISOString() });
  return entry;
}

// ---------------------------------------------------------------------------
// Short-lived tokens issued after OTP verification
// ---------------------------------------------------------------------------

export type OtpAction = "signup" | "reset";

interface ActionTokenPayload {
  sub: string;
  act: OtpAction;
  exp: number;
}

export function signOtpActionToken(email: string, action: OtpAction): string {
  const payload: ActionTokenPayload = {
    sub: normalizeEmail(email),
    act: action,
    exp: Math.floor(Date.now() / 1000) + 10 * 60,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", config.authSecret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyOtpActionToken(token: string, action: OtpAction): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;
  const expected = createHmac("sha256", config.authSecret).update(encoded).digest("base64url");
  const provided = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (provided.length !== expectedBuffer.length || !timingSafeEqual(provided, expectedBuffer)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<ActionTokenPayload>;
    if (
      typeof parsed.sub !== "string" ||
      parsed.act !== action ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}
