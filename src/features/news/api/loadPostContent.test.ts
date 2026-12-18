import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "../types";
import {
  clearPostContentMemoryCache,
  loadPostContent,
} from "./loadPostContent";

const makePost = (overrides: Partial<Post> = {}): Post => ({
  postId: 7,
  accountId: 1,
  authorName: "Admin",
  avatarUrl: "",
  content: "",
  privacy: "Public",
  createDate: "",
  lastEdited: "",
  totalReactions: 0,
  currentUserReaction: null,
  media: [],
  slug: "article",
  totalComments: 0,
  viewCount: 0,
  shareCount: 0,
  languageCommunity: "Vietnamese",
  ...overrides,
});

describe("loadPostContent", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    clearPostContentMemoryCache();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("fetches JSON content directly from the post content URL and reuses memory cache", async () => {
    const url = "https://s3-minio.catspeak.com.vn/catspeak-public/posts/a.json";
    fetchMock.mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      text: async () => JSON.stringify({ v: 1, html: "<p>Article body</p>" }),
    });

    const first = await loadPostContent({
      message: "Success",
      data: makePost({ contentUrl: url }),
    });
    const second = await loadPostContent({
      message: "Success",
      data: makePost({ contentUrl: url }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(url);
    expect(first.data.content).toBe("<p>Article body</p>");
    expect(second.data.content).toBe("<p>Article body</p>");
  });

  it("resolves relative posts/{guid}.json storage keys cleanly without external helpers", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      text: async () => JSON.stringify({ v: 1, html: "<p>Relative body</p>" }),
    });

    const result = await loadPostContent({
      data: makePost({ contentUrl: "posts/abc123.json" }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/posts\/abc123\.json$/);
    expect(result.data.content).toBe("<p>Relative body</p>");
  });

  it("keeps inline content and does not fetch when no content URL is present", async () => {
    const result = await loadPostContent({
      data: makePost({ content: "<p>Already loaded</p>" }),
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.data.content).toBe("<p>Already loaded</p>");
  });

  it("rejects unsuccessful storage responses instead of returning empty editor content", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      headers: { get: () => "application/json" },
      text: async () => "",
    });

    await expect(
      loadPostContent({
        data: makePost({
          contentUrl:
            "https://s3-minio.catspeak.com.vn/catspeak-public/posts/missing.json",
        }),
      }),
    ).rejects.toThrow("HTTP 404");
  });
});
