import { describe, expect, it } from "vitest";
import {
  toBackendCommissionPercent,
  toDisplayCommissionPercent,
} from "./commissionPercent";

describe("commission percentage conversion", () => {
  it("converts UI percentages (0..100) to backend decimals (0..1)", () => {
    expect(toBackendCommissionPercent(0.5)).toBe(0.005);
    expect(toBackendCommissionPercent(1)).toBe(0.01);
    expect(toBackendCommissionPercent(10)).toBe(0.1);
    expect(toBackendCommissionPercent(100)).toBe(1);
  });

  it("converts backend decimals (0..1) back to UI percentages (0..100)", () => {
    expect(toDisplayCommissionPercent(0.005)).toBe(0.5);
    expect(toDisplayCommissionPercent(0.01)).toBe(1);
    expect(toDisplayCommissionPercent(0.1)).toBe(10);
    expect(toDisplayCommissionPercent(1)).toBe(100);
  });

  it("round-trips common rates without drift", () => {
    for (const rate of [0.5, 1, 2.5, 10, 33.33, 100]) {
      expect(toDisplayCommissionPercent(toBackendCommissionPercent(rate))).toBe(
        rate,
      );
    }
  });

  it("falls back to zero for non-numeric input", () => {
    expect(toBackendCommissionPercent(Number.NaN)).toBe(0);
    expect(toDisplayCommissionPercent(Number.NaN)).toBe(0);
  });
});
