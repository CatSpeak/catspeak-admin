import { describe, expect, it, vi } from "vitest";
import { translations } from "../../../i18n";
import type { UpdatePostPayload } from "../types";
import {
  getSafeSourceUrl,
  sanitizePipelineErrorSummary,
  saveAndMaybeApproveTrendDraft,
} from "./trendReviewHelpers";

describe("getSafeSourceUrl", () => {
  it("accepts valid http and https URLs and returns trimmed value", () => {
    expect(getSafeSourceUrl("https://news.example.com/article?id=42")).toBe(
      "https://news.example.com/article?id=42",
    );
    expect(getSafeSourceUrl("  http://example.org/post  ")).toBe(
      "http://example.org/post",
    );
  });

  it("blocks dangerous schemes, protocol-relative, backslashes, control chars, and empty inputs", () => {
    expect(getSafeSourceUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeSourceUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(getSafeSourceUrl("vbscript:msgbox(1)")).toBeNull();
    expect(getSafeSourceUrl("//evil.com/path")).toBeNull();
    expect(getSafeSourceUrl("/\\evil.com/path")).toBeNull();
    expect(getSafeSourceUrl("https://example.com\\path")).toBeNull();
    expect(getSafeSourceUrl("https://example.com/\npath")).toBeNull();
    expect(getSafeSourceUrl("https://example.com/\x00")).toBeNull();
    expect(getSafeSourceUrl("https://example.com/\x7f")).toBeNull();
    expect(getSafeSourceUrl("")).toBeNull();
    expect(getSafeSourceUrl("   ")).toBeNull();
    expect(getSafeSourceUrl(null)).toBeNull();
    expect(getSafeSourceUrl(undefined)).toBeNull();
  });
});

describe("saveAndMaybeApproveTrendDraft", () => {
  const basePayload: UpdatePostPayload = {
    id: 42,
    Title: "Updated AI trend headline",
    Content: "<p>Edited body</p>",
    Privacy: "Public",
    Slug: "updated-ai-trend-headline",
    LanguageCommunity: "Vietnamese",
    TopicIds: [1, 2],
  };

  it("keeps Privacy as Private and does not call approveFn when wantsPublic is false", async () => {
    const updatePostFn = vi.fn().mockResolvedValue({ ok: true });
    const approveFn = vi.fn().mockResolvedValue(undefined);

    await saveAndMaybeApproveTrendDraft({
      postId: 42,
      payload: { ...basePayload, Privacy: "Private" },
      wantsPublic: false,
      updatePostFn,
      approveFn,
    });

    expect(updatePostFn).toHaveBeenCalledTimes(1);
    expect(updatePostFn).toHaveBeenCalledWith(42, {
      ...basePayload,
      id: 42,
      Privacy: "Private",
    });
    expect(approveFn).not.toHaveBeenCalled();
  });

  it("saves with Privacy Private first and then calls approveFn when wantsPublic is true", async () => {
    const callOrder: string[] = [];
    const updatePostFn = vi.fn(async () => {
      callOrder.push("update");
      return { ok: true };
    });
    const approveFn = vi.fn(async () => {
      callOrder.push("approve");
    });

    await saveAndMaybeApproveTrendDraft({
      postId: 42,
      payload: basePayload,
      wantsPublic: true,
      updatePostFn,
      approveFn,
    });

    expect(callOrder).toEqual(["update", "approve"]);
    expect(updatePostFn).toHaveBeenCalledWith(42, {
      ...basePayload,
      id: 42,
      Privacy: "Private",
    });
    expect(approveFn).toHaveBeenCalledWith(42);
  });

  it("does not call approveFn if updatePostFn fails", async () => {
    const updatePostFn = vi
      .fn()
      .mockRejectedValue(new Error("Validation error"));
    const approveFn = vi.fn().mockResolvedValue(undefined);

    await expect(
      saveAndMaybeApproveTrendDraft({
        postId: 42,
        payload: basePayload,
        wantsPublic: true,
        updatePostFn,
        approveFn,
      }),
    ).rejects.toThrow("Validation error");

    expect(updatePostFn).toHaveBeenCalledTimes(1);
    expect(approveFn).not.toHaveBeenCalled();
  });
});

describe("sanitizePipelineErrorSummary", () => {
  it("strips control chars, collapses whitespace, and bounds length", () => {
    expect(sanitizePipelineErrorSummary(null)).toBeNull();
    expect(sanitizePipelineErrorSummary("   \n\t  ")).toBeNull();
    expect(
      sanitizePipelineErrorSummary("Timeout\non\tupstream\x00source"),
    ).toBe("Timeout on upstream source");

    const long = "a".repeat(300);
    const result = sanitizePipelineErrorSummary(long, 50);
    expect(result).toHaveLength(50);
    expect(result?.endsWith("…")).toBe(true);
  });
});

describe("news i18n key parity", () => {
  const keysOf = (value: unknown, prefix = ""): string[] => {
    if (!value || typeof value !== "object") return [prefix];
    return Object.entries(value as Record<string, unknown>)
      .flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k))
      .sort();
  };

  it("keeps 100% news key parity across vi, en, and zh", () => {
    const viKeys = keysOf(translations.vi.news);
    expect(keysOf(translations.en.news)).toEqual(viKeys);
    expect(keysOf(translations.zh.news)).toEqual(viKeys);
  });
});
