import axios from "axios";
import type { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { isTokenValid, useAuthStore } from "../stores/authStore";
import { requestRefreshToken } from "../features/auth/api/refreshToken";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

// CS-15: the Admin JWT must only ever be sent to first-party API origins.
// This allowlist is combined with the origin of the configured API base URL
// and the current window origin at check time.
const ADMIN_API_ORIGINS = [
  "https://admin-api.catspeak.com.vn",
  "https://admin-staging-api.catspeak.com.vn",
];

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

function buildTrustedApiOrigins(): Set<string> {
  const origins = new Set<string>(ADMIN_API_ORIGINS);
  if (typeof window !== "undefined" && window.location?.origin) {
    origins.add(window.location.origin);
  } else if (import.meta.env.DEV) {
    // Node/test environment: relative requests resolve against localhost.
    origins.add("http://localhost");
  }
  if (
    API_BASE_URL &&
    !API_BASE_URL.startsWith("/") &&
    !API_BASE_URL.startsWith("//")
  ) {
    try {
      origins.add(new URL(API_BASE_URL).origin);
    } catch {
      /* ignore malformed env value */
    }
  }
  return origins;
}

const TRUSTED_API_ORIGINS = buildTrustedApiOrigins();

function resolveRequestUrl(rawUrl: string, baseURL?: string): URL | null {
  const fallbackOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost";
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl)) {
      return new URL(rawUrl);
    }
    const base = baseURL || API_BASE_URL;
    const absoluteBase = /^[a-z][a-z0-9+.-]*:/i.test(base)
      ? base
      : new URL(base, fallbackOrigin).toString();
    return new URL(rawUrl, absoluteBase);
  } catch {
    return null;
  }
}

/**
 * Returns true only for same-origin relative requests or absolute URLs whose
 * origin exactly matches a trusted first-party API origin.
 */
export function isTrustedApiRequestUrl(
  rawUrl?: string | null,
  baseURL?: string,
): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  // Protocol-relative URLs point at a foreign host.
  if (trimmed.startsWith("//")) return false;

  // Every relative path is resolved against `baseURL` (or the app origin) so a
  // caller-supplied foreign baseURL cannot bypass the allowlist.
  const parsed = resolveRequestUrl(trimmed, baseURL);
  if (!parsed) return false;

  const isAllowedLocalHttp =
    import.meta.env.DEV &&
    parsed.protocol === "http:" &&
    isLocalHostname(parsed.hostname);
  if (parsed.protocol !== "https:" && !isAllowedLocalHttp) return false;

  return TRUSTED_API_ORIGINS.has(parsed.origin);
}

export const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  paramsSerializer: {
    indexes: null,
  },
});

// Request Interceptor: Tự động gắn Access Token vào mọi request gửi đi
axiosClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  const trusted = isTrustedApiRequestUrl(config.url, config.baseURL);

  if (token && trusted) {
    config.headers.Authorization = `Bearer ${token}`;
  } else if (config.headers) {
    // CS-15: never leak the Admin JWT to an absolute foreign URL, even if a
    // caller (or a stale default) pre-set the header.
    if (typeof config.headers.delete === "function") {
      config.headers.delete("Authorization");
    } else {
      delete (config.headers as Record<string, unknown>).Authorization;
    }
  }

  return config;
});

interface QueueItem {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

let isRefreshing = false;
let failedQueue: QueueItem[] = [];
let refreshPromise: Promise<string> | null = null;

const processQueue = (error: unknown, newAccessToken: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (newAccessToken) {
      prom.resolve(newAccessToken);
    }
  });
  failedQueue = [];
};

const handleLogout = () => {
  useAuthStore.getState().logout();
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
};

const AUTH_ENDPOINTS = [
  "/Auth/login",
  "/Auth/refresh-token",
  "/Auth/forgot-password",
  "/Auth/reset-password",
];

const FATAL_REVOCATION_CODES = new Set([
  "TOKEN_REVOKED",
  "TokenRevoked",
  "TOKEN_REUSE_DETECTED",
  "TokenReuseDetected",
  "AccountNotFound",
  "ACCOUNT_NOT_FOUND",
]);

export function isFatalTokenRevocationError(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const record = data as Record<string, unknown>;
  const candidates = [
    record.code,
    record.errorCode,
    record.error,
    record.message,
    record.detail,
  ];
  for (const val of candidates) {
    if (typeof val !== "string" || !val) continue;
    for (const code of FATAL_REVOCATION_CODES) {
      if (val === code || val.includes(code)) return true;
    }
  }
  return false;
}

export function parseRetryAfterSeconds(
  headers?: Record<string, unknown> | { get?: (key: string) => string | null },
  data?: unknown,
): number | null {
  let raw: unknown = null;
  if (headers) {
    if (typeof (headers as { get?: unknown }).get === "function") {
      const hdrs = headers as { get: (key: string) => string | null };
      raw = hdrs.get("retry-after") ?? hdrs.get("Retry-After");
    } else {
      const record = headers as Record<string, unknown>;
      raw = record["retry-after"] ?? record["Retry-After"];
    }
  }
  if (raw == null && data && typeof data === "object") {
    const rec = data as Record<string, unknown>;
    raw = rec.retryAfterSeconds ?? rec.retryAfter ?? rec.RetryAfterSeconds;
  }
  if (raw == null) return null;

  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.min(Math.ceil(numeric), 600);
  }
  const parsedMs = Date.parse(String(raw));
  if (Number.isFinite(parsedMs)) {
    const diff = Math.ceil((parsedMs - Date.now()) / 1000);
    if (diff > 0) return Math.min(diff, 600);
  }
  return null;
}

export async function refreshSessionTokens(): Promise<string> {
  if (refreshPromise) return refreshPromise;

  const { token: currentAccessToken, refreshToken: currentRefreshToken } =
    useAuthStore.getState();

  if (!currentAccessToken || !currentRefreshToken) {
    handleLogout();
    throw new Error("Missing refresh credentials");
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const data = await requestRefreshToken({
        token: currentAccessToken,
        refreshToken: currentRefreshToken,
      });

      const {
        token: newAccessToken,
        refreshToken: newRefreshToken,
        user,
      } = data;

      useAuthStore
        .getState()
        .setTokens(newAccessToken, newRefreshToken, user);

      // CS-15: do not set a global default Authorization header — the request
      // interceptor attaches the token only for trusted API origins.

      processQueue(null, newAccessToken);
      return newAccessToken;
    } catch (refreshError) {
      processQueue(refreshError, null);
      handleLogout();
      throw refreshError;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function ensureValidAccessToken(): Promise<boolean> {
  const { token, refreshToken } = useAuthStore.getState();
  if (isTokenValid(token)) return true;
  if (!refreshToken) {
    useAuthStore.getState().logout();
    return false;
  }
  try {
    await refreshSessionTokens();
    return true;
  } catch {
    return false;
  }
}

function enrichRateLimitError(error: AxiosError<ApiErrorResponse>): void {
  const retryAfterSeconds = parseRetryAfterSeconds(
    error.response?.headers as Record<string, unknown> | undefined,
    error.response?.data,
  );
  const msg = retryAfterSeconds
    ? `Quá nhiều yêu cầu. Vui lòng thử lại sau ${retryAfterSeconds} giây.`
    : "Quá nhiều yêu cầu. Vui lòng thử lại sau giây lát.";

  (error as AxiosError & { retryAfterSeconds?: number | null }).retryAfterSeconds =
    retryAfterSeconds;

  if (error.response) {
    const existing = error.response.data;
    const base =
      existing && typeof existing === "object" ? existing : ({} as ApiErrorResponse);
    error.response.data = {
      ...base,
      code: (base as { code?: string }).code || "RATE_LIMIT_EXCEEDED",
      retryAfterSeconds: retryAfterSeconds ?? undefined,
      message: base.message || base.detail || msg,
    } as ApiErrorResponse & { code: string; retryAfterSeconds?: number };
  }
}

async function handleUnauthorizedError(
  error: AxiosError,
  originalRequest: InternalAxiosRequestConfig & { _retry?: boolean },
): Promise<unknown> {
  if (isFatalTokenRevocationError(error.response?.data)) {
    handleLogout();
    throw error;
  }

  originalRequest._retry = true;

  if (isRefreshing) {
    const newToken = await new Promise<string>((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    });
    if (originalRequest.headers) {
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
    }
    return axiosClient(originalRequest);
  }

  const { token: currentAccessToken, refreshToken: currentRefreshToken } =
    useAuthStore.getState();

  if (!currentAccessToken || !currentRefreshToken) {
    handleLogout();
    throw error;
  }

  const newAccessToken = await refreshSessionTokens();
  if (originalRequest.headers) {
    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
  }
  return axiosClient(originalRequest);
}

// Response Interceptor: Xử lý lỗi 401, thu hồi token và giới hạn tốc độ 429
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (!originalRequest) {
      throw error;
    }

    const requestUrl = originalRequest.url || "";
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) =>
      requestUrl.includes(path),
    );
    if (isAuthEndpoint) {
      throw error;
    }

    if (error.response?.status === 429) {
      enrichRateLimitError(error);
      throw error;
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Never refresh/retry a 401 coming from a non-first-party origin.
      if (
        !isTrustedApiRequestUrl(
          originalRequest.url,
          originalRequest.baseURL,
        )
      ) {
        throw error;
      }
      return handleUnauthorizedError(error, originalRequest);
    }

    throw error;
  },
);

export const getResponseData = async <T>(
  request: Promise<AxiosResponse<T>>,
): Promise<T> => {
  const response = await request;
  return response.data;
};

export interface ApiErrorResponse {
  type?: string;
  title?: string;
  status?: number;
  message?: string;
  detail?: string;
  errors?: Record<string, string[] | string>;
  traceId?: string;
}

function collectErrorMessages(
  errors: Record<string, string[] | string>,
): string[] {
  const messages: string[] = [];
  for (const key in errors) {
    const val = errors[key];
    if (Array.isArray(val)) {
      messages.push(
        ...val.filter(
          (m): m is string => typeof m === "string" && m.trim().length > 0,
        ),
      );
    } else if (typeof val === "string" && val.trim().length > 0) {
      messages.push(val);
    }
  }
  return messages;
}

export const getApiErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    if (data) {
      if (data.errors && typeof data.errors === "object") {
        const messages = collectErrorMessages(data.errors);
        if (messages.length > 0) return messages.join("\n");
      }
      if (typeof data.message === "string" && data.message.trim().length > 0) {
        return data.message;
      }
      if (typeof data.detail === "string" && data.detail.trim().length > 0) {
        return data.detail;
      }
      if (typeof data.title === "string" && data.title.trim().length > 0) {
        return data.title;
      }
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};
