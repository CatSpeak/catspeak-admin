import { axiosClient, getResponseData } from "../../../lib/axios";
import type { AdminReelReportDto } from "../types";

export const dismissReelReport = async (
  reportId: number,
  restoreHiddenReel = true,
): Promise<AdminReelReportDto> => {
  return getResponseData(
    axiosClient.patch<AdminReelReportDto>(`/reels/reports/${reportId}/dismiss`, {
      restoreHiddenReel,
    }),
  );
};
