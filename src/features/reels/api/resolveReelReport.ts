import { axiosClient, getResponseData } from "../../../lib/axios";
import type {
  ActionResponseDto,
  ReelReportResolutionAction,
} from "../types";

export const resolveReelReport = async (
  reportId: number,
  payload: { action: ReelReportResolutionAction; reason?: string },
): Promise<ActionResponseDto> => {
  return getResponseData(
    axiosClient.post<ActionResponseDto>(
      `/reels/reports/${reportId}/resolve`,
      payload,
    ),
  );
};
