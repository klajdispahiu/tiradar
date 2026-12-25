import { API_BASE_URL } from "../config/env";
import type { HealthPayload, Neighborhood, ReportCategory } from "../types/api";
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

interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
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

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const detail =
        typeof data === "object" && data !== null && "detail" in data
          ? String((data as { detail: unknown }).detail)
          : `Request failed with status ${response.status}`;
      throw new ApiError(response.status, detail, data);
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(
        0,
        `Timed out reaching ${API_BASE_URL}. Check Wi-Fi, IP address, and Windows Firewall.`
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
};