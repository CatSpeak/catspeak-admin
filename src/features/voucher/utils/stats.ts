import type { VoucherStatsDto } from "../types"

export interface VoucherKpiTotals {
  total: number
  active: number
  ineffective: number
  awaiting: number
}

/**
 * KPI aggregation for the voucher dashboard:
 * - `awaiting` = pendingApproval + pendingDeposit + draft
 * - `ineffective` = disabled + expired + exhausted + stopped + rejected
 */
export const getVoucherKpiTotals = (
  stats: VoucherStatsDto | null,
): VoucherKpiTotals => ({
  total: stats?.total ?? 0,
  active: stats?.active ?? 0,
  awaiting:
    (stats?.pendingApproval ?? 0) +
    (stats?.pendingDeposit ?? 0) +
    (stats?.draft ?? 0),
  ineffective:
    (stats?.disabled ?? 0) +
    (stats?.expired ?? 0) +
    (stats?.exhausted ?? 0) +
    (stats?.stopped ?? 0) +
    (stats?.rejected ?? 0),
})
