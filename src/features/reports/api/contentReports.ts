import { axiosClient, getResponseData } from "../../../lib/axios";

export type ContentReportTargetType =
  | "Reel"
  | "Letter"
  | "News"
  | "GlobalNews"
  | "Comment"
  | "PostComment"
  | "ReelComment";
export type ContentReportSeverity = "High" | "Medium" | "Low";
export type ContentReportStatus = "Pending" | "Approved" | "Dismissed";
export type ContentReportResolutionAction = "Warn" | "Block" | "Delete";

export interface AdminContentReportDto {
  reportId: number;
  targetType: ContentReportTargetType | string;
  targetId: number;
  parentTargetId?: number | null;
  reporterId: number;
  reporterUsername?: string | null;
  reporterAvatarUrl?: string | null;
  category: string;
  description: string;
  severity: ContentReportSeverity | string;
  status: ContentReportStatus | string;
  createdAt: string;
  resolvedByAdminId?: number | null;
  resolvedByAdminUsername?: string | null;
  resolvedAction?: string | null;
  adminNote?: string | null;
  resolvedAt?: string | null;
  targetExists: boolean;
  targetTitle?: string | null;
  targetContent?: string | null;
  targetStatus?: string | null;
  targetBlockReason?: string | null;
  targetIsAutoHidden: boolean;
  targetAuthorId?: number | null;
  targetAuthorUsername?: string | null;
  targetAuthorAvatarUrl?: string | null;
  targetLanguageCommunity?: string | null;
  videoUrl?: string | null;
  coverUrl?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  postSlug?: string | null;
  postType?: number | null;
  storyExpiresAt?: string | null;
  storyIsReported?: boolean | null;
}

export interface ContentReportStatisticsDto {
  totalPending: number;
  highSeverityPending: number;
  resolvedCount: number;
  reelPending: number;
  letterPending: number;
  newsPending: number;
  globalNewsPending: number;
  commentPending: number;
}

export interface ContentReportFilterQuery {
  TargetType?: ContentReportTargetType | "All";
  Status?: ContentReportStatus | "All";
  Severity?: ContentReportSeverity | "All";
  SearchKeyword?: string;
  Page?: number;
  PageSize?: number;
}

export interface PaginatedContentReportsResponse {
  total_records: number;
  page: number;
  pageSize: number;
  data: AdminContentReportDto[];
  additionalData?: {
    currentPage: number;
    pageSize: number;
    totalPages: number;
    totalCount: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
    summary?: Record<string, number>;
  };
}

export const getContentReports = async (
  params?: ContentReportFilterQuery,
): Promise<PaginatedContentReportsResponse> => {
  return getResponseData(
    axiosClient.get<PaginatedContentReportsResponse>("/content-reports", {
      params,
    }),
  );
};

export const getContentReportStats =
  async (): Promise<ContentReportStatisticsDto> => {
    return getResponseData(
      axiosClient.get<ContentReportStatisticsDto>(
        "/content-reports/statistics",
      ),
    );
  };

export const dismissContentReport = async (
  reportId: number,
  restoreHiddenContent = true,
  note?: string,
): Promise<AdminContentReportDto> => {
  return getResponseData(
    axiosClient.patch<AdminContentReportDto>(
      `/content-reports/${reportId}/dismiss`,
      {
        restoreHiddenContent,
        note: note?.trim() || undefined,
      },
    ),
  );
};

export const resolveContentReport = async (
  reportId: number,
  payload: { action: ContentReportResolutionAction; reason?: string },
): Promise<{ message?: string }> => {
  return getResponseData(
    axiosClient.post<{ message?: string }>(
      `/content-reports/${reportId}/resolve`,
      payload,
    ),
  );
};
