export const RULE_STATUSES = ["Draft", "Active", "Archived"] as const;
export type RuleStatus = (typeof RULE_STATUSES)[number];

export const SCORE_STATUSES = ["Published", "Updating"] as const;
export type ScoreStatus = (typeof SCORE_STATUSES)[number];

export const PENALTY_STATUSES = ["Pending", "Confirmed", "Revoked"] as const;
export type PenaltyStatus = (typeof PENALTY_STATUSES)[number];

export const APPEAL_STATUSES = ["Pending", "Approved", "Rejected"] as const;
export type AppealStatus = (typeof APPEAL_STATUSES)[number];

export const TRIGGER_SOURCE_TYPES = [
  "ClassSession",
  "Penalty",
  "Qualification",
] as const;
export type TriggerSourceType = (typeof TRIGGER_SOURCE_TYPES)[number];

export const CRITERIA_GROUPS = [
  "Qualification",
  "Performance",
  "Reliability",
  "Penalty",
  "RuleVersion",
  "Inactivity",
] as const;
export type CriteriaGroup = (typeof CRITERIA_GROUPS)[number];

export const RELIABILITY_OUTCOMES = ["OnTimeClean", "Excluded"] as const;
export type ReliabilityOutcome = (typeof RELIABILITY_OUTCOMES)[number];

export const FEEDBACK_GROUP_BY = [
  "summary",
  "teacher",
  "class",
  "period",
] as const;
export type FeedbackGroupBy = (typeof FEEDBACK_GROUP_BY)[number];

export const FEEDBACK_PERIOD_UNITS = ["day", "week", "month"] as const;
export type FeedbackPeriodUnit = (typeof FEEDBACK_PERIOD_UNITS)[number];

export interface AdminTrustPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminTrustPagedResult<T> {
  data: T[];
  pagination: AdminTrustPagination;
}

export interface ScoringRuleDto {
  id: number;
  version: number;
  status: RuleStatus;
  configJson: string;
  createdByAdminId?: number | null;
  publishedByAdminId?: number | null;
  publishedAtUtc?: string | null;
  createdAtUtc: string;
}

export interface CreateScoringRuleDraftRequest {
  configJson?: string | null;
  cloneFromRuleId?: number | null;
}

export interface UpdateScoringRuleDraftRequest {
  configJson: string;
}

export interface PublishScoringRuleResponse {
  rule: ScoringRuleDto;
  archivedRuleId?: number | null;
  recalculationQueued: boolean;
  recalculationMessage: string;
}

export interface UpsertTeacherQualificationRequest {
  verifiedExperienceYears: number;
  relevantExperienceLevel: number;
  hasPedagogyCertificate: boolean;
  hasHighLanguageCertificate: boolean;
  meetsMinimumGateOnly: boolean;
  note?: string | null;
}

export interface TeacherQualificationDto
  extends UpsertTeacherQualificationRequest {
  teacherAccountId: number;
  teacherName?: string | null;
  teacherEmail?: string | null;
  verifiedByAdminId?: number | null;
  verifiedAtUtc?: string | null;
  updatedAtUtc?: string | null;
}

export interface AdminTeacherTrustBreakdownDto {
  teacherAccountId: number;
  teacherName?: string | null;
  teacherEmail?: string | null;
  profileStatus?: string | null;
  ruleVersionId?: number | null;
  ruleVersion?: number | null;
  status?: string | null;
  rawScore: number;
  penaltyPoints: number;
  preGateScore: number;
  finalScore: number;
  displayedScore?: number | null;
  trustLevel?: string | null;
  safetyGateApplied: boolean;
  qualificationScore: number;
  performanceScore: number;
  reliabilityScore: number;
  eligibleSessionsCount: number;
  eligibleLearnersCount: number;
  lastSessionAtUtc?: string | null;
  calculatedAtUtc?: string | null;
  lastErrorAtUtc?: string | null;
  lastErrorMessage?: string | null;
  qualification?: TeacherQualificationDto | null;
  breakdownJson?: Record<string, unknown> | unknown[] | string | null;
}

export interface AdminTeacherTrustHistoryItemDto {
  id: number;
  ruleVersionId?: number | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  previousScore?: number | null;
  newScore?: number | null;
  previousDisplayedScore?: number | null;
  newDisplayedScore?: number | null;
  delta?: number | null;
  previousTrustLevel?: string | null;
  newTrustLevel?: string | null;
  changeType?: string | null;
  criteriaGroup?: string | null;
  triggerEventType?: string | null;
  triggerSourceType?: string | null;
  triggerSourceId?: string | null;
  reasonCode?: string | null;
  reasonSummary?: string | null;
  isAppealable: boolean;
  createdAtUtc: string;
}

export interface AdminTriggerRecalcRequest {
  reasonSummary?: string | null;
}

export interface AdminTriggerRecalcResponse {
  success: boolean;
  skipped: boolean;
  skipReason?: string | null;
  teacherAccountId: number;
  status?: string | null;
  finalScore?: number | null;
  displayedScore?: number | null;
  trustLevel?: string | null;
  historyId?: number | null;
  outboxEnqueued: boolean;
  errorMessage?: string | null;
}

export interface CreateTeacherTrustPenaltyRequest {
  teacherAccountId: number;
  sourceModule: string;
  sourceEventId: string;
  points: number;
  reason: string;
  effectiveAtUtc?: string | null;
  expiresAtUtc?: string | null;
  confirmImmediately?: boolean;
}

export interface RevokeTeacherTrustPenaltyRequest {
  revokeReason: string;
}

export interface TeacherTrustPenaltyDto {
  id: number;
  teacherAccountId: number;
  teacherName?: string | null;
  sourceModule: string;
  sourceEventId: string;
  points: number;
  reason: string;
  status: PenaltyStatus;
  effectiveAtUtc: string;
  expiresAtUtc?: string | null;
  confirmedByAdminId?: number | null;
  confirmedAtUtc?: string | null;
  revokedByAdminId?: number | null;
  revokedAtUtc?: string | null;
  revokeReason?: string | null;
  createdAtUtc: string;
}

export interface AdminAppealEvidenceItemDto {
  index: number;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  downloadUrl: string;
}

export interface AdminTeacherTrustAppealDto {
  id: number;
  teacherAccountId: number;
  teacherName?: string | null;
  scoreHistoryId?: number | null;
  triggerSourceType?: string | null;
  triggerSourceId?: string | null;
  criteriaGroup?: string | null;
  reason?: string | null;
  status: AppealStatus;
  submittedAtUtc: string;
  reviewedByAdminId?: number | null;
  reviewedAtUtc?: string | null;
  adminResolutionNote?: string | null;
  resolutionAction?: string | null;
  evidence: AdminAppealEvidenceItemDto[];
}

export interface AdminAppealSourceContextDto {
  sourceType?: string | null;
  sourceId?: string | null;
  classSessionId?: number | null;
  classId?: number | null;
  outcome?: string | null;
  exclusionReason?: string | null;
  isForceMajeureApproved?: boolean | null;
  overriddenByAppealId?: number | null;
  penaltyStatus?: string | null;
  penaltyPoints?: number | null;
  qualificationVerifiedAtUtc?: string | null;
}

export interface AdminTeacherTrustAppealDetailDto
  extends AdminTeacherTrustAppealDto {
  sourceContext?: AdminAppealSourceContextDto | null;
}

export interface ApproveTeacherTrustAppealRequest {
  resolutionNote?: string | null;
  qualificationUpdate?: UpsertTeacherQualificationRequest | null;
}

export interface RejectTeacherTrustAppealRequest {
  resolutionNote: string;
}

export interface FeedbackResponseRateQueryRequest {
  fromUtc?: string;
  toUtc?: string;
  teacherAccountId?: number;
  classId?: number;
  groupBy?: FeedbackGroupBy;
  periodUnit?: FeedbackPeriodUnit;
}

export interface FeedbackResponseRateItemDto {
  key: string;
  label: string;
  teacherAccountId?: number | null;
  teacherName?: string | null;
  classId?: number | null;
  className?: string | null;
  periodStartUtc?: string | null;
  totalInvited: number;
  totalSubmitted: number;
  totalExpired: number;
  totalPending: number;
  responseRatePercent: number;
  lowResponseAnomaly: boolean;
  averageClarity?: number | null;
  averageOrganization?: number | null;
  averageInteraction?: number | null;
  averageSupport?: number | null;
  overallAverageScore?: number | null;
}

export interface FeedbackResponseRateDashboardDto {
  fromUtc?: string | null;
  toUtc?: string | null;
  groupBy: string;
  periodUnit?: string | null;
  summary: FeedbackResponseRateItemDto;
  items: FeedbackResponseRateItemDto[];
  anomalyCount: number;
}

export interface TeacherTrustHistoryQueryParams {
  fromUtc?: string;
  toUtc?: string;
  criteriaGroup?: CriteriaGroup | string;
  changeType?: string;
  page?: number;
  pageSize?: number;
}

export interface TeacherTrustPenaltiesQueryParams {
  teacherAccountId?: number;
  status?: PenaltyStatus | string;
  page?: number;
  pageSize?: number;
}

export interface TeacherTrustAppealsQueryParams {
  status?: AppealStatus | string;
  triggerSourceType?: TriggerSourceType | string;
  teacherAccountId?: number;
  page?: number;
  pageSize?: number;
}

export interface AppealEvidenceBlobResult {
  blob: Blob;
  contentType: string;
  fileName: string;
}
