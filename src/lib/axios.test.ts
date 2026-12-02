import { describe, expect, it, vi, beforeEach } from "vitest";
import axios, {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { axiosClient, ensureValidAccessToken, isTrustedApiRequestUrl } from "./axios";
import { useAuthStore } from "../stores/authStore";
import type { AuthUser, AuthResponse } from "../features/auth/types";
import * as refreshApi from "../features/auth/api/refreshToken";

interface ResponseInterceptorHandler {
  rejected: (error: unknown) => Promise<unknown>;
}

const getResponseInterceptor = () =>
  (
    axiosClient.interceptors.response as unknown as {
      handlers: ResponseInterceptorHandler[];
    }
  ).handlers[0];

describe("axiosClient response interceptor & refresh token", () => {
  const adminUser: AuthUser = {
    accountId: 1,
    username: "admin_test",
    email: "admin@catspeak.com",
    roleId: 1,
    roleName: "Admin",
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().logout();
  });

  it("does not attempt refresh for /Auth/login endpoint errors", async () => {
    const requestRefreshTokenSpy = vi.spyOn(
      refreshApi,
      "requestRefreshToken",
    );

    // Mock axiosClient request failure on /Auth/login
    const mockError = {
      response: { status: 401 },
      config: { url: "/Auth/login" },
    };

    // We can directly test interceptor reject handling
    await expect(
      getResponseInterceptor().rejected(mockError),
    ).rejects.toEqual(mockError);

    expect(requestRefreshTokenSpy).not.toHaveBeenCalled();
  });

  it("refreshes token and retries failed request on 401", async () => {
    useAuthStore
      .getState()
      .login("expired-access-token", "valid-refresh-token", adminUser);

    const newAuthResponse: AuthResponse = {
      token: "new-access-token",
      refreshToken: "new-refresh-token",
      expiration: "2026-12-31T23:59:59Z",
      user: adminUser,
    };

    const requestRefreshTokenSpy = vi
      .spyOn(refreshApi, "requestRefreshToken")
      .mockResolvedValueOnce(newAuthResponse);

    // Mock request execution so node adapter doesn't fail on relative URL
    vi.spyOn(axios.Axios.prototype, "request").mockResolvedValue({
      data: { success: true },
    });

    const adapter: AxiosAdapter = async (config) => ({
      data: { success: true },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    });

    const originalRequest: Partial<InternalAxiosRequestConfig> = {
      baseURL: "http://localhost",
      url: "/admin/users",
      headers: new AxiosHeaders(),
      adapter,
    };

    const mockError = {
      response: { status: 401 },
      config: originalRequest,
    };

    const responseHandler = getResponseInterceptor();
    await responseHandler.rejected(mockError);

    expect(requestRefreshTokenSpy).toHaveBeenCalledWith({
      token: "expired-access-token",
      refreshToken: "valid-refresh-token",
    });

    const storeState = useAuthStore.getState();
    expect(storeState.token).toBe("new-access-token");
    expect(storeState.refreshToken).toBe("new-refresh-token");
  });

  it("logs out and redirects to /login when refresh token fails", async () => {
    useAuthStore
      .getState()
      .login("expired-access-token", "expired-refresh-token", adminUser);

    vi.spyOn(refreshApi, "requestRefreshToken").mockRejectedValueOnce(
      new Error("Invalid refresh token"),
    );

    const originalRequest: { url: string; headers: Record<string, string> } = {
      url: "/admin/rooms",
      headers: {},
    };

    const mockError = {
      response: { status: 401 },
      config: originalRequest,
    };

    const responseHandler = getResponseInterceptor();
    await expect(responseHandler.rejected(mockError)).rejects.toThrow(
      "Invalid refresh token",
    );

    const storeState = useAuthStore.getState();
    expect(storeState.token).toBeNull();
    expect(storeState.refreshToken).toBeNull();
    expect(storeState.isAuthenticated).toBe(false);
  });

  it("handles concurrent requests queue and calls refresh only once", async () => {
    useAuthStore
      .getState()
      .login("expired-token", "valid-refresh", adminUser);

    let resolveRefresh: (val: AuthResponse) => void;
    const refreshPromise = new Promise<AuthResponse>((resolve) => {
      resolveRefresh = resolve;
    });

    const requestRefreshTokenSpy = vi
      .spyOn(refreshApi, "requestRefreshToken")
      .mockReturnValue(refreshPromise);

    const adapterMock = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: { url: config.url },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }));

    const req1: Partial<InternalAxiosRequestConfig> & {
      headers: AxiosHeaders;
    } = {
      baseURL: "http://localhost",
      url: "/api/endpoint1",
      headers: new AxiosHeaders(),
      adapter: adapterMock,
    };
    const req2: Partial<InternalAxiosRequestConfig> & {
      headers: AxiosHeaders;
    } = {
      baseURL: "http://localhost",
      url: "/api/endpoint2",
      headers: new AxiosHeaders(),
      adapter: adapterMock,
    };

    const responseHandler = getResponseInterceptor();

    // Fire two 401s concurrently
    const p1 = responseHandler.rejected({ response: { status: 401 }, config: req1 });
    const p2 = responseHandler.rejected({ response: { status: 401 }, config: req2 });

    // Only one refresh request should be made
    expect(requestRefreshTokenSpy).toHaveBeenCalledTimes(1);

    // Resolve the refresh
    resolveRefresh!({
      token: "new-token-123",
      refreshToken: "new-refresh-123",
      expiration: "2026-12-31T23:59:59Z",
      user: adminUser,
    });

    const [res1, res2] = (await Promise.all([p1, p2])) as Array<{
      data: { url: string };
    }>;
    expect(res1.data.url).toBe("/api/endpoint1");
    expect(res2.data.url).toBe("/api/endpoint2");
    expect(req1.headers.get("Authorization")).toBe("Bearer new-token-123");
    expect(req2.headers.get("Authorization")).toBe("Bearer new-token-123");
  });

  it("logs out immediately on 401 TOKEN_REVOKED without refreshing", async () => {
    useAuthStore
      .getState()
      .login("revoked-access-token", "valid-refresh-token", adminUser);

    const requestRefreshTokenSpy = vi.spyOn(
      refreshApi,
      "requestRefreshToken",
    );

    const mockError: {
      response: { status: number; data: { errorCode: string; message: string } };
      config: { url: string; headers: Record<string, string> };
    } = {
      response: {
        status: 401,
        data: { errorCode: "TOKEN_REVOKED", message: "Revoked" },
      },
      config: { url: "/admin/users", headers: {} },
    };

    const responseHandler = (
      axiosClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers[0];
    await expect(responseHandler.rejected(mockError)).rejects.toBe(mockError);

    expect(requestRefreshTokenSpy).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
  });

  it("enriches 429 rate-limit errors with Retry-After seconds", async () => {
    const mockError: {
      response: {
        status: number;
        headers: Record<string, string>;
        data: { code?: string; retryAfterSeconds?: number };
      };
      config: { url: string; headers: Record<string, string> };
      retryAfterSeconds?: number;
    } = {
      response: {
        status: 429,
        headers: { "retry-after": "45" },
        data: {},
      },
      config: { url: "/admin/reports", headers: {} },
    };

    const responseHandler = (
      axiosClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers[0];
    await expect(responseHandler.rejected(mockError)).rejects.toBe(mockError);

    expect(mockError.retryAfterSeconds).toBe(45);
    expect(mockError.response.data.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(mockError.response.data.retryAfterSeconds).toBe(45);
  });

  it("logs out cleanly in ensureValidAccessToken when no refresh token exists without deadlocking", async () => {
    useAuthStore.getState().login("expired-only", "", adminUser);
    const valid = await ensureValidAccessToken();
    expect(valid).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});

describe("CS-15 bearer origin guard", () => {
  const adminUser: AuthUser = {
    accountId: 1,
    username: "admin_test",
    email: "admin@catspeak.com",
    roleId: 1,
    roleName: "Admin",
  };

  const getRequestInterceptor = () =>
    (
      axiosClient.interceptors.request as unknown as {
        handlers: Array<{ fulfilled: (config: unknown) => unknown }>;
      }
    ).handlers[0];

  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().logout();
  });

  it("accepts relative paths and exact first-party API origins", () => {
    expect(isTrustedApiRequestUrl("/Admin/users")).toBe(true);
    expect(
      isTrustedApiRequestUrl("https://admin-api.catspeak.com.vn/Admin/users"),
    ).toBe(true);
  });

  it("rejects protocol-relative, staging and foreign absolute URLs", () => {
    expect(isTrustedApiRequestUrl("//evil.example/steal")).toBe(false);
    expect(isTrustedApiRequestUrl("https://evil.example/steal")).toBe(false);
    expect(isTrustedApiRequestUrl("javascript:alert(1)")).toBe(false);
    expect(
      isTrustedApiRequestUrl("https://admin-staging-api.catspeak.com.vn/Admin"),
    ).toBe(false);
  });

  it("rejects a caller-supplied foreign baseURL (R6-6)", () => {
    expect(isTrustedApiRequestUrl("/steal", "https://evil.example")).toBe(
      false,
    );
    expect(
      isTrustedApiRequestUrl(
        "/Admin/users",
        "https://admin-api.catspeak.com.vn",
      ),
    ).toBe(true);
  });

  it("does not refresh or retry a 401 returned by a foreign origin", async () => {
    useAuthStore
      .getState()
      .login("expired-access-token", "valid-refresh-token", adminUser);

    const requestRefreshTokenSpy = vi.spyOn(
      refreshApi,
      "requestRefreshToken",
    );

    const mockError = {
      response: { status: 401 },
      config: {
        url: "/steal",
        baseURL: "https://evil.example",
        headers: new AxiosHeaders(),
      },
    };

    await expect(getResponseInterceptor().rejected(mockError)).rejects.toBe(
      mockError,
    );
    expect(requestRefreshTokenSpy).not.toHaveBeenCalled();
  });

  it("never attaches the Admin JWT to a foreign origin", () => {
    useAuthStore
      .getState()
      .login("admin-jwt", "refresh-token", adminUser);

    const interceptor = getRequestInterceptor();

    const trustedConfig = {
      url: "https://admin-api.catspeak.com.vn/Admin/users",
      headers: new AxiosHeaders(),
    };
    interceptor.fulfilled(trustedConfig);
    expect(trustedConfig.headers.get("Authorization")).toBe(
      "Bearer admin-jwt",
    );

    const hostileConfig = {
      url: "https://evil.example/steal",
      headers: new AxiosHeaders(),
    };
    interceptor.fulfilled(hostileConfig);
    expect(hostileConfig.headers.get("Authorization")).toBeUndefined();

    const preSetHostileConfig = {
      url: "https://evil.example/steal",
      headers: new AxiosHeaders({ Authorization: "Bearer admin-jwt" }),
    };
    interceptor.fulfilled(preSetHostileConfig);
    expect(preSetHostileConfig.headers.get("Authorization")).toBeUndefined();
  });
});
