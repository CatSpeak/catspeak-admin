import { axiosClient, getResponseData } from "../../../lib/axios";

export interface TrendReviewItem {
  intakeId: string;
  postId: number;
  title: string;
  content: string;
  slug: string;
  languageCommunity: string;
  createdAtUtc: string;
  sourceKey: string;
  sourceTitle: string;
  sourceUrl: string;
  summary: string | null;
  publishedAtUtc: string | null;
  topics: string[];
  mediaUrls: string[];
  imagePrompt?: string | null;
  hasImage: boolean;
}

export interface TrendReviewPageResponse {
  items: TrendReviewItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface TrendPipelineCommunityResult {
  languageCommunity: string;
  fetchedCount: number;
  discoveredCount: number;
  claimedCount: number;
  draftedCount: number;
  imageFailedCount: number;
  skippedCount: number;
  releasedCount: number;
  errorSummary?: string | null;
}

export type TrendPipelineState = "Idle" | "Running" | "Completed" | "Failed";

export interface TrendPipelineStatus {
  state: TrendPipelineState;
  runId?: string | null;
  triggerSource?: string | null;
  targetCommunity?: string | null;
  startedAtUtc?: string | null;
  completedAtUtc?: string | null;
  lastRunAtUtc?: string | null;
  lastSuccessAtUtc?: string | null;
  errorSummary?: string | null;
  communities: TrendPipelineCommunityResult[];
}

export interface RegenerateTrendImageResponse {
  postId?: number;
  mediaUrls?: string[];
  mediaUrl?: string | null;
  hasImage?: boolean;
  imagePrompt?: string | null;
}

export interface GetPendingTrendReviewsParams {
  languageCommunity?: string;
  page?: number;
  pageSize?: number;
}

function normalizeTrendReviewItem(
  item: Omit<TrendReviewItem, "hasImage"> & { hasImage?: boolean },
): TrendReviewItem {
  const mediaUrls = Array.isArray(item.mediaUrls) ? item.mediaUrls : [];
  const topics = Array.isArray(item.topics) ? item.topics : [];
  const hasImage =
    typeof item.hasImage === "boolean" ? item.hasImage : mediaUrls.length > 0;

  return {
    ...item,
    topics,
    mediaUrls,
    imagePrompt: item.imagePrompt ?? null,
    hasImage,
  };
}

function normalizePipelineStatus(
  status: Partial<TrendPipelineStatus> | null | undefined,
): TrendPipelineStatus {
  const validStates: TrendPipelineState[] = [
    "Idle",
    "Running",
    "Completed",
    "Failed",
  ];
  const state =
    status?.state && validStates.includes(status.state) ? status.state : "Idle";

  return {
    state,
    runId: status?.runId ?? null,
    triggerSource: status?.triggerSource ?? null,
    targetCommunity: status?.targetCommunity ?? null,
    startedAtUtc: status?.startedAtUtc ?? null,
    completedAtUtc: status?.completedAtUtc ?? null,
    lastRunAtUtc: status?.lastRunAtUtc ?? null,
    lastSuccessAtUtc: status?.lastSuccessAtUtc ?? null,
    errorSummary: status?.errorSummary ?? null,
    communities: Array.isArray(status?.communities) ? status.communities : [],
  };
}

export const getPendingTrendReviewCount = async (
  languageCommunity?: string,
): Promise<number> => {
  const params =
    languageCommunity && languageCommunity !== "All"
      ? { languageCommunity }
      : undefined;

  const data = await getResponseData(
    axiosClient.get<number | { count?: number; totalCount?: number }>(
      "/post/pending-review/count",
      { params },
    ),
  );

  if (typeof data === "number" && Number.isFinite(data)) {
    return Math.max(0, data);
  }
  if (data && typeof data === "object") {
    if (typeof data.count === "number" && Number.isFinite(data.count)) {
      return Math.max(0, data.count);
    }
    if (
      typeof data.totalCount === "number" &&
      Number.isFinite(data.totalCount)
    ) {
      return Math.max(0, data.totalCount);
    }
  }
  return 0;
};

export const getPendingTrendReviews = async (
  params?: GetPendingTrendReviewsParams,
): Promise<TrendReviewPageResponse> => {
  const queryParams: Record<string, string | number> = {};
  if (params?.languageCommunity && params.languageCommunity !== "All") {
    queryParams.languageCommunity = params.languageCommunity;
  }
  if (typeof params?.page === "number") {
    queryParams.page = params.page;
  }
  if (typeof params?.pageSize === "number") {
    queryParams.pageSize = params.pageSize;
  }

  const data = await getResponseData(
    axiosClient.get<TrendReviewPageResponse | TrendReviewItem[]>(
      "/post/pending-review",
      { params: queryParams },
    ),
  );

  if (Array.isArray(data)) {
    const normalizedItems = data.map(normalizeTrendReviewItem);
    return {
      items: normalizedItems,
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? Math.max(normalizedItems.length, 20),
      totalCount: normalizedItems.length,
      totalPages: normalizedItems.length > 0 ? 1 : 0,
    };
  }

  const items = Array.isArray(data?.items)
    ? data.items.map(normalizeTrendReviewItem)
    : [];
  const page = typeof data?.page === "number" ? data.page : params?.page ?? 1;
  const pageSize =
    typeof data?.pageSize === "number" ? data.pageSize : params?.pageSize ?? 20;
  const totalCount =
    typeof data?.totalCount === "number" ? data.totalCount : items.length;
  const totalPages =
    typeof data?.totalPages === "number"
      ? data.totalPages
      : pageSize > 0
        ? Math.ceil(totalCount / pageSize)
        : 0;

  return {
    items,
    page,
    pageSize,
    totalCount,
    totalPages,
  };
};

export const approveTrendReview = async (postId: number): Promise<void> => {
  await axiosClient.post(`/post/${postId}/approve`);
};

export const rejectTrendReview = async (
  postId: number,
  reason?: string,
): Promise<void> => {
  const trimmedReason = reason?.trim();
  await axiosClient.post(`/post/${postId}/reject`, {
    reason: trimmedReason ? trimmedReason : undefined,
  });
};

export const regenerateTrendImage = async (
  postId: number,
  imagePrompt?: string,
): Promise<RegenerateTrendImageResponse> => {
  const trimmedPrompt = imagePrompt?.trim();
  const data = await getResponseData(
    axiosClient.post<RegenerateTrendImageResponse>(
      `/post/${postId}/regenerate-image`,
      {
        imagePrompt: trimmedPrompt ? trimmedPrompt : undefined,
      },
    ),
  );
  return data ?? {};
};

export const triggerTrendPipeline = async (
  languageCommunity?: string | null,
): Promise<TrendPipelineStatus | null> => {
  const data = await getResponseData(
    axiosClient.post<Partial<TrendPipelineStatus> | null>(
      "/post/trend-pipeline/run",
      {
        languageCommunity:
          languageCommunity && languageCommunity !== "All"
            ? languageCommunity
            : null,
      },
    ),
  );
  return data ? normalizePipelineStatus(data) : null;
};

export const getTrendPipelineStatus =
  async (): Promise<TrendPipelineStatus> => {
    const data = await getResponseData(
      axiosClient.get<Partial<TrendPipelineStatus>>("/post/trend-pipeline/status"),
    );
    return normalizePipelineStatus(data);
  };
