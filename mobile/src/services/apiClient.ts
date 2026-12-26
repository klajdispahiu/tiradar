import { API_BASE_URL } from "../config/env";
import type {
  CreateReportPayload,
  ReportDetail,
  AuthTokens,
  CurrentUser,
  HealthPayload,
  LoginPayload,
  MapReportPin,
  MapReportQueryParams,
  Neighborhood,
  RegisterPayload,
  ReportCategory,
} from "../types/api";
import { tokenStorage } from "./tokenStorage";

const REQUEST_TIMEOUT_MS = 10000;

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function extractErrorMessage(data: unknown, status: number): string {
  if (typeof data === "object" && data !== null) {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") {
      return record.detail;
    }
    const messages = Object.entries(record).map(([field, value]) => {
      const text = Array.isArray(value) ? value.join(" ") : String(value);
      return `${field}: ${text}`;
    });
    if (messages.length > 0) {
      return messages.join("\n");
    }
  }
  return `Request failed with status ${status}`;
}

// Shared promise prevents duplicate /refresh/ calls if multiple requests 401 together
let activeRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    const refreshToken = await tokenStorage.getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh/`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh: refreshToken }),
        signal: controller.signal,
      });

      if (!response.ok) {
        await tokenStorage.clearTokens();
        return null;
      }

      const data = (await response.json()) as Partial<AuthTokens>;
      if (!data.access) {
        await tokenStorage.clearTokens();
        return null;
      }

      await tokenStorage.saveTokens(
        data.access,
        data.refresh ?? refreshToken
      );
      return data.access;
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  isRetry = false
): Promise<T> {
  const { requiresAuth = false, headers, ...fetchOptions } = options;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  if (requiresAuth) {
    const token = await tokenStorage.getAccessToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers: requestHeaders,
      signal: controller.signal,
    });

    // If access token expired, try refreshing once and replay the original request
    if (response.status === 401 && requiresAuth && !isRetry) {
      const newAccessToken = await refreshAccessToken();
      if (newAccessToken) {
        return apiRequest<T>(path, options, true);
      }
      throw new ApiError(401, "Your session expired. Please sign in again.");
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      throw new ApiError(
        response.status,
        extractErrorMessage(data, response.status),
        data
      );
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(
        0,
        `Timed out reaching ${API_BASE_URL}. Check Wi-Fi, IP address, and Docker.`
      );
    }
    throw new ApiError(
      0,
      `Could not reach ${API_BASE_URL}. Is Docker backend running?`
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  getHealth: () => apiRequest<HealthPayload>("/api/health/"),
  getCategories: () => apiRequest<ReportCategory[]>("/api/categories/"),
  getNeighborhoods: () => apiRequest<Neighborhood[]>("/api/neighborhoods/"),

  login: (payload: LoginPayload) =>
    apiRequest<AuthTokens>("/api/auth/login/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<Record<string, unknown>>("/api/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMe: () =>
    apiRequest<CurrentUser>("/api/auth/me/", {
      requiresAuth: true,
    }),

    getMapReports: (params: MapReportQueryParams = {}) => {
    const query = Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
      )
      .join("&");
    const path = query ? `/api/map/reports/?${query}` : "/api/map/reports/";
    return apiRequest<MapReportPin[]>(path);
  },

  getReportDetail: (id: string) =>
    apiRequest<ReportDetail>(`/api/reports/${encodeURIComponent(id)}/`),

  deleteReport: (id: string) =>
    apiRequest<void>(`/api/reports/${encodeURIComponent(id)}/`, {
      method: "DELETE",
      requiresAuth: true,
    }),

    createReport: (payload: CreateReportPayload) =>
    apiRequest<ReportDetail>("/api/reports/", {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    }),
};