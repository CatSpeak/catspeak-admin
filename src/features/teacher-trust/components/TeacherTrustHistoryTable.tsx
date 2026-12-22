import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, FileSearch, RefreshCw, RotateCcw, Search } from "lucide-react";
import {
  CRITERIA_GROUPS,
  type AdminTeacherTrustHistoryItemDto,
  type AdminTrustPagedResult,
  type AdminTrustPagination,
  type CriteriaGroup,
} from "../types/teacherTrust";
import { getTeacherTrustHistory } from "../api/teacherTrustApi";
import {
  formatScore,
  formatUtcDateTime,
  getStatusBadgeClass,
} from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";

interface TeacherTrustHistoryTableProps {
  teacherAccountId: number;
  refreshToken?: number;
}

interface AppliedHistoryFilters {
  criteriaGroup?: CriteriaGroup;
  fromUtc?: string;
  toUtc?: string;
}

const PAGE_SIZE = 20;

const CRITERIA_GROUP_LABELS: Record<string, string> = {
  Qualification: "Trình độ",
  Performance: "Hiệu suất",
  Reliability: "Độ tin cậy",
  Penalty: "Điểm phạt",
  RuleVersion: "Phiên bản quy tắc",
  Inactivity: "Không hoạt động",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const PAGE_BTN =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";

function formatCriteriaGroup(value?: string | null): string {
  if (!value) return "—";
  return CRITERIA_GROUP_LABELS[value] ?? value;
}

function formatTriggerSource(
  sourceType?: string | null,
  sourceId?: string | null,
): string {
  const type = sourceType?.trim();
  const id = sourceId?.trim();
  if (type && id) return `${type}:${id}`;
  if (type) return type;
  if (id) return id;
  return "—";
}

function deltaClass(delta?: number | null): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return "text-gray-500";
  if (delta > 0) return "text-emerald-700";
  if (delta < 0) return "text-rose-700";
  return "text-gray-500";
}

function formatDelta(delta?: number | null): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return "—";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${formatScore(delta, 1)}`;
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label className="block" htmlFor={htmlFor}>
      <span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>
      {children}
    </label>
  );
}

export default function TeacherTrustHistoryTable({
  teacherAccountId,
  refreshToken = 0,
}: TeacherTrustHistoryTableProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const uid = useId();
  const requestIdRef = useRef(0);

  const [criteriaFilter, setCriteriaFilter] = useState<"" | CriteriaGroup>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [applied, setApplied] = useState<AppliedHistoryFilters>({});
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const [result, setResult] =
    useState<AdminTrustPagedResult<AdminTeacherTrustHistoryItemDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getTeacherTrustHistory(teacherAccountId, {
        ...applied,
        page,
        pageSize: PAGE_SIZE,
      });
      if (requestId !== requestIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, "Không thể tải lịch sử điểm tin cậy."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [applied, page, teacherAccountId]);

  useEffect(() => {
    void loadHistory();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadHistory, reloadTick, refreshToken]);

  const handleApply = () => {
    if (fromDate && toDate && fromDate > toDate) {
      addToast("error", "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.");
      return;
    }
    const query: AppliedHistoryFilters = {};
    if (criteriaFilter) query.criteriaGroup = criteriaFilter;
    if (fromDate) query.fromUtc = `${fromDate}T00:00:00Z`;
    if (toDate) query.toUtc = `${toDate}T23:59:59.999Z`;
    setApplied(query);
    setPage(1);
    setReloadTick((prev) => prev + 1);
  };

  const handleReset = () => {
    setCriteriaFilter("");
    setFromDate("");
    setToDate("");
    setApplied({});
    setPage(1);
    setReloadTick((prev) => prev + 1);
  };

  const handleRefresh = () => {
    void runLocked(async () => {
      setReloadTick((prev) => prev + 1);
    });
  };

  const pagination: AdminTrustPagination | null = result?.pagination ?? null;
  const items = result?.data ?? [];
  const totalPages = pagination?.totalPages ?? 0;

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.min(Math.max(nextPage, 1), Math.max(totalPages, 1));
    if (bounded === page) return;
    setPage(bounded);
  };

  return (
    <div className="space-y-5" aria-busy={loading}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Lịch sử thay đổi điểm tin cậy</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Theo dõi từng lần thay đổi điểm, trạng thái và nguồn kích hoạt của giáo viên.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:w-auto`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Nhóm tiêu chí" htmlFor={`${uid}-criteria`}>
            <select
              id={`${uid}-criteria`}
              value={criteriaFilter}
              onChange={(event) => setCriteriaFilter(event.target.value as "" | CriteriaGroup)}
              disabled={loading}
              className={INPUT_CLASS}
            >
              <option value="">Tất cả nhóm tiêu chí</option>
              {CRITERIA_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {formatCriteriaGroup(group)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Từ ngày" htmlFor={`${uid}-from`}>
            <input
              id={`${uid}-from`}
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              disabled={loading}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Đến ngày" htmlFor={`${uid}-to`}>
            <input
              id={`${uid}-to`}
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              disabled={loading}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:w-auto`}
          >
            <RotateCcw className="h-4 w-4" />
            Đặt lại
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={loading}
            className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark sm:w-auto`}
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Áp dụng
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-rose-800">Không tải được lịch sử điểm tin cậy</p>
              <p className="mt-0.5 whitespace-pre-line text-xs text-rose-700">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Thử lại
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading && !result ? (
          <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-5">
            <span className="sr-only">Đang tải lịch sử điểm tin cậy...</span>
            {[0, 1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-xl bg-gray-100"
                aria-hidden="true"
              />
            ))}
          </div>
        ) : result && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <FileSearch className="h-9 w-9 text-gray-300" />
            <p className="text-sm font-medium text-gray-700">Không có bản ghi lịch sử phù hợp</p>
            <p className="max-w-md text-xs text-gray-500">
              Không tìm thấy thay đổi điểm tin cậy nào theo bộ lọc hiện tại.
            </p>
          </div>
        ) : result ? (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-semibold sm:px-5">Thời gian</th>
                  <th className="px-3 py-3 font-semibold">Loại thay đổi</th>
                  <th className="px-3 py-3 font-semibold">Nhóm tiêu chí</th>
                  <th className="px-3 py-3 font-semibold">Điểm</th>
                  <th className="px-3 py-3 font-semibold">Chuyển trạng thái</th>
                  <th className="px-3 py-3 font-semibold">Nguồn kích hoạt</th>
                  <th className="px-3 py-3 font-semibold">Lý do</th>
                  <th className="px-3 py-3 text-center font-semibold sm:pr-5">Khiếu nại</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-100 align-top last:border-b-0 hover:bg-gray-50/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700 sm:px-5">
                      {formatUtcDateTime(item.createdAtUtc)}
                      <span className="mt-0.5 block text-xs text-gray-400">#{item.id}</span>
                    </td>
                    <td className="px-3 py-3 text-gray-700">{item.changeType?.trim() || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-700">
                      {formatCriteriaGroup(item.criteriaGroup)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="font-semibold tabular-nums text-gray-900">
                        {formatScore(item.previousDisplayedScore)} →{" "}
                        {formatScore(item.newDisplayedScore)}
                      </span>
                      <span
                        className={`mt-0.5 block text-xs font-semibold tabular-nums ${deltaClass(item.delta)}`}
                      >
                        {formatDelta(item.delta)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {item.previousStatus || item.newStatus ? (
                        <span className="inline-flex flex-wrap items-center gap-1 text-xs text-gray-600">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium ${getStatusBadgeClass(item.previousStatus)}`}
                          >
                            {item.previousStatus || "—"}
                          </span>
                          <span aria-hidden="true">→</span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium ${getStatusBadgeClass(item.newStatus)}`}
                          >
                            {item.newStatus || "—"}
                          </span>
                        </span>
                      ) : (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                    <td className="max-w-[180px] px-3 py-3">
                      <span className="break-all text-xs font-medium text-gray-700">
                        {formatTriggerSource(item.triggerSourceType, item.triggerSourceId)}
                      </span>
                    </td>
                    <td className="max-w-[240px] px-3 py-3">
                      {item.reasonCode?.trim() && (
                        <p className="break-all text-xs font-semibold text-gray-800">
                          {item.reasonCode}
                        </p>
                      )}
                      {item.reasonSummary?.trim() && (
                        <p className="mt-0.5 break-words text-xs text-gray-600">
                          {item.reasonSummary}
                        </p>
                      )}
                      {!item.reasonCode?.trim() && !item.reasonSummary?.trim() && (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center sm:pr-5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          item.isAppealable
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.isAppealable ? "Có thể khiếu nại" : "Không"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {result && pagination && (
          <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-gray-600">
              Trang {pagination.page}/{Math.max(totalPages, 1)} · Tổng{" "}
              {pagination.total.toLocaleString("vi-VN")} bản ghi
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={loading || page <= 1}
                className={PAGE_BTN}
              >
                Trước
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={loading || page >= totalPages}
                className={PAGE_BTN}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
