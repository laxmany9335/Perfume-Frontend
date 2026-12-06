import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import bcrypt from "bcryptjs";
import { config } from "../config.js";
import { store } from "./store.js";
import type { RefreshTokenRecord, User } from "../types.js";

const KEY_LENGTH = 64;

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: User["role"];
  emailVerified: boolean;
  createdAt: string;
  addresses: NonNullable<User["addresses"]>;
}

interface TokenPayload {
  sub: string;
  email: string;
  role?: User["role"];
  typ?: "access";
  exp: number;
}

/**
 * New accounts use bcrypt (cost >= 12). The returned salt is empty because bcrypt
 * embeds its own salt in the hash. Legacy scrypt users keep working through
 * verifyPassword.
 */
export function hashPassword(password: string): { salt: string; hash: string } {
  const hash = bcrypt.hashSync(password, Math.max(12, config.bcryptRounds));
  return { salt: "", hash };
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  if (!hash) return false;
  if (hash.startsWith("$2a$") || hash.startsWith("$2b$") || hash.startsWith("$2y$")) {
    try {
      return bcrypt.compareSync(password, hash);
    } catch {
      return false;
    }
  }
  if (!salt) return false;
  const candidate = scryptSync(password, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function ensureAdminUser(): void {
  const existing = store.findUserByEmail(config.adminEmail);
  if (existing) {
    if (existing.role !== "admin" || !existing.emailVerified) {
      store.updateUser({ ...existing, role: "admin", emailVerified: true });
    }
    return;
  }

  const { salt, hash } = hashPassword(config.adminPassword);
  store.addUser({
    id: randomUUID(),
    email: config.adminEmail,
    fullName: config.adminName,
    role: "admin",
    passwordSalt: salt,
    passwordHash: hash,
    emailVerified: true,
    createdAt: new Date().toISOString(),
  });
}

export function signToken(payload: { sub: string; email: string; role?: User["role"] }): string {
  const body: TokenPayload = {
    ...payload,
    typ: "access",
    exp: Math.floor(Date.now() / 1000) + config.accessTokenTtlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const signature = createHmac("sha256", config.authSecret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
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
    ) as Partial<TokenPayload>;
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      sub: parsed.sub,
      email: parsed.email,
      role: parsed.role,
      typ: parsed.typ,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    emailVerified: user.emailVerified ?? true,
    createdAt: user.createdAt,
    addresses: user.addresses ?? [],
  };
}

// ---------------------------------------------------------------------------
// Refresh tokens
// ---------------------------------------------------------------------------

export interface IssuedRefreshToken {
  raw: string;
  record: RefreshTokenRecord;
}

export function hashRefreshToken(rawToken: string): string {
  return createHmac("sha256", config.authSecret).update(rawToken).digest("hex");
}

export function createRefreshToken(userId: string, remember: boolean): IssuedRefreshToken {
  const raw = randomBytes(48).toString("base64url");
  const ttl = remember ? config.refreshTokenRememberTtlSeconds : config.refreshTokenTtlSeconds;
  const record: RefreshTokenRecord = {
    id: randomUUID(),
    userId,
    tokenHash: hashRefreshToken(raw),
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    remember,
  };
  store.addRefreshToken(record);
  return { raw, record };
}

export function refreshTokenCookieOptions(remember: boolean): {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge:
      (remember ? config.refreshTokenRememberTtlSeconds : config.refreshTokenTtlSeconds) * 1000,
  };
}

export function refreshTokenExpiry(remember: boolean): Date {
  const ttl = remember ? config.refreshTokenRememberTtlSeconds : config.refreshTokenTtlSeconds;
  return new Date(Date.now() + ttl * 1000);
}

export function userSessionPayload(user: User): {
  token: string;
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
} {
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return {
    token,
    accessToken: token,
    expiresIn: config.accessTokenTtlSeconds,
    user: toPublicUser(user),
  };
}

/**
 * Password strength rules: >= 8 chars, one uppercase, one number, one special.
 */
export function passwordMeetsPolicy(password: string): boolean {
  return (
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export function stableHash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
