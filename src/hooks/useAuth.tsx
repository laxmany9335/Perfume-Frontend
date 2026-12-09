import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { clearToken, getToken, setToken } from "@/lib/api";
import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import type { SavedAddress } from "@/lib/commerce";

export type UserRole = "customer" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  emailVerified?: boolean;
  createdAt: string;
  addresses?: SavedAddress[];
}

export type OtpPurpose = "signup" | "login" | "reset";

interface AuthResponse {
  token?: string;
  accessToken?: string;
  user: AuthUser;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName?: string;
  name?: string;
  otpToken?: string;
}

export interface SendOtpResult {
  sent: boolean;
  expiresInSeconds?: number;
  purpose?: OtpPurpose;
  code?: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  purpose: OtpPurpose;
  signupToken?: string;
  otp_token?: string;
  resetToken?: string;
  token?: string;
  accessToken?: string;
  user?: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  resetPassword: (email: string, resetToken: string, password: string) => Promise<AuthUser>;
  loginWithOtp: (email: string, code: string, fullName?: string) => Promise<AuthUser>;
  sendOtp: (email: string, purpose?: OtpPurpose) => Promise<SendOtpResult>;
  verifyOtp: (email: string, otp: string, purpose: OtpPurpose) => Promise<VerifyOtpResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applySession(result: AuthResponse): AuthUser {
  const token = result.accessToken ?? result.token ?? null;
  if (token) setToken(token);
  return result.user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const result = await apiConnector.get<{ user: AuthUser }>(API_ROUTES.auth.me);
      setUser(result.user);
      return result.user;
    } catch {
      clearToken();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    // Probe the session on load. The API client transparently attempts a
    // refresh (httpOnly cookie) before giving up, so this restores sessions
    // without persisting tokens in JS-accessible storage.
    apiConnector
      .get<{ user: AuthUser }>(API_ROUTES.auth.me)
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch(() => {
        if (active) {
          clearToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const onUnauthorized = () => {
      if (active) setUser(null);
    };
    if (typeof window !== "undefined") {
      window.addEventListener("auth:unauthorized", onUnauthorized);
    }

    return () => {
      active = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("auth:unauthorized", onUnauthorized);
      }
    };
  }, []);

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const result = await apiConnector.post<AuthResponse>(API_ROUTES.auth.loginPassword, {
      email,
      password,
      remember,
    });
    const nextUser = applySession(result);
    setUser(nextUser);
    return nextUser;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const fullName = (input.name ?? input.fullName ?? "").trim();
    const body: Record<string, unknown> = {
      email: input.email,
      password: input.password,
    };
    if (fullName.length > 0) {
      body["name"] = fullName;
      body["fullName"] = fullName;
    }
    if (input.otpToken) body["otp_token"] = input.otpToken;

    const result = await apiConnector.post<AuthResponse>(API_ROUTES.auth.register, body);
    const nextUser = applySession(result);
    setUser(nextUser);
    return nextUser;
  }, []);

  const resetPassword = useCallback(async (email: string, resetToken: string, password: string) => {
    const result = await apiConnector.post<AuthResponse>(API_ROUTES.auth.resetPassword, {
      email,
      resetToken,
      password,
    });
    const nextUser = applySession(result);
    setUser(nextUser);
    return nextUser;
  }, []);

  const loginWithOtp = useCallback(async (email: string, code: string) => {
    const result = await apiConnector.post<AuthResponse>(API_ROUTES.auth.loginOtp, {
      email,
      otp: code,
    });
    const nextUser = applySession(result);
    setUser(nextUser);
    return nextUser;
  }, []);

  const sendOtp = useCallback(async (email: string, purpose?: OtpPurpose) => {
    const body: Record<string, unknown> = { email };
    if (purpose) body["purpose"] = purpose;
    return apiConnector.post<SendOtpResult>(API_ROUTES.auth.sendOtp, body);
  }, []);

  const verifyOtp = useCallback(async (email: string, otp: string, purpose: OtpPurpose) => {
    return apiConnector.post<VerifyOtpResult>(API_ROUTES.auth.verifyOtp, {
      email,
      otp,
      purpose,
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiConnector.post<{ loggedOut: boolean }>(API_ROUTES.auth.logout);
    } catch {
      // Even if the server call fails, drop local state.
    } finally {
      clearToken();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isReady: !loading,
        isAuthenticated: Boolean(user ?? getToken()),
        isAdmin: user?.role === "admin",
        login,
        register,
        resetPassword,
        loginWithOtp,
        sendOtp,
        verifyOtp,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
