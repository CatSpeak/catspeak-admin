import { describe, expect, it, vi, beforeEach } from "vitest";
import { translations } from "../../i18n";
import { isSafeMediaPreviewUrl } from "./utils/safeMediaUrl";
import { axiosClient } from "../../lib/axios";
import { getReelReports } from "./api/getReelReports";
import { dismissReelReport } from "./api/dismissReelReport";
import { resolveReelReport } from "./api/resolveReelReport";

const keysOf = (value: unknown, prefix = ""): string[] => {
  if (!value || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>)
    .flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k))
    .sort();
};

describe("Reel Reports i18n parity", () => {
  const viKeys = keysOf(translations.vi.reels);

  it.each(["en", "zh"] as const)("%s reels translations match vi keys", (lang) => {
    expect(keysOf(translations[lang].reels)).toEqual(viKeys);
  });
});

describe("isSafeMediaPreviewUrl", () => {
  it("accepts safe http, https, and relative paths", () => {
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn/reels/1.mp4")).toBe(true);
    expect(isSafeMediaPreviewUrl("http://localhost:7001/reels/1.mp4")).toBe(true);
    expect(isSafeMediaPreviewUrl("/uploads/reels/cover.jpg")).toBe(true);
  });

  it("rejects unsafe schemes, protocol-relative URLs, backslashes, and control chars", () => {
    expect(isSafeMediaPreviewUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMediaPreviewUrl("data:video/mp4;base64,AAAA")).toBe(false);
    expect(isSafeMediaPreviewUrl("//evil.example/video.mp4")).toBe(false);
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn\\bad")).toBe(false);
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn/a\nb.mp4")).toBe(false);
    expect(isSafeMediaPreviewUrl("")).toBe(false);
    expect(isSafeMediaPreviewUrl(null)).toBe(false);
  });
});

describe("Reel Reports API clients", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("getReelReports calls GET /reels/reports with query params", async () => {
    const mockResponse = { total_records: 1, page: 1, pageSize: 10, data: [] };
    const getSpy = vi.spyOn(axiosClient, "get").mockResolvedValue({ data: mockResponse });

    const res = await getReelReports({ Status: "Pending", Severity: "High", Page: 1, PageSize: 10 });

    expect(getSpy).toHaveBeenCalledWith("/reels/reports", {
      params: { Status: "Pending", Severity: "High", Page: 1, PageSize: 10 },
    });
    expect(res).toEqual(mockResponse);
  });

  it("dismissReelReport calls PATCH /reels/reports/:id/dismiss", async () => {
    const mockReport = { reportId: 7, status: "Dismissed" };
    const patchSpy = vi.spyOn(axiosClient, "patch").mockResolvedValue({ data: mockReport });

    const res = await dismissReelReport(7, true);

    expect(patchSpy).toHaveBeenCalledWith("/reels/reports/7/dismiss", {
      restoreHiddenReel: true,
    });
    expect(res).toEqual(mockReport);
  });

  it("resolveReelReport calls POST /reels/reports/:id/resolve", async () => {
    const mockResult = { message: "Resolved" };
    const postSpy = vi.spyOn(axiosClient, "post").mockResolvedValue({ data: mockResult });

    const res = await resolveReelReport(7, { action: "Block", reason: "Spam" });

    expect(postSpy).toHaveBeenCalledWith("/reels/reports/7/resolve", {
      action: "Block",
      reason: "Spam",
    });
    expect(res).toEqual(mockResult);
  });
});
