import { isSafeHttpUrlOrRelative } from "../../../lib/fileValidation";
import type { GetPostResponse } from "../types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
const MAX_CACHED_POST_BODIES = 50;
const postBodyMemoryCache = new Map<string, string>();

function rememberPostBody(url: string, htmlValue: string): void {
  if (!url || !htmlValue) return;
  if (postBodyMemoryCache.has(url)) {
    postBodyMemoryCache.delete(url);
  } else if (postBodyMemoryCache.size >= MAX_CACHED_POST_BODIES) {
    const oldestKey = postBodyMemoryCache.keys().next().value;
    if (oldestKey) postBodyMemoryCache.delete(oldestKey);
  }
  postBodyMemoryCache.set(url, htmlValue);
}

export function clearPostContentMemoryCache(): void {
  postBodyMemoryCache.clear();
}

function resolvePostContentUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(trimmed)) {
    return trimmed;
  }

  const fallbackOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost";
  const apiUrl = new URL(API_BASE_URL, fallbackOrigin);
  apiUrl.pathname = apiUrl.pathname
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");
  apiUrl.search = "";
  apiUrl.hash = "";

  const baseUrl = apiUrl.href.endsWith("/") ? apiUrl.href : `${apiUrl.href}/`;
  return new URL(trimmed.replace(/^\/+/, ""), baseUrl).toString();
}

export async function loadPostContent(
  response: GetPostResponse,
): Promise<GetPostResponse> {
  const post = response.data;
  const rawUrl = post.contentUrl || post.ContentUrl;
  if (
    post.content?.trim() ||
    typeof rawUrl !== "string" ||
    !rawUrl.trim()
  ) {
    return response;
  }

  const contentUrl = resolvePostContentUrl(rawUrl);
  if (!contentUrl || !isSafeHttpUrlOrRelative(contentUrl)) {
    throw new Error("Post content URL is invalid.");
  }

  const cachedHtml = postBodyMemoryCache.get(contentUrl);
  if (cachedHtml) {
    return {
      ...response,
      data: {
        ...post,
        content: cachedHtml,
      },
    };
  }

  const fileResponse = await fetch(contentUrl);
  if (!fileResponse.ok) {
    throw new Error(
      `Unable to load post content (HTTP ${fileResponse.status}).`,
    );
  }

  const contentType = fileResponse.headers.get("content-type") || "";
  const rawContent = await fileResponse.text();
  const isJson =
    /\.json(?:[?#]|$)/i.test(contentUrl) ||
    contentType.toLowerCase().includes("application/json");

  let content = rawContent;
  if (isJson) {
    let payload: unknown;
    try {
      payload = JSON.parse(rawContent);
    } catch {
      throw new Error("Post content file is not valid JSON.");
    }

    if (
      typeof payload !== "object" ||
      payload === null ||
      Array.isArray(payload) ||
      !("html" in payload) ||
      typeof payload.html !== "string"
    ) {
      throw new Error("Post content file does not contain HTML.");
    }

    content = payload.html;
  }

  if (!content.trim()) {
    throw new Error("Post content file is empty.");
  }

  rememberPostBody(contentUrl, content);

  return {
    ...response,
    data: {
      ...post,
      content,
    },
  };
}
