import { axiosClient, getResponseData } from "../../../lib/axios"
import type {
  VoucherInstructorListResponse,
  VoucherInstructorOptionDto,
} from "../types"

/**
 * Danh sách giáo viên đã được duyệt để chọn cho phạm vi
 * `SpecificInstructors` (GET /api/vouchers/instructors).
 */
type RawInstructorResponse = {
  items?: VoucherInstructorOptionDto[]
  data?: VoucherInstructorOptionDto[]
  total?: number
  totalCount?: number
  total_records?: number
  page?: number
  pageSize?: number
  additionalData?: { totalCount?: number }
}

export const getVoucherInstructors = async (
  search = "",
  page = 1,
  pageSize = 30,
): Promise<VoucherInstructorListResponse> => {
  const params: Record<string, unknown> = { page, pageSize }
  const keyword = search.trim()
  if (keyword) params.search = keyword

  const raw = await getResponseData(
    axiosClient.get<RawInstructorResponse>("/vouchers/instructors", {
      params,
    }),
  )

  const items = Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(raw?.data)
      ? raw.data
      : []
  const total =
    raw?.total ??
    raw?.totalCount ??
    raw?.total_records ??
    raw?.additionalData?.totalCount ??
    items.length

  return {
    items,
    total,
    page: raw?.page ?? page,
    pageSize: raw?.pageSize ?? pageSize,
  }
}
