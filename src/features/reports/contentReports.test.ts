import { beforeEach, describe, expect, it, vi } from "vitest";
import { translations } from "../../i18n";
import { isSafeMediaPreviewUrl } from "./utils/safeMediaUrl";
import { axiosClient } from "../../lib/axios";
import {
  dismissContentReport,
  getContentReportStats,
  getContentReports,
  resolveContentReport,
} from "./api/contentReports";

const keysOf = (value: unknown, prefix = ""): string[] => {
  if (!value || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>)
    .flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k))
    .sort();
};

describe("Unified Content Reports i18n parity", () => {
  const viKeys = keysOf(translations.vi.reports.contentReports);

  it.each(["en", "zh"] as const)(
    "%s contentReports translations match vi keys",
    (lang) => {
      expect(keysOf(translations[lang].reports.contentReports)).toEqual(viKeys);
    },
  );
});

describe("isSafeMediaPreviewUrl", () => {
  it("accepts http, https, and safe relative URLs", () => {
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn/r.mp4")).toBe(
      true,
    );
    expect(isSafeMediaPreviewUrl("http://localhost:7001/covers/a.webp")).toBe(
      true,
    );
    expect(isSafeMediaPreviewUrl("/uploads/covers/a.webp")).toBe(true);
  });

  it("rejects unsafe schemes, protocol-relative URLs, backslashes, and control chars", () => {
    expect(isSafeMediaPreviewUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMediaPreviewUrl("data:video/mp4;base64,AAAA")).toBe(false);
    expect(isSafeMediaPreviewUrl("//evil.example/a.mp4")).toBe(false);
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn\\bad")).toBe(
      false,
    );
    expect(isSafeMediaPreviewUrl("https://cdn.catspeak.com.vn/a\nb.mp4")).toBe(
      false,
    );
    expect(isSafeMediaPreviewUrl("")).toBe(false);
    expect(isSafeMediaPreviewUrl(null)).toBe(false);
  });
});

describe("Content Reports API client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("getContentReports calls GET /content-reports with filters", async () => {
    const mockRes = { total_records: 1, page: 1, pageSize: 10, data: [] };
    const getSpy = vi
      .spyOn(axiosClient, "get")
      .mockResolvedValue({ data: mockRes });

    const res = await getContentReports({
      TargetType: "GlobalNews",
      Status: "Pending",
      Severity: "High",
      Page: 1,
      PageSize: 10,
    });

    expect(getSpy).toHaveBeenCalledWith("/content-reports", {
      params: {
        TargetType: "GlobalNews",
        Status: "Pending",
        Severity: "High",
        Page: 1,
        PageSize: 10,
      },
    });
    expect(res).toEqual(mockRes);
  });

  it("getContentReportStats calls GET /content-reports/statistics", async () => {
    const mockStats = { totalPending: 2, highSeverityPending: 1 };
    const getSpy = vi
      .spyOn(axiosClient, "get")
      .mockResolvedValue({ data: mockStats });

    const res = await getContentReportStats();

    expect(getSpy).toHaveBeenCalledWith("/content-reports/statistics");
    expect(res).toEqual(mockStats);
  });

  it("dismissContentReport calls PATCH /content-reports/:id/dismiss", async () => {
    const mockReport = { reportId: 12, status: "Dismissed" };
    const patchSpy = vi
      .spyOn(axiosClient, "patch")
      .mockResolvedValue({ data: mockReport });

    const res = await dismissContentReport(12, true, "False alarm");

    expect(patchSpy).toHaveBeenCalledWith("/content-reports/12/dismiss", {
      restoreHiddenContent: true,
      note: "False alarm",
    });
    expect(res).toEqual(mockReport);
  });

  it("resolveContentReport calls POST /content-reports/:id/resolve", async () => {
    const mockResult = { message: "Blocked" };
    const postSpy = vi
      .spyOn(axiosClient, "post")
      .mockResolvedValue({ data: mockResult });

    const res = await resolveContentReport(12, {
      action: "Block",
      reason: "Policy violation",
    });

    expect(postSpy).toHaveBeenCalledWith("/content-reports/12/resolve", {
      action: "Block",
      reason: "Policy violation",
    });
    expect(res).toEqual(mockResult);
  });
});
