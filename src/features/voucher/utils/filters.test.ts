import { describe, expect, it } from "vitest";
import {
  mergeVoucherFilters,
  normalizeVoucherScopeType,
  scopeTypeToEnum,
} from "./filters";

describe("mergeVoucherFilters (BA-BUG-02)", () => {
  it("keeps all active filters when a new one is applied", () => {
    let filters = mergeVoucherFilters({}, "global", "summer");
    filters = mergeVoucherFilters(filters, "status", ["Active"]);
    filters = mergeVoucherFilters(filters, "discountType", "Percentage");
    filters = mergeVoucherFilters(filters, "sponsorType", "CatSpeak");
    filters = mergeVoucherFilters(filters, "scopeType", "SpecificInstructors");

    expect(filters).toEqual({
      search: "summer",
      status: "Active",
      discountType: "Percentage",
      sponsorType: "CatSpeak",
      scopeType: "SpecificInstructors",
    });
  });

  it("removes only the cleared filter and preserves the rest", () => {
    const current = {
      search: "summer",
      status: "Active",
      discountType: "Percentage",
      sponsorType: "CatSpeak",
      scopeType: "InternalCourses",
    };

    const clearedStatus = mergeVoucherFilters(current, "status", undefined);
    expect(clearedStatus.status).toBeUndefined();
    expect(clearedStatus.search).toBe("summer");
    expect(clearedStatus.discountType).toBe("Percentage");
    expect(clearedStatus.sponsorType).toBe("CatSpeak");
    expect(clearedStatus.scopeType).toBe("InternalCourses");

    const clearedScope = mergeVoucherFilters(current, "scopeType", []);
    expect(clearedScope.scopeType).toBeUndefined();
    expect(clearedScope.status).toBe("Active");
  });

  it("uses the first non-empty value from array filter payloads", () => {
    const merged = mergeVoucherFilters({}, "scopeType", [
      "",
      "SpecificClasses",
    ]);
    expect(merged.scopeType).toBe("SpecificClasses");
  });

  it("ignores unknown filter attributes", () => {
    const current = { search: "abc" };
    expect(mergeVoucherFilters(current, "unknown", "x")).toEqual(current);
  });
});

describe("voucher scope helpers", () => {
  it("maps UI scopes to backend enum values", () => {
    expect(scopeTypeToEnum("All")).toBe(1);
    expect(scopeTypeToEnum("SpecificCourses")).toBe(2);
    expect(scopeTypeToEnum("SpecificClasses")).toBe(3);
    expect(scopeTypeToEnum("SpecificInstructors")).toBe(4);
    expect(scopeTypeToEnum("InternalCourses")).toBe(5);
  });

  it("normalizes string and numeric API values", () => {
    expect(normalizeVoucherScopeType(4)).toBe("SpecificInstructors");
    expect(normalizeVoucherScopeType("4")).toBe("SpecificInstructors");
    expect(normalizeVoucherScopeType("SpecificInstructors")).toBe(
      "SpecificInstructors",
    );
    expect(normalizeVoucherScopeType(5)).toBe("InternalCourses");
    expect(normalizeVoucherScopeType("InternalCourses")).toBe("InternalCourses");
    expect(normalizeVoucherScopeType(2)).toBe("SpecificCourses");
    expect(normalizeVoucherScopeType("SpecificClasses")).toBe("SpecificClasses");
    expect(normalizeVoucherScopeType(null)).toBe("All");
    expect(normalizeVoucherScopeType(undefined)).toBe("All");
  });
});
