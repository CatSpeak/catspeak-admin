import { describe, expect, it, vi } from "vitest";
import { ensureUtcSuffix, formatDateTime, getLocalIsoDateString } from "./utils";
import { validateImportListFile, validateRasterImageFile } from "./fileValidation";
import {
  isProtectedMediaUrl,
  openAuthenticatedMediaInNewTab,
} from "./authenticatedMedia";

describe("admin utils timezone & security helpers", () => {
  it("appends Z only to ISO timestamps missing explicit offset", () => {
    expect(ensureUtcSuffix("2026-11-24T12:00:00")).toBe("2026-11-24T12:00:00Z");
    expect(ensureUtcSuffix("2026-11-24T12:00:00Z")).toBe("2026-11-24T12:00:00Z");
    expect(ensureUtcSuffix("2026-11-24T12:00:00+07:00")).toBe(
      "2026-11-24T12:00:00+07:00",
    );
    expect(formatDateTime("invalid-date")).toBe("—");
  });

  it("formats local calendar YYYY-MM-DD using local date getters", () => {
    const sample = new Date(2026, 0, 5, 23, 55, 0);
    expect(getLocalIsoDateString(sample)).toBe("2026-01-05");
  });

  it("rejects SVG/HTML uploads and permits raster images in validateRasterImageFile", () => {
    const svg = new File(["<svg/>"], "icon.svg", { type: "image/svg+xml" });
    const png = new File(["pngdata"], "photo.png", { type: "image/png" });

    expect(validateRasterImageFile(svg).valid).toBe(false);
    expect(validateRasterImageFile(png).valid).toBe(true);
  });

  it("validates spreadsheet/doc import files and rejects dangerous or oversized uploads", () => {
    const csv = new File(["a@b.com"], "recipients.csv", { type: "text/csv" });
    const exe = new File(["mz"], "payload.exe", { type: "application/octet-stream" });
    const emptyCsv = new File([], "empty.csv", { type: "text/csv" });

    expect(validateImportListFile(csv).valid).toBe(true);
    expect(validateImportListFile(exe)).toEqual({ valid: false, reason: "type" });
    expect(validateImportListFile(emptyCsv)).toEqual({
      valid: false,
      reason: "empty",
    });
  });

  it("detects protected admin/payment/instructor media routes", () => {
    expect(isProtectedMediaUrl("/api/admin/bug-reports/1/screenshots/2")).toBe(
      true,
    );
    expect(isProtectedMediaUrl("/api/payments/reports/99/proof")).toBe(true);
    expect(isProtectedMediaUrl("https://cdn.example.com/public.png")).toBe(
      false,
    );
    expect(isProtectedMediaUrl("blob:https://admin.catspeak/123")).toBe(false);
  });

  it("does not treat a protected-looking path on a foreign origin as protected", () => {
    expect(
      isProtectedMediaUrl("https://evil.example/api/admin/bug-reports/1"),
    ).toBe(false);
    expect(
      isProtectedMediaUrl(
        "https://admin-api.catspeak.com.vn/api/admin/bug-reports/1",
      ),
    ).toBe(true);
  });

  it("rejects protocol-relative media URLs (R6-6)", () => {
    expect(
      isProtectedMediaUrl("//evil.example/api/admin/bug-reports/1"),
    ).toBe(false);
    expect(
      isProtectedMediaUrl("//evil.example/api/payments/reports/1/proof"),
    ).toBe(false);
  });

  it("rejects backslash-smuggled media URLs (M1)", () => {
    expect(
      isProtectedMediaUrl("/\\evil.example/api/admin/bug-reports/1"),
    ).toBe(false);
    expect(
      isProtectedMediaUrl("/api/admin/bug-reports/1\\..\\2"),
    ).toBe(false);
  });

  it("rejects ASCII control characters and accepts uppercase HTTPS (M1)", () => {
    expect(isProtectedMediaUrl("/api/admin/bug-reports/1\u0000")).toBe(false);
    expect(isProtectedMediaUrl("/api/admin/bug-reports/1\t/2")).toBe(false);
    expect(
      isProtectedMediaUrl(
        "HTTPS://admin-api.catspeak.com.vn/api/admin/bug-reports/1",
      ),
    ).toBe(true);
  });

  it("only opens sanitized URLs in a new tab (M1)", () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });

    void openAuthenticatedMediaInNewTab("javascript:alert(1)");
    void openAuthenticatedMediaInNewTab("/\\evil.example/x");
    expect(open).not.toHaveBeenCalled();

    void openAuthenticatedMediaInNewTab(
      "https://admin-api.catspeak.com.vn/public.png",
    );
    expect(open).toHaveBeenCalledWith(
      "https://admin-api.catspeak.com.vn/public.png",
      "_blank",
      "noopener,noreferrer",
    );

    vi.unstubAllGlobals();
  });
});
