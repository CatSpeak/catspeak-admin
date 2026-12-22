import { useEffect, useState } from "react";
import { axiosClient, isTrustedApiRequestUrl } from "./axios";
import { isSafeHttpUrlOrRelative } from "./fileValidation";

const PROTECTED_PATH_PREFIXES = [
  "/api/admin/bug-reports/",
  "/api/admin/teacher-trust/",
  "/api/payments/reports/",
  "/api/instructor-profile/media/",
  "/api/media/",
  "/api/post/",
  "/admin/bug-reports/",
  "/admin/teacher-trust/",
  "/payments/reports/",
  "/instructor-profile/media/",
  "/post/",
];

export function isProtectedMediaUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return false;
  }
  // NUL bytes and other ASCII control characters can smuggle past path
  // prefix checks, so reject them before matching.
  for (let index = 0; index < trimmed.length; index += 1) {
    const code = trimmed.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  // A backslash is treated as a slash by browsers (`/\evil.com` is
  // protocol-relative), so it can never be a trustworthy media path.
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return false;
  if (trimmed.startsWith("/")) {
    return PROTECTED_PATH_PREFIXES.some((prefix) => trimmed.startsWith(prefix)) ||
      trimmed.startsWith("/api/");
  }
  if (/^https?:\/\//i.test(trimmed)) {
    // CS-15: only first-party API origins may receive the Admin bearer token.
    if (!isTrustedApiRequestUrl(trimmed)) return false;
    try {
      const parsed = new URL(trimmed);
      return PROTECTED_PATH_PREFIXES.some((prefix) =>
        parsed.pathname.startsWith(prefix),
      );
    } catch {
      return false;
    }
  }
  return false;
}

function normalizeAxiosMediaPath(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const baseUrl = String(axiosClient.defaults.baseURL || "/api").replace(/\/+$/, "");

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (trimmed.startsWith("/api/") && baseUrl.endsWith("/api")) {
    return trimmed.slice("/api".length);
  }
  return trimmed;
}

export async function fetchAuthenticatedMediaBlob(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const targetUrl = normalizeAxiosMediaPath(rawUrl);
  const response = await axiosClient.get<Blob>(targetUrl, {
    responseType: "blob",
    signal,
  });
  return response.data;
}

export async function openAuthenticatedMediaInNewTab(rawUrl: string): Promise<void> {
  if (!rawUrl) return;
  if (!isProtectedMediaUrl(rawUrl)) {
    // CS-21: never pass an unvalidated value to window.open. Only http(s) or
    // same-origin absolute paths are allowed; javascript:/data: are dropped.
    const trimmed = rawUrl.trim();
    if (isSafeHttpUrlOrRelative(trimmed)) {
      window.open(trimmed, "_blank", "noopener,noreferrer");
    }
    return;
  }
  const blob = await fetchAuthenticatedMediaBlob(rawUrl);
  const objectUrl = window.URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => {
    window.URL.revokeObjectURL(objectUrl);
  }, 60_000);
}

export function useAuthenticatedMediaUrl(rawUrl?: string | null) {
  const needsAuth = isProtectedMediaUrl(rawUrl);
  const [resolved, setResolved] = useState<{
    source: string | null | undefined;
    url: string | null;
    error: unknown;
  }>({
    source: null,
    url: null,
    error: null,
  });

  useEffect(() => {
    if (!rawUrl || !needsAuth) {
      return undefined;
    }

    const controller = new AbortController();
    let objectUrl: string | null = null;

    fetchAuthenticatedMediaBlob(rawUrl, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = window.URL.createObjectURL(blob);
        setResolved({ source: rawUrl, url: objectUrl, error: null });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setResolved({ source: rawUrl, url: null, error: err });
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
    };
  }, [rawUrl, needsAuth]);

  if (!rawUrl || !needsAuth) {
    return { url: rawUrl || null, isLoading: false, error: null };
  }

  const isCurrent = resolved.source === rawUrl;
  return {
    url: isCurrent ? resolved.url : null,
    isLoading: !isCurrent,
    error: isCurrent ? resolved.error : null,
  };
}
