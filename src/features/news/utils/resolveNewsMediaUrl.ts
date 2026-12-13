const SAFE_DATA_IMAGE_URL =
  /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function getApiOrigin(apiBaseUrl?: string): string {
  const raw = (apiBaseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "/api").trim();
  if (/^https?:\/\//i.test(raw)) {
    try {
      return new URL(raw).origin;
    } catch {
      return "";
    }
  }
  return "";
}

function extractVariantString(trimmedJson: string): string {
  try {
    const parsed = JSON.parse(trimmedJson) as Record<string, unknown>;
    if (parsed && typeof parsed === "object") {
      for (const key of ["desktop", "full", "mobile"]) {
        const candidate = parsed[key];
        if (typeof candidate === "string" && candidate.trim()) {
          return candidate.trim();
        }
      }
    }
  } catch {
    // Ignore malformed JSON and let caller fall back safely.
  }
  return "";
}

/**
 * Resolves stored news media URLs (including bare relative storage keys like
 * `covers/<id>.webp` or legacy JSON variant strings) into safe browser-loadable URLs.
 */
export function resolveNewsMediaUrl(
  rawUrl?: string | null,
  apiBaseUrl?: string,
): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  let trimmed = rawUrl.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("{")) {
    trimmed = extractVariantString(trimmed);
    if (!trimmed) return "";
  }

  if (hasControlChar(trimmed) || trimmed.includes("\\")) {
    return "";
  }

  if (trimmed.startsWith("//") || /(?:^|\/)\.\.(?:\/|$)/.test(trimmed)) {
    return "";
  }

  if (SAFE_DATA_IMAGE_URL.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith("blob:")) {
    try {
      const parsed = new URL(trimmed);
      if (
        typeof window !== "undefined" &&
        window.location?.origin &&
        parsed.origin !== window.location.origin
      ) {
        return "";
      }
      return /^https?:$/i.test(new URL(parsed.origin).protocol) ? trimmed : "";
    } catch {
      return "";
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:"
        ? parsed.toString()
        : "";
    } catch {
      return "";
    }
  }

  // Reject other explicit schemes (e.g. javascript:, data:text/html, vbscript:).
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return "";
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  const cleanKey = trimmed.replace(/^\/+/, "");
  const origin = getApiOrigin(apiBaseUrl);
  return origin ? `${origin}/${cleanKey}` : `/${cleanKey}`;
}
