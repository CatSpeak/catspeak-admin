import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import type { AdminTeacherTrustBreakdownDto } from "../types/teacherTrust";
import {
  getTeacherTrustBreakdown,
  recalculateTeacherTrust,
} from "../api/teacherTrustApi";
import {
  formatScore,
  formatUtcDateTime,
  getStatusBadgeClass,
  getTrustLevelLabel,
} from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";
interface TeacherTrustBreakdownCardProps {
  teacherAccountId: number;
  refreshToken?: number;
  onRecalculated?: () => void;
}

interface RecalcFeedback {
  tone: "success" | "warning" | "error";
  message: string;
}
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
function prettyJson(
  raw?: Record<string, unknown> | unknown[] | string | null,
): string {
  if (raw == null) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2);
    } catch {
      return raw;
    }
  }
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw);
  }
}

function formatCount(value?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString("vi-VN");
}

export default function TeacherTrustBreakdownCard({
  teacherAccountId,
  refreshToken = 0,
  onRecalculated,
}: TeacherTrustBreakdownCardProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const reasonId = useId();
  const requestIdRef = useRef(0);
  const [breakdown, setBreakdown] = useState<AdminTeacherTrustBreakdownDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [localRefresh, setLocalRefresh] = useState(0);
  const [reasonSummary, setReasonSummary] = useState("");
  const [recalculating, setRecalculating] = useState(false);
  const [feedback, setFeedback] = useState<RecalcFeedback | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);

  const loadBreakdown = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getTeacherTrustBreakdown(teacherAccountId);
      if (requestId !== requestIdRef.current) return;
      setBreakdown(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setLoadError(getApiErrorMessage(err, "Không thể tải chi tiết điểm tin cậy."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [teacherAccountId]);

  useEffect(() => {
    setBreakdown(null);
    setFeedback(null);
    setReasonError(null);
    setShowJson(false);
    void loadBreakdown();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadBreakdown, refreshToken]);

  useEffect(() => {
    if (localRefresh === 0) return;
    void loadBreakdown();
  }, [localRefresh, loadBreakdown]);

  const handleRecalculate = async () => {
    setFeedback(null);
    const trimmed = reasonSummary.trim();
    if (trimmed.length > 500) {
      setReasonError("Lý do tính lại không được vượt quá 500 ký tự.");
      return;
    }
    setReasonError(null);
    setRecalculating(true);
    try {
      await runLocked(async () => {
        try {
          const result = await recalculateTeacherTrust(teacherAccountId, {
            reasonSummary: trimmed ? trimmed : null,
          });
          if (result.skipped) {
            const message =
              result.skipReason?.trim() ||
              "Điểm tin cậy chưa được tính lại (bị bỏ qua).";
            setFeedback({ tone: "warning", message });
            addToast("warning", message);
          } else if (result.errorMessage?.trim() || !result.success) {
            const message =
              result.errorMessage?.trim() || "Tính lại điểm tin cậy thất bại.";
            setFeedback({ tone: "error", message });
            addToast("error", message);
          } else {
            const scoreText = formatScore(
              result.displayedScore ?? result.finalScore,
            );
            const message = `Đã tính lại điểm tin cậy. Điểm hiển thị: ${scoreText}.`;
            setFeedback({ tone: "success", message });
            addToast("success", message);
            setReasonSummary("");
          }
          setLocalRefresh((prev) => prev + 1);
          onRecalculated?.();
        } catch (err) {
          const message = getApiErrorMessage(err, "Không thể tính lại điểm tin cậy.");
          setFeedback({ tone: "error", message });
          addToast("error", message);
        }
      });
    } finally {
      setRecalculating(false);
    }
  };

  const prettyBreakdown = prettyJson(breakdown?.breakdownJson);
  const status = breakdown?.status?.trim() || null;
  const displayed = breakdown?.displayedScore ?? breakdown?.finalScore ?? null;
  const hasAdminError = Boolean(
    breakdown?.lastErrorMessage?.trim() || breakdown?.lastErrorAtUtc,
  );

  return (
    <section
      className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
      aria-busy={loading || recalculating}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-900">Chi tiết điểm tin cậy</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Phân rã điểm hiện tại, lịch sử tính toán và công cụ tính lại thủ công.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLocalRefresh((prev) => prev + 1)}
          disabled={loading || recalculating}
          className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:w-auto`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {loadError && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="whitespace-pre-line text-xs text-rose-700">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadBreakdown()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading && !breakdown ? (
        <div role="status" aria-live="polite" className="mt-4 space-y-3">
          <span className="sr-only">Đang tải chi tiết điểm tin cậy...</span>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-xl bg-gray-100"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      ) : breakdown ? (
        <div className={loading ? "mt-4 space-y-4 opacity-60" : "mt-4 space-y-4"}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
              <p className="text-xs font-medium text-gray-500">Điểm tin cậy</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-gray-900">
                  {formatScore(displayed)}
                </span>
                <span className="text-xs font-medium text-gray-600">
                  {getTrustLevelLabel(breakdown.trustLevel)}
                </span>
              </div>
              {status && (
                <span
                  className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(status)}`}
                >
                  {status}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3.5">
              <p className="text-xs font-medium text-gray-500">Điểm Trình độ</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900">
                {formatScore(breakdown.qualificationScore)}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3.5">
              <p className="text-xs font-medium text-gray-500">Điểm Hiệu suất</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900">
                {formatScore(breakdown.performanceScore)}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3.5">
              <p className="text-xs font-medium text-gray-500">Điểm Độ tin cậy</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900">
                {formatScore(breakdown.reliabilityScore)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3 lg:grid-cols-4">
              <div>
                <span className="block font-medium text-gray-500">Điểm thô</span>
                <span className="font-semibold tabular-nums text-gray-800">
                  {formatScore(breakdown.rawScore, 2)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">Điểm phạt</span>
                <span className="font-semibold tabular-nums text-gray-800">
                  {formatScore(breakdown.penaltyPoints, 2)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">
                  Điểm trước chốt an toàn
                </span>
                <span className="font-semibold tabular-nums text-gray-800">
                  {formatScore(breakdown.preGateScore, 2)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">
                  Phiên bản quy tắc
                </span>
                <span className="font-semibold text-gray-800">
                  {breakdown.ruleVersion != null ? `v${breakdown.ruleVersion}` : "—"}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">
                  Buổi học đủ điều kiện
                </span>
                <span className="font-semibold tabular-nums text-gray-800">
                  {formatCount(breakdown.eligibleSessionsCount)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">
                  Học viên đủ điều kiện
                </span>
                <span className="font-semibold tabular-nums text-gray-800">
                  {formatCount(breakdown.eligibleLearnersCount)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">Tính toán lúc</span>
                <span className="font-semibold text-gray-800">
                  {formatUtcDateTime(breakdown.calculatedAtUtc)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">
                  Buổi học gần nhất
                </span>
                <span className="font-semibold text-gray-800">
                  {formatUtcDateTime(breakdown.lastSessionAtUtc)}
                </span>
              </div>
            </div>
            {breakdown.safetyGateApplied && (
              <div className="mt-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Áp dụng chốt an toàn
                </span>
              </div>
            )}
          </div>

          {hasAdminError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-800">
                  Lỗi tính toán gần nhất (chỉ quản trị viên xem)
                </p>
                {breakdown.lastErrorMessage?.trim() && (
                  <p className="mt-0.5 whitespace-pre-line break-words text-xs text-amber-700">
                    {breakdown.lastErrorMessage}
                  </p>
                )}
                {breakdown.lastErrorAtUtc && (
                  <p className="mt-1 text-xs text-amber-700">
                    Thời điểm: {formatUtcDateTime(breakdown.lastErrorAtUtc)}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-gray-200 bg-white p-3.5">
            <label htmlFor={`${reasonId}-reason`} className="block">
              <span className="mb-1 block text-xs font-medium text-gray-600">
                Lý do tính lại (tùy chọn, tối đa 500 ký tự)
              </span>
              <input
                id={`${reasonId}-reason`}
                type="text"
                maxLength={500}
                value={reasonSummary}
                onChange={(event) => {
                  setReasonSummary(event.target.value);
                  if (reasonError) setReasonError(null);
                }}
                disabled={recalculating}
                placeholder="VD: Điều chỉnh sau khi duyệt khiếu nại..."
                className={INPUT_CLASS}
              />
            </label>
            {reasonError && (
              <p className="mt-1 text-xs font-medium text-rose-700" role="alert">
                {reasonError}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-gray-500">
                Tính lại sẽ tạo bản ghi lịch sử mới cho giáo viên và có thể đẩy thông báo.
              </p>
              <button
                type="button"
                onClick={() => void handleRecalculate()}
                disabled={recalculating || loading}
                className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark sm:w-auto`}
              >
                {recalculating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                {recalculating ? "Đang tính lại..." : "Tính lại điểm"}
              </button>
            </div>
            {feedback && (
              <div
                role="status"
                className={`mt-3 rounded-xl border p-3 text-xs ${
                  feedback.tone === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : feedback.tone === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                <p className="whitespace-pre-line break-words font-medium">
                  {feedback.message}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white">
            <button
              type="button"
              onClick={() => setShowJson((prev) => !prev)}
              aria-expanded={showJson}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-semibold text-gray-800 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl"
            >
              <span className="flex items-center gap-2">
                {showJson ? (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0" />
                )}
                Chi tiết Breakdown JSON (Nội bộ)
              </span>
            </button>
            {showJson && (
              <div className="border-t border-gray-200 p-3.5">
                {prettyBreakdown ? (
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-xs leading-relaxed text-gray-800">
                    {prettyBreakdown}
                  </pre>
                ) : (
                  <p className="text-xs text-gray-500">Chưa có dữ liệu breakdown JSON.</p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : !loading && !loadError ? (
        <p className="mt-4 text-sm text-gray-500">Chưa có dữ liệu điểm tin cậy.</p>
      ) : null}
    </section>
  );
}
