import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, RefreshCw, X, XCircle } from "lucide-react";
import type { AdminTeacherTrustAppealDetailDto, AppealStatus, ApproveTeacherTrustAppealRequest, UpsertTeacherQualificationRequest } from "../types/teacherTrust";
import { approveTeacherTrustAppeal, getTeacherTrustAppealDetail, rejectTeacherTrustAppeal } from "../api/teacherTrustApi";
import { formatUtcDateTime, getStatusBadgeClass } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";
import AppealEvidenceViewer from "./AppealEvidenceViewer";

interface AppealReviewModalProps {
  appealId: number | null;
  open: boolean;
  onClose: () => void;
  onResolved: () => void;
}

type Decision = "approve" | "reject";

interface QualificationFormState {
  verifiedExperienceYears: string;
  relevantExperienceLevel: "0" | "1" | "2";
  hasPedagogyCertificate: boolean;
  hasHighLanguageCertificate: boolean;
  meetsMinimumGateOnly: boolean;
  note: string;
}
const EMPTY_QUALIFICATION: QualificationFormState = { verifiedExperienceYears: "0", relevantExperienceLevel: "0", hasPedagogyCertificate: false, hasHighLanguageCertificate: false, meetsMinimumGateOnly: false, note: "" };
const STATUS_LABELS: Record<AppealStatus, string> = { Pending: "Chờ xử lý", Approved: "Đã chấp nhận", Rejected: "Đã từ chối" };
const SOURCE_LABELS: Record<string, string> = { ClassSession: "Buổi học (ClassSession)", Penalty: "Điểm phạt (Penalty)", Qualification: "Trình độ (Qualification)" };
const CRITERIA_LABELS: Record<string, string> = { Qualification: "Trình độ", Performance: "Hiệu suất", Reliability: "Độ tin cậy", Penalty: "Điểm phạt", RuleVersion: "Phiên bản quy tắc", Inactivity: "Không hoạt động" };
const ACTION_LABELS: Record<string, string> = { ForceMajeureApproved: "Chấp nhận bất khả kháng", PenaltyRevoked: "Thu hồi điểm phạt", QualificationUpdated: "Cập nhật xác minh trình độ", Rejected: "Từ chối khiếu nại" };
const LEVEL_OPTIONS = [{ value: "0", label: "Mức 0 — Chưa có / thấp" }, { value: "1", label: "Mức 1 — Trung bình" }, { value: "2", label: "Mức 2 — Cao" }] as const;
const CHECKBOX_FIELDS = [{ key: "hasPedagogyCertificate", label: "Có chứng chỉ sư phạm" }, { key: "hasHighLanguageCertificate", label: "Có chứng chỉ ngoại ngữ cao" }, { key: "meetsMinimumGateOnly", label: "Chỉ đạt ngưỡng tối thiểu (meets minimum gate only)" }] as const;

const ACTION_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const TEXTAREA_CLASS =
  "w-full resize-y rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

function labelOf(map: Record<string, string>, value?: string | null): string {
  if (!value) return "—";
  return map[value] ?? value;
}

function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-gray-900">{children}</dd>
    </div>
  );
}

export default function AppealReviewModal({ appealId, open, onClose, onResolved }: AppealReviewModalProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const requestIdRef = useRef(0);
  const [detail, setDetail] = useState<AdminTeacherTrustAppealDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision>("approve");
  const [resolutionNote, setResolutionNote] = useState("");
  const [qualification, setQualification] = useState<QualificationFormState>({ ...EMPTY_QUALIFICATION });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadDetail = useCallback(async (id: number) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getTeacherTrustAppealDetail(id);
      if (requestId !== requestIdRef.current) return;
      setDetail(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setDetail(null);
      setError(getApiErrorMessage(err, "Không thể tải chi tiết khiếu nại."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || appealId === null) {
      requestIdRef.current += 1;
      setDetail(null);
      setLoading(false);
      setError(null);
      setSubmitError(null);
      setSubmitting(false);
      return;
    }
    setDetail(null);
    setError(null);
    setDecision("approve");
    setResolutionNote("");
    setQualification({ ...EMPTY_QUALIFICATION });
    setSubmitError(null);
    setSubmitting(false);
    void loadDetail(appealId);
    return () => { requestIdRef.current += 1; };
  }, [open, appealId, loadDetail]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, submitting, onClose]);

  useEffect(() => {
    if (open) closeBtnRef.current?.focus();
  }, [open]);

  const updateQualification = (patch: Partial<QualificationFormState>) =>
    setQualification((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async () => {
    if (!detail || detail.status !== "Pending" || appealId === null || submitting) return;
    const currentAppealId = appealId;
    const trimmedNote = resolutionNote.trim();
    if (decision === "reject" && !trimmedNote) {
      const message = "Vui lòng nhập lý do từ chối khiếu nại.";
      setSubmitError(message);
      addToast("error", message);
      return;
    }

    const requiresQualification = decision === "approve" && detail.triggerSourceType === "Qualification";
    let qualificationUpdate: UpsertTeacherQualificationRequest | undefined;
    if (requiresQualification) {
      const yearsRaw = qualification.verifiedExperienceYears.trim();
      const years = Number(yearsRaw);
      if (!yearsRaw || !Number.isFinite(years) || years < 0 || years > 50) {
        const message = "Số năm kinh nghiệm đã xác minh phải nằm trong khoảng 0 đến 50.";
        setSubmitError(message);
        addToast("error", message);
        return;
      }
      const level = Number(qualification.relevantExperienceLevel);
      if (level !== 0 && level !== 1 && level !== 2) {
        const message = "Mức kinh nghiệm liên quan phải là 0, 1 hoặc 2.";
        setSubmitError(message);
        addToast("error", message);
        return;
      }
      qualificationUpdate = {
        verifiedExperienceYears: years,
        relevantExperienceLevel: level,
        hasPedagogyCertificate: qualification.hasPedagogyCertificate,
        hasHighLanguageCertificate: qualification.hasHighLanguageCertificate,
        meetsMinimumGateOnly: qualification.meetsMinimumGateOnly,
        note: qualification.note.trim() || null,
      };
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      await runLocked(async () => {
        if (decision === "approve") {
          const payload: ApproveTeacherTrustAppealRequest = {};
          if (trimmedNote) payload.resolutionNote = trimmedNote;
          if (qualificationUpdate) payload.qualificationUpdate = qualificationUpdate;
          await approveTeacherTrustAppeal(currentAppealId, payload);
          addToast("success", `Đã chấp nhận khiếu nại #${currentAppealId}.`);
        } else {
          await rejectTeacherTrustAppeal(currentAppealId, { resolutionNote: trimmedNote });
          addToast("success", `Đã từ chối khiếu nại #${currentAppealId}.`);
        }
        onResolved();
        onClose();
      });
    } catch (err) {
      const message = getApiErrorMessage(err, "Không thể xử lý khiếu nại.");
      setSubmitError(message);
      addToast("error", message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open || appealId === null) return null;
  const currentAppealId = appealId;
  const isPending = detail?.status === "Pending";
  const requiresQualification = decision === "approve" && detail?.triggerSourceType === "Qualification";
  const sourceContext = detail?.sourceContext ?? null;
  const hasSourceContext =
    sourceContext !== null &&
    Object.values(sourceContext).some((value) => value !== null && value !== undefined && value !== "");

  return (
    <div className="fixed inset-0 z-70 flex items-start justify-center overflow-y-auto p-4 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={() => !submitting && onClose()} aria-hidden="true" />
      <div className="relative z-10 my-auto flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl lg:max-w-4xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-primary">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 id={titleId} className="text-base font-bold text-gray-900 sm:text-lg">Khiếu nại #{appealId}</h3>
                {detail && (
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(detail.status)}`}>
                    {STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                )}
              </div>
              {detail && (
                <p className="mt-1 break-words text-xs text-gray-600">
                  <span className="font-medium text-gray-800">{detail.teacherName?.trim() || "Không rõ tên giáo viên"}</span>
                  {" · "}<span>#{detail.teacherAccountId}</span>
                  {" · "}<span>Gửi lúc {formatUtcDateTime(detail.submittedAtUtc)}</span>
                </p>
              )}
              <p className="mt-0.5 text-xs text-gray-500">Điểm tin cậy — Xem xét khiếu nại</p>
            </div>
          </div>
          <button ref={closeBtnRef} type="button" onClick={() => !submitting && onClose()} disabled={submitting} aria-label="Đóng hộp thoại" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {loading && (
            <div role="status" aria-live="polite" className="space-y-4">
              <span className="sr-only">Đang tải chi tiết khiếu nại...</span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-hidden="true">
                {[0, 1, 2].map((index) => <div key={index} className="h-16 animate-pulse rounded-xl bg-gray-100" />)}
              </div>
              <div className="h-24 animate-pulse rounded-xl bg-gray-100" aria-hidden="true" />
              <div className="h-32 animate-pulse rounded-xl bg-gray-100" aria-hidden="true" />
            </div>
          )}

          {!loading && error && (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-rose-800">Không tải được chi tiết khiếu nại</p>
                  <p className="mt-0.5 whitespace-pre-line text-xs text-rose-700">{error}</p>
                </div>
              </div>
              <button type="button" onClick={() => void loadDetail(currentAppealId)} disabled={loading} className={`${ACTION_BTN} border border-rose-300 bg-white text-rose-700 hover:bg-rose-100`}>
                <RefreshCw className="h-4 w-4" /> Thử lại
              </button>
            </div>
          )}

          {!loading && !error && detail && (
            <>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoField label="Nhóm tiêu chí">{labelOf(CRITERIA_LABELS, detail.criteriaGroup)}</InfoField>
                <InfoField label="Loại nguồn kích hoạt">{labelOf(SOURCE_LABELS, detail.triggerSourceType)}</InfoField>
                <InfoField label="Canonical Source ID">{detail.triggerSourceId ?? "—"}</InfoField>
                <InfoField label="Score History ID">{detail.scoreHistoryId != null ? `#${detail.scoreHistoryId}` : "—"}</InfoField>
              </dl>

              <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Lý do khiếu nại của giáo viên</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-900">{detail.reason?.trim() || "—"}</p>
              </div>

              {hasSourceContext && sourceContext && (
                <section className="rounded-2xl border border-gray-200 bg-white p-4">
                  <h4 className="text-sm font-semibold text-gray-900">Bối cảnh nguồn kích hoạt</h4>
                  <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {sourceContext.classSessionId != null && <InfoField label="Class Session ID">#{sourceContext.classSessionId}</InfoField>}
                    {sourceContext.outcome && <InfoField label="Kết quả buổi học">{sourceContext.outcome}</InfoField>}
                    {sourceContext.exclusionReason && <InfoField label="Lý do loại trừ">{sourceContext.exclusionReason}</InfoField>}
                    {sourceContext.isForceMajeureApproved != null && (
                      <InfoField label="Bất khả kháng (Force Majeure)">
                        {sourceContext.isForceMajeureApproved ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">Bất khả kháng</span>
                        ) : (
                          <span className="text-gray-500">Không</span>
                        )}
                      </InfoField>
                    )}
                    {sourceContext.penaltyStatus && (
                      <InfoField label="Trạng thái điểm phạt">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(sourceContext.penaltyStatus)}`}>
                          {sourceContext.penaltyStatus}
                        </span>
                      </InfoField>
                    )}
                    {sourceContext.penaltyPoints != null && <InfoField label="Điểm phạt">{sourceContext.penaltyPoints}</InfoField>}
                    {sourceContext.qualificationVerifiedAtUtc && (
                      <InfoField label="Xác minh trình độ lúc">{formatUtcDateTime(sourceContext.qualificationVerifiedAtUtc)}</InfoField>
                    )}
                  </dl>
                </section>
              )}

              <AppealEvidenceViewer appealId={currentAppealId} evidence={detail.evidence ?? []} />

              {detail.status !== "Pending" && (
                <section className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
                  <h4 className="text-sm font-semibold text-gray-900">Kết quả xử lý</h4>
                  <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InfoField label="Thời điểm xử lý">{formatUtcDateTime(detail.reviewedAtUtc)}</InfoField>
                    <InfoField label="Admin xử lý">{detail.reviewedByAdminId != null ? `#${detail.reviewedByAdminId}` : "—"}</InfoField>
                    <InfoField label="Hành động">{labelOf(ACTION_LABELS, detail.resolutionAction)}</InfoField>
                    <InfoField label="Ghi chú xử lý">
                      <span className="whitespace-pre-line font-normal">{detail.adminResolutionNote?.trim() || "—"}</span>
                    </InfoField>
                  </dl>
                </section>
              )}

              {isPending && (
                <section className="rounded-2xl border border-gray-200 bg-white p-4">
                  <h4 className="text-sm font-semibold text-gray-900">Quyết định xử lý khiếu nại</h4>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => { setDecision("approve"); setSubmitError(null); }}
                      disabled={submitting}
                      aria-pressed={decision === "approve"}
                      className={`${ACTION_BTN} border ${decision === "approve" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Chấp nhận khiếu nại
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDecision("reject"); setSubmitError(null); }}
                      disabled={submitting}
                      aria-pressed={decision === "reject"}
                      className={`${ACTION_BTN} border ${decision === "reject" ? "border-rose-300 bg-rose-50 text-rose-800" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}
                    >
                      <XCircle className="h-4 w-4" /> Từ chối khiếu nại
                    </button>
                  </div>

                  <label className="mt-4 block">
                    <span className="mb-1.5 block text-xs font-semibold text-gray-700">
                      Ghi chú xử lý {decision === "reject" ? "(bắt buộc)" : "(tùy chọn)"}
                    </span>
                    <textarea value={resolutionNote} onChange={(event) => { setResolutionNote(event.target.value); setSubmitError(null); }} maxLength={2000} rows={3} disabled={submitting} placeholder={decision === "reject" ? "Nhập lý do từ chối khiếu nại..." : "Nhập ghi chú cho quyết định chấp nhận (tùy chọn)..."} className={TEXTAREA_CLASS} />
                    <span className="mt-1 block text-right text-[11px] text-gray-400">{resolutionNote.length}/2000</span>
                  </label>

                  {requiresQualification && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4">
                      <p className="text-xs font-semibold text-amber-800">Cập nhật xác minh trình độ (bắt buộc khi chấp nhận khiếu nại loại Qualification)</p>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-gray-700">Số năm kinh nghiệm đã xác minh (0–50)</span>
                          <input type="number" min={0} max={50} step={0.1} inputMode="decimal" value={qualification.verifiedExperienceYears} onChange={(event) => updateQualification({ verifiedExperienceYears: event.target.value })} disabled={submitting} className={INPUT_CLASS} />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-gray-700">Mức kinh nghiệm liên quan</span>
                          <select value={qualification.relevantExperienceLevel} onChange={(event) => updateQualification({ relevantExperienceLevel: event.target.value as "0" | "1" | "2" })} disabled={submitting} className={INPUT_CLASS}>
                            {LEVEL_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                        </label>
                      </div>
                      <div className="mt-3 space-y-2">
                        {CHECKBOX_FIELDS.map((field) => (
                          <label key={field.key} className="flex items-start gap-2 text-sm text-gray-700">
                            <input type="checkbox" checked={qualification[field.key]} onChange={(event) => updateQualification({ [field.key]: event.target.checked } as Partial<QualificationFormState>)} disabled={submitting} className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-primary" />
                            {field.label}
                          </label>
                        ))}
                      </div>
                      <label className="mt-3 block">
                        <span className="mb-1 block text-xs font-medium text-gray-700">Ghi chú xác minh trình độ (tùy chọn)</span>
                        <textarea value={qualification.note} onChange={(event) => updateQualification({ note: event.target.value })} maxLength={1000} rows={2} disabled={submitting} placeholder="Nhập ghi chú xác minh trình độ..." className={TEXTAREA_CLASS} />
                        <span className="mt-1 block text-right text-[11px] text-gray-400">{qualification.note.length}/1000</span>
                      </label>
                    </div>
                  )}

                  {submitError && (
                    <div role="alert" className="mt-4 whitespace-pre-line rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
                      {submitError}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-gray-200 bg-gray-50/60 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {detail && isPending ? (
            <>
              <button type="button" onClick={onClose} disabled={submitting} className={`${ACTION_BTN} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:min-w-[110px]`}>
                Hủy
              </button>
              <button type="button" onClick={() => void handleSubmit()} disabled={submitting || loading} className={`${ACTION_BTN} text-white shadow-sm sm:min-w-[180px] ${decision === "approve" ? "bg-primary hover:bg-primary-dark" : "bg-rose-700 hover:bg-rose-800"}`}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : decision === "approve" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                {decision === "approve" ? "Chấp nhận khiếu nại" : "Từ chối khiếu nại"}
              </button>
            </>
          ) : (
            <button type="button" onClick={onClose} disabled={submitting} className={`${ACTION_BTN} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:min-w-[110px]`}>
              Đóng
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
