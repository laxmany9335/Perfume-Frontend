/**
 * The single network entry point for the storefront.
 *
 * Callers import `apiConnector` and a route from `API_ROUTES`; they never
 * hard-code a URL and never touch axios directly:
 *
 *   apiConnector.get<Territory[]>(API_ROUTES.catalog.territories)
 *   apiConnector.post<AuthResponse>(API_ROUTES.auth.loginPassword, body)
 *   apiConnector.blob(API_ROUTES.orders.invoice(orderNumber))
 */
import { apiBlob, apiRequest } from "@/lib/api";
import { API_ROUTES, withQuery, type QueryValue } from "@/lib/apiRoutes";

export type QueryParams = Record<string, QueryValue>;

type Body = unknown;

function resolve(route: string, query?: QueryParams): string {
  return withQuery(route, query);
}

export const apiConnector = {
  get<T>(route: string, query?: QueryParams): Promise<T> {
    return apiRequest<T>(resolve(route, query));
  },

  post<T>(route: string, body?: Body, query?: QueryParams): Promise<T> {
    return apiRequest<T>(
      resolve(route, query),
      body === undefined ? { method: "POST" } : { method: "POST", body },
    );
  },

  put<T>(route: string, body?: Body, query?: QueryParams): Promise<T> {
    return apiRequest<T>(
      resolve(route, query),
      body === undefined ? { method: "PUT" } : { method: "PUT", body },
    );
  },

  patch<T>(route: string, body?: Body, query?: QueryParams): Promise<T> {
    return apiRequest<T>(
      resolve(route, query),
      body === undefined ? { method: "PATCH" } : { method: "PATCH", body },
    );
  },

  delete<T>(route: string, body?: Body, query?: QueryParams): Promise<T> {
    return apiRequest<T>(
      resolve(route, query),
      body === undefined ? { method: "DELETE" } : { method: "DELETE", body },
    );
  },

  blob(route: string, query?: QueryParams): Promise<Blob> {
    return apiBlob(resolve(route, query));
  },
};

export { API_ROUTES, withQuery };
export type { QueryValue };
