import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, FileSearch, RefreshCw, RotateCcw, Search } from "lucide-react";
import { APPEAL_STATUSES, TRIGGER_SOURCE_TYPES } from "../types/teacherTrust";
import type {
  AdminTeacherTrustAppealDto,
  AdminTrustPagination,
  AppealStatus,
  TriggerSourceType,
} from "../types/teacherTrust";
import { getTeacherTrustAppeals } from "../api/teacherTrustApi";
import { formatUtcDateTime, getStatusBadgeClass } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import AppealReviewModal from "./AppealReviewModal";

interface FilterState {
  status: "" | AppealStatus;
  triggerSourceType: "" | TriggerSourceType;
  teacherAccountId: string;
}

interface AppliedFilters {
  status?: AppealStatus;
  triggerSourceType?: TriggerSourceType;
  teacherAccountId?: number;
}

interface AppealsPageState {
  data: AdminTeacherTrustAppealDto[];
  pagination: AdminTrustPagination;
}

const PAGE_SIZE = 20;

const DEFAULT_FILTERS: FilterState = {
  status: "Pending",
  triggerSourceType: "",
  teacherAccountId: "",
};

const APPEAL_STATUS_LABELS: Record<AppealStatus, string> = {
  Pending: "Chờ xử lý",
  Approved: "Đã chấp nhận",
  Rejected: "Đã từ chối",
};

const TRIGGER_SOURCE_LABELS: Record<TriggerSourceType, string> = {
  ClassSession: "Buổi học (ClassSession)",
  Penalty: "Điểm phạt (Penalty)",
  Qualification: "Trình độ (Qualification)",
};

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
const RETRY_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50";
const PAGE_BTN =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const ROW_BTN =
  "inline-flex min-h-[40px] items-center justify-center rounded-xl border border-primary/30 bg-red-50 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50";

function formatTriggerSource(value?: string | null): string {
  if (!value) return "—";
  return TRIGGER_SOURCE_LABELS[value as TriggerSourceType] ?? value;
}

function formatCriteriaGroup(value?: string | null): string {
  if (!value) return "—";
  return CRITERIA_GROUP_LABELS[value] ?? value;
}

function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>
      {children}
    </label>
  );
}

function TableSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-5">
      <span className="sr-only">Đang tải danh sách khiếu nại...</span>
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="h-12 animate-pulse rounded-xl bg-gray-100" aria-hidden="true" />
      ))}
    </div>
  );
}

export default function AppealsQueueTab() {
  const addToast = useToastStore((s) => s.addToast);
  const [filters, setFilters] = useState<FilterState>({ ...DEFAULT_FILTERS });
  const [applied, setApplied] = useState<AppliedFilters>({ status: "Pending" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AppealsPageState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAppealId, setSelectedAppealId] = useState<number | null>(null);
  const requestIdRef = useRef(0);

  const loadAppeals = useCallback(async (query: AppliedFilters, targetPage: number) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getTeacherTrustAppeals({
        ...query,
        page: targetPage,
        pageSize: PAGE_SIZE,
      });
      if (requestId !== requestIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, "Không thể tải danh sách khiếu nại."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAppeals({ status: "Pending" }, 1);
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadAppeals]);

  const updateFilter = (patch: Partial<FilterState>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const handleApply = () => {
    const teacherRaw = filters.teacherAccountId.trim();
    let teacherId: number | undefined;
    if (teacherRaw) {
      const parsed = parsePositiveInt(teacherRaw);
      if (parsed === null) {
        addToast("error", "ID giáo viên phải là số nguyên dương.");
        return;
      }
      teacherId = parsed;
    }

    const query: AppliedFilters = {};
    if (filters.status) query.status = filters.status;
    if (filters.triggerSourceType) query.triggerSourceType = filters.triggerSourceType;
    if (teacherId !== undefined) query.teacherAccountId = teacherId;

    setApplied(query);
    setPage(1);
    void loadAppeals(query, 1);
  };

  const handleReset = () => {
    setFilters({ ...DEFAULT_FILTERS });
    const query: AppliedFilters = { status: "Pending" };
    setApplied(query);
    setPage(1);
    void loadAppeals(query, 1);
  };

  const handleRefresh = () => {
    void loadAppeals(applied, page);
  };

  const handlePageChange = (nextPage: number) => {
    const totalPages = result?.pagination.totalPages ?? 0;
    const bounded = Math.min(Math.max(nextPage, 1), Math.max(totalPages, 1));
    if (bounded === page) return;
    setPage(bounded);
    void loadAppeals(applied, bounded);
  };

  const handleResolved = () => {
    const currentCount = result?.data.length ?? 0;
    const nextPage = page > 1 && currentCount <= 1 ? page - 1 : page;
    if (nextPage !== page) setPage(nextPage);
    void loadAppeals(applied, nextPage);
  };

  const pagination = result?.pagination ?? null;
  const items = result?.data ?? [];
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <div className="space-y-5" aria-busy={loading}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Hàng đợi khiếu nại điểm tin cậy</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Xem xét bằng chứng và xử lý khiếu nại của giáo viên đối với điểm tin cậy.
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
          <Field label="Trạng thái">
            <select
              value={filters.status}
              onChange={(event) => updateFilter({ status: event.target.value as "" | AppealStatus })}
              disabled={loading}
              className={INPUT_CLASS}
            >
              <option value="">Tất cả trạng thái</option>
              {APPEAL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {APPEAL_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Loại nguồn kích hoạt">
            <select
              value={filters.triggerSourceType}
              onChange={(event) =>
                updateFilter({ triggerSourceType: event.target.value as "" | TriggerSourceType })
              }
              disabled={loading}
              className={INPUT_CLASS}
            >
              <option value="">Tất cả nguồn kích hoạt</option>
              {TRIGGER_SOURCE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TRIGGER_SOURCE_LABELS[type]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ID giáo viên (tùy chọn)">
            <input
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder="VD: 123"
              value={filters.teacherAccountId}
              onChange={(event) => updateFilter({ teacherAccountId: event.target.value })}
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
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? "Đang tải..." : "Áp dụng"}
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
              <p className="text-sm font-semibold text-rose-800">Không tải được danh sách khiếu nại</p>
              <p className="mt-0.5 whitespace-pre-line text-xs text-rose-700">{error}</p>
              {result && (
                <p className="mt-1 text-xs text-rose-600">Đang hiển thị dữ liệu của lần tải gần nhất.</p>
              )}
            </div>
          </div>
          <button type="button" onClick={handleRefresh} disabled={loading} className={RETRY_BTN}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Thử lại
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading && !result ? (
          <TableSkeleton />
        ) : result && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <FileSearch className="h-9 w-9 text-gray-300" />
            <p className="text-sm font-medium text-gray-700">Không có khiếu nại phù hợp</p>
            <p className="max-w-md text-xs text-gray-500">
              Không tìm thấy khiếu nại nào theo bộ lọc hiện tại. Hãy thử đổi trạng thái hoặc đặt lại bộ lọc.
            </p>
          </div>
        ) : result ? (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-semibold sm:px-5">Mã khiếu nại</th>
                  <th className="px-3 py-3 font-semibold">Giáo viên</th>
                  <th className="px-3 py-3 font-semibold">Nguồn kích hoạt</th>
                  <th className="px-3 py-3 font-semibold">Nhóm tiêu chí</th>
                  <th className="px-3 py-3 text-center font-semibold">Bằng chứng</th>
                  <th className="px-3 py-3 font-semibold">Thời điểm gửi</th>
                  <th className="px-3 py-3 font-semibold">Trạng thái</th>
                  <th className="px-3 py-3 text-right font-semibold sm:pr-5">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900 sm:px-5">
                      #{item.id}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-gray-900">{item.teacherName?.trim() || "—"}</p>
                      <Link
                        to={`/users/${item.teacherAccountId}`}
                        className="text-xs font-medium text-primary underline-offset-2 hover:underline"
                      >
                        #{item.teacherAccountId}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-gray-700">{formatTriggerSource(item.triggerSourceType)}</p>
                      {item.triggerSourceId && (
                        <p className="mt-0.5 break-all text-xs text-gray-500">#{item.triggerSourceId}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-gray-700">
                      {formatCriteriaGroup(item.criteriaGroup)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center tabular-nums text-gray-700">
                      {item.evidence?.length ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-700">
                      {formatUtcDateTime(item.submittedAtUtc)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(item.status)}`}
                      >
                        {APPEAL_STATUS_LABELS[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right sm:pr-5">
                      <button
                        type="button"
                        onClick={() => setSelectedAppealId(item.id)}
                        className={ROW_BTN}
                      >
                        Xem / Xử lý
                      </button>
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
              {pagination.total.toLocaleString("vi-VN")} khiếu nại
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

      <AppealReviewModal
        appealId={selectedAppealId}
        open={selectedAppealId !== null}
        onClose={() => setSelectedAppealId(null)}
        onResolved={handleResolved}
      />
    </div>
  );
}
