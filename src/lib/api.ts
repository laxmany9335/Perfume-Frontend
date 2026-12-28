import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { API_ROUTES, AUTH_ACTION_PATHS } from "@/lib/apiRoutes";

const RAW_HOST = import.meta.env["VITE_API_BASE_URL"] as string | undefined;

/**
 * Backend host root only (e.g. https://api.example.com). Endpoint paths keep
 * their `/api/...` prefix. Legacy callers pass paths without `/api`; those are
 * normalised by `toApiPath`.
 *
 * Without an explicit VITE_API_BASE_URL we fall back to the local API while
 * developing and to the current origin on a deployed domain, where the API is
 * served from the same host under `/api`.
 */
function defaultApiHost(): string {
  if (typeof window === "undefined") return "http://localhost:4001";
  const { hostname, origin } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") return `http://${hostname}:4001`;
  return origin;
}

function isLoopback(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1";
}

/**
 * Keep the API on the same hostname as the page during local development.
 * Session cookies are SameSite=Lax, so a page on 127.0.0.1 talking to an API on
 * localhost is treated as cross-site and the refresh cookie is dropped.
 */
function alignLoopbackHost(base: string): string {
  if (typeof window === "undefined") return base;
  const pageHost = window.location.hostname;
  if (!isLoopback(pageHost)) return base;
  try {
    const url = new URL(base);
    if (!isLoopback(url.hostname)) return base;
    url.hostname = pageHost;
    return url.toString();
  } catch {
    return base;
  }
}

export const API_BASE_URL = alignLoopbackHost(
  RAW_HOST && RAW_HOST.trim().length > 0 ? RAW_HOST.trim() : defaultApiHost(),
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly details: unknown;

  constructor(message: string, status: number, code: string | null, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// Access token — kept in memory only. Never localStorage/sessionStorage.
// ---------------------------------------------------------------------------

let accessToken: string | null = null;

export function getToken(): string | null {
  return accessToken;
}

export function setToken(token: string): void {
  accessToken = token;
}

export function clearToken(): void {
  accessToken = null;
}

export function toApiPath(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const prefixed = path.startsWith("/") ? path : `/${path}`;
  if (prefixed === "/api" || prefixed.startsWith("/api/")) return prefixed;
  return `/api${prefixed}`;
}

const BASE_HEADERS = { "X-Requested-With": "gop-storefront" };

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: BASE_HEADERS,
});

// Used for refresh calls so the interceptor never recurses.
const bareAxios = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: BASE_HEADERS,
});

function isAuthAction(url: string): boolean {
  return AUTH_ACTION_PATHS.some((path) => url.includes(path));
}

function isSessionProbe(url: string): boolean {
  return url.includes(API_ROUTES.auth.me);
}

function parseErrorPayload(payload: unknown): {
  message?: string;
  code?: string;
  details?: unknown;
} | null {
  if (!payload || typeof payload !== "object") return null;
  const error = (payload as { error?: unknown }).error;
  if (!error || typeof error !== "object") return null;
  const record = error as { message?: unknown; code?: unknown; details?: unknown };
  return {
    ...(typeof record.message === "string" ? { message: record.message } : {}),
    ...(typeof record.code === "string" ? { code: record.code } : {}),
    ...(record.details !== undefined ? { details: record.details } : {}),
  };
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const axiosError = error as AxiosError;
  const status = axiosError.response?.status ?? 0;
  const payload = parseErrorPayload(axiosError.response?.data);
  const message =
    payload?.message ??
    (status > 0
      ? `Request failed with status ${status}`
      : axiosError.message || "Network request failed");
  return new ApiError(message, status, payload?.code ?? null, payload?.details ?? null);
}

function handleUnauthorized(): void {
  clearToken();
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("auth:unauthorized"));
  const pathname = window.location.pathname;
  if (pathname === "/login" || pathname.startsWith("/login/")) return;
  const redirect = `${pathname}${window.location.search}`;
  window.location.assign(`/login?redirect=${encodeURIComponent(redirect)}`);
}

let refreshPromise: Promise<string | null> | null = null;

function refreshSession(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = bareAxios
      .post(API_ROUTES.auth.refresh)
      .then((response) => {
        const data = response.data as { accessToken?: unknown; token?: unknown };
        const token =
          typeof data?.accessToken === "string"
            ? data.accessToken
            : typeof data?.token === "string"
              ? data.token
              : null;
        if (token) setToken(token);
        return token;
      })
      .catch(() => null);
  }
  return refreshPromise.finally(() => {
    refreshPromise = null;
  });
}

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    const headers = config.headers ?? new AxiosHeaders();
    headers.set("Authorization", `Bearer ${token}`);
    config.headers = headers;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as
      (InternalAxiosRequestConfig & { __isRetry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = config?.url ?? "";

    if (status !== 401 || !config || isAuthAction(url)) {
      return Promise.reject(toApiError(error));
    }

    if (config.__isRetry) {
      if (!isSessionProbe(url)) handleUnauthorized();
      else clearToken();
      return Promise.reject(toApiError(error));
    }

    const token = await refreshSession();
    if (token) {
      config.__isRetry = true;
      const headers = config.headers ?? new AxiosHeaders();
      headers.set("Authorization", `Bearer ${token}`);
      config.headers = headers;
      return api.request(config);
    }

    if (isSessionProbe(url)) {
      clearToken();
    } else {
      handleUnauthorized();
    }
    return Promise.reject(toApiError(error));
  },
);

interface RequestOptions {
  method?: string;
  body?: unknown;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await api.request<T>({
    url: toApiPath(path),
    method: options.method ?? "GET",
    ...(options.body !== undefined ? { data: options.body } : {}),
  });
  return response.data;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response: AxiosResponse<Blob> = await api.get(toApiPath(path), {
    responseType: "blob",
  });
  return response.data;
}

export function saveBlob(blob: Blob, filename: string): void {
  if (typeof window === "undefined") return;
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
