import { axiosClient } from "../../../lib/axios"

/**
 * Bật/tắt cờ khóa học nội bộ CatSpeak (PUT /api/vouchers/courses/{id}/internal).
 */
export const setVoucherCourseInternal = async (
  courseId: number,
  isInternal: boolean,
): Promise<void> => {
  await axiosClient.put(`/vouchers/courses/${courseId}/internal`, {
    isInternal,
  })
}
