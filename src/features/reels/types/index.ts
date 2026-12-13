export type ReelPrivacy = "Public" | "Private";

export type ReelLanguageCommunity =
  | "All"
  | "English"
  | "Chinese"
  | "Japanese"
  | "Vietnamese";

// Mapped statuses for the frontend UI display
export type ReelStatus = "Published" | "Draft" | "Processing" | "Failed";
export type ChallengeStatusFilter = "All" | "Active" | "Upcoming" | "Completed";

export interface ChallengeDto {
  challengeId: number;
  hashtag?: string | null;
  name?: string | null;
  description?: string | null;
  bannerUrl?: string | null;
  startDate: string;
  endDate: string;
  status?: string | null;
  createdAt?: string;
}

export interface ChallengeCreateDto {
  hashtag: string;
  name: string;
  description: string;
  bannerFile?: File | null;
  startDate: string;
  endDate: string;
}

export interface ChallengeResponseDto {
  message?: string | null;
  data?: ChallengeDto | null;
}

export interface ReelDto {
  reelId: number;
  accountId?: number | null;
  username?: string | null;
  avatarUrl?: string | null;
  nickname?: string | null;
  title?: string | null;
  description?: string | null;
  videoUrl?: string | null;
  coverUrl?: string | null;
  privacy: ReelPrivacy;
  languageCommunity?: string | null;
  source?: string | null;
  status?: string | null; // e.g. "Public", "Private", "Blocked", "Warned"
  blockReason?: string | null;
  viewCount: number;
  createdAt: string;
  likesCount: number;
  isLiked: boolean;
  commentsCount: number;
  hashtags?: string[] | null;
  connectedChallenges?: ChallengeDto[] | null;

  // Custom local field for simulated fields like duration or scheduled dates
  duration?: number; // duration in seconds
  scheduledAt?: string | null; // scheduled publish date ISO string
}

export interface WarnOrBlockReelDto {
  status: "Public" | "Private" | "Blocked" | "Warned";
  blockReason?: string | null;
}

export interface UploadReelPayload {
  Title: string;
  Description: string;
  Privacy: ReelPrivacy;
  LanguageCommunity: ReelLanguageCommunity;
  VideoFile: File;
  CoverFile?: File | null;
  Tags?: string[];
  ScheduledAt?: string | null;
}

export interface UpdateReelMetadataPayload {
  title?: string;
  description?: string;
  privacy?: ReelPrivacy;
  tags?: string[];
  coverUrl?: string;
  scheduledAt?: string | null;
}

export interface ActionResponseDto {
  success?: boolean;
  message?: string | null;
}

export interface ReelResponseDto {
  message?: string | null;
  data?: ReelDto | null;
}

export interface ReelFilterParams {
  search: string;
  status: ReelStatus | "All";
  startDate: string | null;
  endDate: string | null;
  sortBy: "createdAt" | "viewCount" | "duration" | "title";
  sortOrder: "asc" | "desc";
}

export interface ReelStatisticsDto {
  totalReels: number;
  displaying: number;
  hidden: number;
  pendingReports?: number;
}

export type ReelReportSeverity = "High" | "Medium" | "Low";
export type ReelReportStatus = "Pending" | "Approved" | "Dismissed";
export type ReelReportResolutionAction = "Warn" | "Block" | "Delete";

export interface AdminReelReportDto {
  reportId: number;
  reelId: number;
  reelTitle?: string | null;
  reelDescription?: string | null;
  reelVideoUrl?: string | null;
  reelCoverUrl?: string | null;
  reelStatus?: string | null;
  reelBlockReason?: string | null;
  reelAuthorId?: number | null;
  reelAuthorUsername?: string | null;
  reelAuthorAvatarUrl?: string | null;
  reelLanguageCommunity?: string | null;
  reporterId: number;
  reporterUsername?: string | null;
  reporterAvatarUrl?: string | null;
  category: string;
  description: string;
  severity: ReelReportSeverity | string;
  status: ReelReportStatus | string;
  createdAt: string;
}

export interface ReelReportFilterQuery {
  SearchKeyword?: string;
  Status?: ReelReportStatus | "All";
  Severity?: ReelReportSeverity | "All";
  Page?: number;
  PageSize?: number;
}

export interface PaginatedReelReportsResponse {
  total_records: number;
  page: number;
  pageSize: number;
  data: AdminReelReportDto[];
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
