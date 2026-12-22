import { axiosClient, getResponseData } from "../../../lib/axios";
import { parseContentDispositionFilename } from "../utils/trustScoreHelpers";
import type {
  AdminTeacherTrustAppealDetailDto,
  AdminTeacherTrustAppealDto,
  AdminTeacherTrustBreakdownDto,
  AdminTeacherTrustHistoryItemDto,
  AdminTriggerRecalcRequest,
  AdminTriggerRecalcResponse,
  AdminTrustPagedResult,
  AppealEvidenceBlobResult,
  ApproveTeacherTrustAppealRequest,
  CreateScoringRuleDraftRequest,
  CreateTeacherTrustPenaltyRequest,
  FeedbackResponseRateDashboardDto,
  FeedbackResponseRateQueryRequest,
  PublishScoringRuleResponse,
  RejectTeacherTrustAppealRequest,
  RevokeTeacherTrustPenaltyRequest,
  ScoringRuleDto,
  TeacherQualificationDto,
  TeacherTrustAppealsQueryParams,
  TeacherTrustHistoryQueryParams,
  TeacherTrustPenaltiesQueryParams,
  TeacherTrustPenaltyDto,
  UpdateScoringRuleDraftRequest,
  UpsertTeacherQualificationRequest,
} from "../types/teacherTrust";

const TRUST_BASE = "/admin/teacher-trust";

function readHeader(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const withGet = headers as { get?: (key: string) => unknown };
  if (typeof withGet.get === "function") {
    const value = withGet.get(name);
    if (typeof value === "string") return value;
  }
  const record = headers as Record<string, unknown>;
  const direct = record[name] ?? record[name.toLowerCase()];
  if (typeof direct === "string") return direct;
  if (Array.isArray(direct) && typeof direct[0] === "string") return direct[0];
  return null;
}

// ─── Scoring Rules ──────────────────────────────────────────────────────────

export const getScoringRules = async (): Promise<ScoringRuleDto[]> => {
  return getResponseData(axiosClient.get<ScoringRuleDto[]>(`${TRUST_BASE}/rules`));
};

export const getScoringRuleById = async (
  id: number,
): Promise<ScoringRuleDto> => {
  return getResponseData(
    axiosClient.get<ScoringRuleDto>(`${TRUST_BASE}/rules/${id}`),
  );
};

export const createScoringRuleDraft = async (
  payload: CreateScoringRuleDraftRequest = {},
): Promise<ScoringRuleDto> => {
  return getResponseData(
    axiosClient.post<ScoringRuleDto>(`${TRUST_BASE}/rules`, payload),
  );
};

export const updateScoringRuleDraft = async (
  id: number,
  payload: UpdateScoringRuleDraftRequest,
): Promise<ScoringRuleDto> => {
  return getResponseData(
    axiosClient.put<ScoringRuleDto>(`${TRUST_BASE}/rules/${id}`, payload),
  );
};

export const publishScoringRule = async (
  id: number,
): Promise<PublishScoringRuleResponse> => {
  return getResponseData(
    axiosClient.post<PublishScoringRuleResponse>(
      `${TRUST_BASE}/rules/${id}/publish`,
    ),
  );
};

// ─── Qualification Verification ─────────────────────────────────────────────

export const getTeacherQualification = async (
  teacherAccountId: number,
): Promise<TeacherQualificationDto> => {
  return getResponseData(
    axiosClient.get<TeacherQualificationDto>(
      `${TRUST_BASE}/teachers/${teacherAccountId}/qualification`,
    ),
  );
};

export const upsertTeacherQualification = async (
  teacherAccountId: number,
  payload: UpsertTeacherQualificationRequest,
): Promise<TeacherQualificationDto> => {
  return getResponseData(
    axiosClient.put<TeacherQualificationDto>(
      `${TRUST_BASE}/teachers/${teacherAccountId}/qualification`,
      payload,
    ),
  );
};

// ─── Inspection & Manual Recalc ─────────────────────────────────────────────

export const getTeacherTrustBreakdown = async (
  teacherAccountId: number,
): Promise<AdminTeacherTrustBreakdownDto> => {
  return getResponseData(
    axiosClient.get<AdminTeacherTrustBreakdownDto>(
      `${TRUST_BASE}/teachers/${teacherAccountId}/breakdown`,
    ),
  );
};

export const getTeacherTrustHistory = async (
  teacherAccountId: number,
  params: TeacherTrustHistoryQueryParams = {},
): Promise<AdminTrustPagedResult<AdminTeacherTrustHistoryItemDto>> => {
  return getResponseData(
    axiosClient.get<AdminTrustPagedResult<AdminTeacherTrustHistoryItemDto>>(
      `${TRUST_BASE}/teachers/${teacherAccountId}/history`,
      { params },
    ),
  );
};

export const recalculateTeacherTrust = async (
  teacherAccountId: number,
  payload: AdminTriggerRecalcRequest = {},
): Promise<AdminTriggerRecalcResponse> => {
  return getResponseData(
    axiosClient.post<AdminTriggerRecalcResponse>(
      `${TRUST_BASE}/teachers/${teacherAccountId}/recalculate`,
      payload,
    ),
  );
};

// ─── Penalties ──────────────────────────────────────────────────────────────

export const getTeacherTrustPenalties = async (
  params: TeacherTrustPenaltiesQueryParams = {},
): Promise<AdminTrustPagedResult<TeacherTrustPenaltyDto>> => {
  return getResponseData(
    axiosClient.get<AdminTrustPagedResult<TeacherTrustPenaltyDto>>(
      `${TRUST_BASE}/penalties`,
      { params },
    ),
  );
};

export const createTeacherTrustPenalty = async (
  payload: CreateTeacherTrustPenaltyRequest,
): Promise<TeacherTrustPenaltyDto> => {
  return getResponseData(
    axiosClient.post<TeacherTrustPenaltyDto>(`${TRUST_BASE}/penalties`, payload),
  );
};

export const confirmTeacherTrustPenalty = async (
  penaltyId: number,
): Promise<TeacherTrustPenaltyDto> => {
  return getResponseData(
    axiosClient.post<TeacherTrustPenaltyDto>(
      `${TRUST_BASE}/penalties/${penaltyId}/confirm`,
    ),
  );
};

export const revokeTeacherTrustPenalty = async (
  penaltyId: number,
  payload: RevokeTeacherTrustPenaltyRequest,
): Promise<TeacherTrustPenaltyDto> => {
  return getResponseData(
    axiosClient.post<TeacherTrustPenaltyDto>(
      `${TRUST_BASE}/penalties/${penaltyId}/revoke`,
      payload,
    ),
  );
};

// ─── Appeals ────────────────────────────────────────────────────────────────

export const getTeacherTrustAppeals = async (
  params: TeacherTrustAppealsQueryParams = {},
): Promise<AdminTrustPagedResult<AdminTeacherTrustAppealDto>> => {
  return getResponseData(
    axiosClient.get<AdminTrustPagedResult<AdminTeacherTrustAppealDto>>(
      `${TRUST_BASE}/appeals`,
      { params },
    ),
  );
};

export const getTeacherTrustAppealDetail = async (
  appealId: number,
): Promise<AdminTeacherTrustAppealDetailDto> => {
  return getResponseData(
    axiosClient.get<AdminTeacherTrustAppealDetailDto>(
      `${TRUST_BASE}/appeals/${appealId}`,
    ),
  );
};

export const fetchAppealEvidenceBlob = async (
  appealId: number,
  index: number,
  signal?: AbortSignal,
): Promise<AppealEvidenceBlobResult> => {
  const response = await axiosClient.get<Blob>(
    `${TRUST_BASE}/appeals/${appealId}/evidence/${index}`,
    { responseType: "blob", signal },
  );
  const disposition = readHeader(response.headers, "content-disposition");
  const contentType =
    readHeader(response.headers, "content-type") ?? "application/octet-stream";
  const fileName = parseContentDispositionFilename(
    disposition,
    `evidence-${index}`,
  );
  return { blob: response.data, contentType, fileName };
};

export const approveTeacherTrustAppeal = async (
  appealId: number,
  payload: ApproveTeacherTrustAppealRequest = {},
): Promise<AdminTeacherTrustAppealDto> => {
  return getResponseData(
    axiosClient.post<AdminTeacherTrustAppealDto>(
      `${TRUST_BASE}/appeals/${appealId}/approve`,
      payload,
    ),
  );
};

export const rejectTeacherTrustAppeal = async (
  appealId: number,
  payload: RejectTeacherTrustAppealRequest,
): Promise<AdminTeacherTrustAppealDto> => {
  return getResponseData(
    axiosClient.post<AdminTeacherTrustAppealDto>(
      `${TRUST_BASE}/appeals/${appealId}/reject`,
      payload,
    ),
  );
};

// ─── Feedback Response Rate Dashboard ───────────────────────────────────────

export const getFeedbackResponseRate = async (
  params: FeedbackResponseRateQueryRequest = {},
): Promise<FeedbackResponseRateDashboardDto> => {
  return getResponseData(
    axiosClient.get<FeedbackResponseRateDashboardDto>(
      `${TRUST_BASE}/feedback-response-rate`,
      { params },
    ),
  );
};
