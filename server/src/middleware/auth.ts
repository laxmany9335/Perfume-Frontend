import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "../lib/auth.js";
import { ApiError } from "../lib/http.js";
import { store } from "../lib/store.js";
import type { UserRole } from "../types.js";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export type AuthedRequest = Request & { authUser?: AuthUser };

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice(7).trim() || null;
  }
  return null;
}

function resolveUser(req: Request): AuthUser | null {
  const token = extractToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = store.findUserById(payload.sub);
  if (!user) return null;
  return { id: user.id, email: user.email, role: user.role };
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const user = resolveUser(req);
  if (user) {
    (req as AuthedRequest).authUser = user;
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const user = resolveUser(req);
  if (!user) {
    return next(new ApiError(401, "Authentication required", "unauthorized"));
  }
  (req as AuthedRequest).authUser = user;
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = resolveUser(req);
  if (!user) {
    return next(new ApiError(401, "Authentication required", "unauthorized"));
  }
  if (user.role !== "admin") {
    return next(new ApiError(403, "Administrator access required", "forbidden"));
  }
  (req as AuthedRequest).authUser = user;
  next();
}
