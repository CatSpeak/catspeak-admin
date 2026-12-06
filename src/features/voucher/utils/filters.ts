import { VoucherScopeTypeEnum } from "../types"
import type { GetVouchersParams, VoucherScopeType } from "../types"

/**
 * Merges a single table filter change into the existing combined filter state so
 * changing one filter never wipes out the others (BA-BUG-02).
 */
const readFilterValue = (value: unknown): string | undefined => {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item === undefined || item === null) continue
      const text = String(item).trim()
      if (text.length > 0) return text
    }
    return undefined
  }
  if (value === undefined || value === null) return undefined
  const text = String(value).trim()
  return text.length > 0 ? text : undefined
}

export const mergeVoucherFilters = (
  current: GetVouchersParams,
  attribute: string,
  value: unknown,
): GetVouchersParams => {
  const next: GetVouchersParams = { ...current }
  const selected = readFilterValue(value)

  switch (attribute) {
    case "global":
      if (selected) next.search = selected
      else delete next.search
      break
    case "status":
      if (selected) next.status = selected
      else delete next.status
      break
    case "discountType":
      if (selected) next.discountType = selected
      else delete next.discountType
      break
    case "sponsorType":
      if (selected) next.sponsorType = selected
      else delete next.sponsorType
      break
    case "scopeType":
      if (selected) next.scopeType = selected
      else delete next.scopeType
      break
    default:
      break
  }

  return next
}

/** Numeric scope value expected by the backend enum (1..5). */
export const scopeTypeToEnum = (scope: VoucherScopeType): number =>
  VoucherScopeTypeEnum[scope]

/** Normalizes string/number scope values returned by the API into a UI scope. */
export const normalizeVoucherScopeType = (
  value: string | number | null | undefined,
): VoucherScopeType => {
  if (
    value === VoucherScopeTypeEnum.SpecificCourses ||
    value === "2" ||
    value === "SpecificCourses"
  ) {
    return "SpecificCourses"
  }
  if (
    value === VoucherScopeTypeEnum.SpecificClasses ||
    value === "3" ||
    value === "SpecificClasses"
  ) {
    return "SpecificClasses"
  }
  if (
    value === VoucherScopeTypeEnum.SpecificInstructors ||
    value === "4" ||
    value === "SpecificInstructors"
  ) {
    return "SpecificInstructors"
  }
  if (
    value === VoucherScopeTypeEnum.InternalCourses ||
    value === "5" ||
    value === "InternalCourses"
  ) {
    return "InternalCourses"
  }
  return "All"
}
