import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import {
  createRefreshToken,
  hashPassword,
  hashRefreshToken,
  passwordMeetsPolicy,
  refreshTokenCookieOptions,
  signToken,
  toPublicUser,
  userSessionPayload,
  verifyPassword,
  verifyToken,
} from "../lib/auth.js";
import { recordAnalyticsEvent } from "../lib/analytics.js";
import { sendOtpEmail, sendWelcomeEmail } from "../lib/email.js";
import { ApiError, asyncHandler } from "../lib/http.js";
import {
  assertEmailAllowed,
  normalizeEmail,
  requestOtp,
  signOtpActionToken,
  verifyOtp,
  verifyOtpActionToken,
} from "../lib/otp.js";
import {
  clientIp,
  deviceFromUserAgent,
  originAllowed,
  parseCookies,
  userAgent,
} from "../lib/request.js";
import { store } from "../lib/store.js";
import type { OtpPurpose, User } from "../types.js";
import {
  loginSchema,
  otpPurposeSchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from "../lib/validation.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
  loginLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
  refreshLimiter,
  registerLimiter,
} from "../middleware/rateLimit.js";

export const authRouter = Router();

function isProd(): boolean {
  return config.isProduction;
}

function setRefreshCookie(res: Response, raw: string, remember: boolean): void {
  res.cookie(config.cookieName, raw, refreshTokenCookieOptions(remember));
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/api/auth",
  });
}

function issueSession(
  res: Response,
  user: User,
  remember: boolean,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const session = userSessionPayload(user);
  const refresh = createRefreshToken(user.id, remember);
  setRefreshCookie(res, refresh.raw, remember);
  return { ...session, ...extra };
}

function requireCookieRequest(req: Request): void {
  const supplied = req.headers["x-requested-with"];
  if (typeof supplied !== "string" || supplied.toLowerCase() !== "gop-storefront") {
    throw new ApiError(403, "Missing CSRF protection header", "csrf_failed");
  }
  const origin = req.headers.origin;
  if (typeof origin === "string" && !originAllowed(origin)) {
    throw new ApiError(403, "Origin is not allowed", "csrf_failed");
  }
}

function recordLogin(user: User, req: Request, success: boolean, reason?: string): void {
  store.addLoginAttempt({
    id: randomUUID(),
    email: user.email,
    ip: clientIp(req),
    success,
    reason,
    createdAt: new Date().toISOString(),
  });
}

function markLoginSuccess(user: User): User {
  return store.updateUser({
    ...user,
    failedLoginAttempts: 0,
    lockedUntil: undefined,
    lastLoginAt: new Date().toISOString(),
    emailVerified: true,
  });
}

function inferPurpose(req: Request, email: string, requested?: OtpPurpose): OtpPurpose {
  if (requested) return requested;
  const body = req.body as { purpose?: unknown } | undefined;
  if (typeof body?.purpose === "string" && otpPurposeSchema.safeParse(body.purpose).success) {
    return body.purpose as OtpPurpose;
  }
  return store.findUserByEmail(email) ? "login" : "signup";
}

authRouter.post(
  "/auth/send-otp",
  otpRequestLimiter,
  asyncHandler(async (req, res) => {
    const data = sendOtpSchema.parse(req.body);
    const email = normalizeEmail(data.email);
    assertEmailAllowed(email);
    const purpose = inferPurpose(req, email, data.purpose);

    if (purpose === "signup" && store.findUserByEmail(email)) {
      throw new ApiError(
        409,
        "An account with this email already exists. Sign in instead.",
        "email_taken",
      );
    }
    if (purpose === "login" && !store.findUserByEmail(email)) {
      throw new ApiError(404, "No account found for that email", "account_not_found");
    }

    if (purpose === "reset" && !store.findUserByEmail(email)) {
      // Do not reveal whether the account exists.
      res.json({ sent: true, expiresInSeconds: config.otpTtlSeconds, purpose });
      return;
    }

    const result = requestOtp(email, purpose, clientIp(req));
    try {
      if (!isProd() && config.exposeOtpCode) {
        console.log(`[otp] ${purpose} code for ${email}: ${result.code}`);
      }
      await sendOtpEmail(email, result.code ?? "", purpose);
    } catch (error) {
      console.error("[auth] Could not send OTP email", error);
      if (config.smtpHost) {
        throw new ApiError(502, "Could not send the verification email", "email_send_failed");
      }
    }

    res.json({
      sent: true,
      expiresInSeconds: result.expiresInSeconds,
      purpose,
      ...(result.code ? { code: result.code } : {}),
    });
  }),
);

// Backwards-compatible alias used by the original storefront.
authRouter.post(
  "/auth/otp/request",
  otpRequestLimiter,
  asyncHandler(async (req, res) => {
    const data = sendOtpSchema.parse(req.body);
    const email = normalizeEmail(data.email);
    assertEmailAllowed(email);
    const purpose = inferPurpose(req, email, data.purpose);

    if (purpose === "signup" && store.findUserByEmail(email)) {
      throw new ApiError(409, "An account with this email already exists", "email_taken");
    }
    if (purpose === "login" && !store.findUserByEmail(email)) {
      throw new ApiError(404, "No account found for that email", "account_not_found");
    }
    if (purpose === "reset" && !store.findUserByEmail(email)) {
      res.json({ sent: true, expiresInSeconds: config.otpTtlSeconds, purpose });
      return;
    }

    const result = requestOtp(email, purpose, clientIp(req));
    try {
      if (!isProd() && config.exposeOtpCode) {
        console.log(`[otp] ${purpose} code for ${email}: ${result.code}`);
      }
      await sendOtpEmail(email, result.code ?? "", purpose);
    } catch (error) {
      console.error("[auth] Could not send OTP email", error);
      if (config.smtpHost) {
        throw new ApiError(502, "Could not send the verification email", "email_send_failed");
      }
    }
    res.json({
      sent: true,
      expiresInSeconds: result.expiresInSeconds,
      purpose,
      ...(result.code ? { code: result.code } : {}),
    });
  }),
);

async function verifyOtpHandler(req: Request, res: Response): Promise<void> {
  const data = verifyOtpSchema.parse(req.body);
  const email = normalizeEmail(data.email);
  const otp = (data.otp ?? data.code)!;
  const purpose = inferPurpose(req, email, data.purpose);

  verifyOtp(email, otp, purpose);
  const user = store.findUserByEmail(email);

  if (purpose === "reset") {
    if (!user) {
      throw new ApiError(401, "That code is invalid or expired", "invalid_otp");
    }
    res.json({
      verified: true,
      purpose,
      resetToken: signOtpActionToken(email, "reset"),
    });
    return;
  }

  if (purpose === "signup") {
    if (user) {
      throw new ApiError(
        409,
        "An account with this email already exists. Sign in instead.",
        "email_taken",
      );
    }
    const signupToken = signOtpActionToken(email, "signup");
    res.json({
      verified: true,
      purpose,
      signupToken,
      otp_token: signupToken,
    });
    return;
  }

  // Login OTP
  if (!user) {
    throw new ApiError(404, "No account found for that email", "account_not_found");
  }
  const updated = markLoginSuccess(user);
  store.claimGuestOrdersForUser(updated.id, updated.email);
  recordLogin(updated, req, true);
  const ua = userAgent(req);
  recordAnalyticsEvent({
    eventType: "login",
    userId: updated.id,
    userAgent: ua,
    device: deviceFromUserAgent(ua),
    ip: clientIp(req),
    metadata: { method: "otp" },
  });
  res.json(issueSession(res, updated, data.remember, { method: "otp" }));
}

authRouter.post("/auth/verify-otp", otpVerifyLimiter, asyncHandler(verifyOtpHandler));
authRouter.post("/auth/otp/verify", otpVerifyLimiter, asyncHandler(verifyOtpHandler));

// Explicit login-OTP endpoint: forces the login purpose regardless of body.
authRouter.post(
  "/auth/login-otp",
  otpVerifyLimiter,
  asyncHandler(async (req, res) => {
    req.body = { ...(req.body as Record<string, unknown> | undefined), purpose: "login" };
    await verifyOtpHandler(req, res);
  }),
);

async function loginPasswordHandler(req: Request, res: Response): Promise<void> {
  const { email, password, remember } = loginSchema.parse(req.body);
  const normalized = normalizeEmail(email);
  const user = store.findUserByEmail(normalized);

  if (user?.lockedUntil) {
    const lockedUntil = new Date(user.lockedUntil).getTime();
    if (lockedUntil > Date.now()) {
      const retryAfter = Math.ceil((lockedUntil - Date.now()) / 1000);
      res.set("Retry-After", String(retryAfter));
      throw new ApiError(
        423,
        "Too many failed attempts. This account is temporarily locked.",
        "account_locked",
        { retryAfter },
      );
    }
  }

  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    if (user) {
      const failures = (user.failedLoginAttempts ?? 0) + 1;
      const shouldLock = failures >= config.loginMaxFailures;
      store.updateUser({
        ...user,
        failedLoginAttempts: shouldLock ? 0 : failures,
        lockedUntil: shouldLock
          ? new Date(Date.now() + config.loginLockMinutes * 60 * 1000).toISOString()
          : user.lockedUntil,
      });
      recordLogin(user, req, false, shouldLock ? "locked" : "bad_password");
    }
    throw new ApiError(401, "Invalid email or password", "invalid_credentials");
  }

  const updated = markLoginSuccess(user);
  store.claimGuestOrdersForUser(updated.id, updated.email);
  recordLogin(updated, req, true);
  const ua = userAgent(req);
  recordAnalyticsEvent({
    eventType: "login",
    userId: updated.id,
    userAgent: ua,
    device: deviceFromUserAgent(ua),
    ip: clientIp(req),
    metadata: { method: "password" },
  });
  res.json(issueSession(res, updated, remember, { method: "password" }));
}

authRouter.post("/auth/login-password", loginLimiter, asyncHandler(loginPasswordHandler));
authRouter.post("/auth/login", loginLimiter, asyncHandler(loginPasswordHandler));

async function registerHandler(req: Request, res: Response): Promise<void> {
  const data = registerSchema.parse(req.body);
  const email = normalizeEmail(data.email);
  const name = (data.name ?? data.fullName ?? "").trim();
  assertEmailAllowed(email);

  if (store.findUserByEmail(email)) {
    throw new ApiError(409, "An account with this email already exists", "email_taken");
  }

  if (!passwordMeetsPolicy(data.password)) {
    throw new ApiError(400, "Password does not meet the required policy", "weak_password");
  }

  const signupToken = data.signupToken ?? data.otp_token;
  let verified = false;
  if (signupToken) {
    const tokenEmail = verifyOtpActionToken(signupToken, "signup");
    if (!tokenEmail || tokenEmail !== email) {
      throw new ApiError(
        401,
        "Signup verification expired. Request a new code.",
        "signup_token_invalid",
      );
    }
    verified = true;
  } else {
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    verified = store.hasConsumedOtpSince(email, "signup", since);
  }

  if (!verified) {
    throw new ApiError(
      401,
      "Verify your email with a one-time code before creating an account.",
      "email_not_verified",
    );
  }

  const { salt, hash } = hashPassword(data.password);
  const user: User = {
    id: randomUUID(),
    email,
    fullName: name,
    role: "customer",
    passwordSalt: salt,
    passwordHash: hash,
    emailVerified: true,
    failedLoginAttempts: 0,
    lastLoginAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.addUser(user);
  store.claimGuestOrdersForUser(user.id, user.email);
  void sendWelcomeEmail(user.email, user.fullName).catch((error) => {
    console.error("[email] Could not send welcome email", error);
  });

  const ua = userAgent(req);
  recordAnalyticsEvent({
    eventType: "signup",
    userId: user.id,
    userAgent: ua,
    device: deviceFromUserAgent(ua),
    ip: clientIp(req),
  });

  res.status(201).json(issueSession(res, user, true));
}

authRouter.post("/auth/register", registerLimiter, asyncHandler(registerHandler));

authRouter.post(
  "/auth/reset-password",
  registerLimiter,
  asyncHandler(async (req, res) => {
    const { email, resetToken, password } = resetPasswordSchema.parse(req.body);
    const normalized = normalizeEmail(email);
    const tokenEmail = verifyOtpActionToken(resetToken, "reset");
    if (!tokenEmail || tokenEmail !== normalized) {
      throw new ApiError(
        401,
        "Reset verification expired. Request a new code.",
        "reset_token_invalid",
      );
    }
    const user = store.findUserByEmail(normalized);
    if (!user) {
      throw new ApiError(404, "Account not found", "account_not_found");
    }
    if (!passwordMeetsPolicy(password)) {
      throw new ApiError(400, "Password does not meet the required policy", "weak_password");
    }
    const { salt, hash } = hashPassword(password);
    const updated = store.updateUser({
      ...user,
      passwordSalt: salt,
      passwordHash: hash,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
    });
    store.revokeRefreshTokensForUser(user.id);
    store.claimGuestOrdersForUser(updated.id, updated.email);
    res.json(issueSession(res, updated, true, { reset: true }));
  }),
);

async function refreshHandler(req: Request, res: Response): Promise<void> {
  requireCookieRequest(req);
  const cookies = parseCookies(req);
  const raw = cookies[config.cookieName];
  if (!raw) {
    throw new ApiError(401, "No refresh token", "no_refresh_token");
  }
  const tokenHash = hashRefreshToken(raw);
  const record = store.findRefreshTokenByHash(tokenHash);
  if (!record || record.revokedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
    clearRefreshCookie(res);
    throw new ApiError(401, "Refresh token is invalid or expired", "refresh_invalid");
  }
  const user = store.findUserById(record.userId);
  if (!user) {
    store.updateRefreshToken({ ...record, revokedAt: new Date().toISOString() });
    clearRefreshCookie(res);
    throw new ApiError(401, "Account not found", "unauthorized");
  }

  const replacement = createRefreshToken(user.id, record.remember);
  store.updateRefreshToken({
    ...record,
    revokedAt: new Date().toISOString(),
    replacedBy: replacement.record.id,
  });
  setRefreshCookie(res, replacement.raw, record.remember);

  const accessToken = signToken({ sub: user.id, email: user.email, role: user.role });
  res.json({
    token: accessToken,
    accessToken,
    expiresIn: config.accessTokenTtlSeconds,
    user: toPublicUser(user),
  });
}

authRouter.post("/auth/refresh-token", refreshLimiter, asyncHandler(refreshHandler));
authRouter.post("/auth/refresh", refreshLimiter, asyncHandler(refreshHandler));

authRouter.post(
  "/auth/logout",
  asyncHandler(async (req, res) => {
    requireCookieRequest(req);
    const cookies = parseCookies(req);
    const raw = cookies[config.cookieName];
    if (raw) {
      const record = store.findRefreshTokenByHash(hashRefreshToken(raw));
      if (record && !record.revokedAt) {
        store.updateRefreshToken({ ...record, revokedAt: new Date().toISOString() });
      }
    }
    clearRefreshCookie(res);
    res.json({ loggedOut: true });
  }),
);

authRouter.get(
  "/auth/me",
  requireAuth,
  asyncHandler((req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    console.log("[auth] /auth/me called for user", authUser.id);
    const user = store.findUserById(authUser.id);
    if (!user) {
      throw new ApiError(401, "Account not found", "unauthorized");
    }
    store.claimGuestOrdersForUser(user.id, user.email);
    res.json({ user: toPublicUser(user) });
  }),
);

export { verifyToken };
