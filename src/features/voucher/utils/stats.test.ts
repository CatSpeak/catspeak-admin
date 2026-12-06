import { describe, expect, it } from "vitest";
import { getVoucherKpiTotals } from "./stats";
import type { VoucherStatsDto } from "../types";

describe("getVoucherKpiTotals (BA-BUG-02 KPIs)", () => {
  it("counts pendingDeposit in the awaiting KPI", () => {
    const stats: VoucherStatsDto = {
      total: 20,
      active: 6,
      expired: 2,
      disabled: 1,
      draft: 2,
      pendingApproval: 1,
      pendingDeposit: 3,
    };

    expect(getVoucherKpiTotals(stats).awaiting).toBe(6);
  });

  it("counts exhausted, stopped and rejected in the ineffective KPI", () => {
    const stats: VoucherStatsDto = {
      total: 20,
      active: 6,
      expired: 2,
      disabled: 1,
      draft: 2,
      exhausted: 3,
      stopped: 4,
      rejected: 5,
    };

    expect(getVoucherKpiTotals(stats).ineffective).toBe(15);
  });

  it("returns zeroed KPIs for a null stats payload", () => {
    expect(getVoucherKpiTotals(null)).toEqual({
      total: 0,
      active: 0,
      awaiting: 0,
      ineffective: 0,
    });
  });
});
