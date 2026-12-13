import { axiosClient, getResponseData } from "../../../lib/axios";
import type {
  PaginatedReelReportsResponse,
  ReelReportFilterQuery,
} from "../types";

export const getReelReports = async (
  params?: ReelReportFilterQuery,
): Promise<PaginatedReelReportsResponse> => {
  return getResponseData(
    axiosClient.get<PaginatedReelReportsResponse>("/reels/reports", {
      params,
    }),
  );
};
