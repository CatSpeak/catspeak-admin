/**
 * The commission UI edits percentages in the human 0..100 range (e.g. `0.5`, `1`,
 * `10`) while the backend stores a decimal fraction in 0..1 (`0.005`, `0.01`,
 * `0.1`). These helpers are the single conversion point for both directions.
 */

/** `0.5 -> 0.005`, `1 -> 0.01`, `10 -> 0.1`, `100 -> 1`. */
export const toBackendCommissionPercent = (displayPercent: number): number => {
  const value = Number(displayPercent)
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 10000
}

/** `0.005 -> 0.5`, `0.01 -> 1`, `0.1 -> 10`, `1 -> 100`. */
export const toDisplayCommissionPercent = (decimalPercent: number): number => {
  const value = Number(decimalPercent)
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 10000) / 100
}
