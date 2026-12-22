import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import { AlertCircle, AlertTriangle, BarChart3, CheckCircle2, Clock, RefreshCw, RotateCcw, Search, Send, TrendingUp } from "lucide-react";
import { FEEDBACK_GROUP_BY, FEEDBACK_PERIOD_UNITS } from "../types/teacherTrust";
import type { FeedbackGroupBy, FeedbackPeriodUnit, FeedbackResponseRateDashboardDto, FeedbackResponseRateQueryRequest } from "../types/teacherTrust";
import { getFeedbackResponseRate } from "../api/teacherTrustApi";
import { formatScore, formatUtcDateTime } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";

interface FilterState {
  fromDate: string;
  toDate: string;
  groupBy: FeedbackGroupBy;
  periodUnit: FeedbackPeriodUnit;
  teacherAccountId: string;
  classId: string;
}

const DEFAULT_FILTERS: FilterState = {
  fromDate: "",
  toDate: "",
  groupBy: "summary",
  periodUnit: "week",
  teacherAccountId: "",
  classId: "",
};

const GROUP_BY_LABELS: Record<FeedbackGroupBy, string> = {
  summary: "Tổng quan",
  teacher: "Theo giáo viên",
  class: "Theo lớp học",
  period: "Theo thời gian",
};

const PERIOD_UNIT_LABELS: Record<FeedbackPeriodUnit, string> = {
  day: "Ngày",
  week: "Tuần",
  month: "Tháng",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const RETRY_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50";

function dateToStartIso(date: string): string | undefined {
  if (!date) return undefined;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function dateToEndIso(date: string): string | undefined {
  if (!date) return undefined;
  const parsed = new Date(`${date}T23:59:59.999Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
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

function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = false,
  highlight = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
  accent?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${highlight ? "border-rose-300 bg-rose-50" : "border-gray-200 bg-white"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`text-xs font-medium ${highlight ? "text-rose-700" : "text-gray-500"}`}>{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${highlight ? "bg-rose-100 text-rose-600" : accent ? "bg-red-50 text-primary" : "bg-gray-50 text-gray-500"}`}>
          {icon}
        </span>
      </div>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${highlight ? "text-rose-600" : "text-gray-900"}`}>{value}</p>
      {hint && <p className={`mt-1 text-[11px] leading-snug ${highlight ? "text-rose-700" : "text-gray-500"}`}>{hint}</p>}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Đang tải dữ liệu tỷ lệ phản hồi đánh giá...</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
            <div className="mt-3 h-8 w-16 animate-pulse rounded bg-gray-100" />
            <div className="mt-2 h-3 w-32 animate-pulse rounded bg-gray-100" />
          </div>
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white" aria-hidden="true" />
    </div>
  );
}

export default function FeedbackResponseRateTab() {
  const addToast = useToastStore((s) => s.addToast);
  const [filters, setFilters] = useState<FilterState>({ ...DEFAULT_FILTERS });
  const [appliedQuery, setAppliedQuery] = useState<FeedbackResponseRateQueryRequest>({});
  const [dashboard, setDashboard] = useState<FeedbackResponseRateDashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadDashboard = useCallback(async (params: FeedbackResponseRateQueryRequest) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getFeedbackResponseRate(params);
      if (requestId !== requestIdRef.current) return;
      setDashboard(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, "Không thể tải dữ liệu tỷ lệ phản hồi đánh giá."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard({});
  }, [loadDashboard]);

  const updateFilter = (patch: Partial<FilterState>) => setFilters((prev) => ({ ...prev, ...patch }));

  const handleApply = () => {
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
      addToast("error", "Khoảng thời gian không hợp lệ: ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
      return;
    }
    const teacherRaw = filters.teacherAccountId.trim();
    const teacherId = parsePositiveInt(teacherRaw);
    if (teacherRaw && teacherId === null) {
      addToast("error", "ID giáo viên phải là số nguyên dương.");
      return;
    }
    const classRaw = filters.classId.trim();
    const classId = parsePositiveInt(classRaw);
    if (classRaw && classId === null) {
      addToast("error", "ID lớp học phải là số nguyên dương.");
      return;
    }

    const params: FeedbackResponseRateQueryRequest = { groupBy: filters.groupBy };
    const fromUtc = dateToStartIso(filters.fromDate);
    const toUtc = dateToEndIso(filters.toDate);
    if (fromUtc) params.fromUtc = fromUtc;
    if (toUtc) params.toUtc = toUtc;
    if (filters.groupBy === "period") params.periodUnit = filters.periodUnit;
    if (teacherId !== null) params.teacherAccountId = teacherId;
    if (classId !== null) params.classId = classId;

    setAppliedQuery(params);
    void loadDashboard(params);
  };

  const handleReset = () => {
    setFilters({ ...DEFAULT_FILTERS });
    const params: FeedbackResponseRateQueryRequest = { groupBy: "summary" };
    setAppliedQuery(params);
    void loadDashboard(params);
  };

  const summary = dashboard?.summary ?? null;
  const items = useMemo(() => dashboard?.items ?? [], [dashboard]);
  const anomalyCount = dashboard?.anomalyCount ?? 0;
  const responseRateText = summary ? `${formatScore(summary.responseRatePercent, 1)}%` : "—";

  const chartOptions: ApexOptions = useMemo(
    () => ({
      chart: { type: "bar", height: 340, toolbar: { show: false }, zoom: { enabled: false }, fontFamily: "inherit" },
      colors: items.map((item) => (item.lowResponseAnomaly ? "#e11d48" : "#910b09")),
      plotOptions: { bar: { distributed: true, borderRadius: 6, columnWidth: "55%" } },
      dataLabels: { enabled: false },
      legend: { show: false },
      grid: { borderColor: "#e5e7eb", strokeDashArray: 4 },
      xaxis: {
        categories: items.map((item) => item.label || "—"),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { rotate: -35, rotateAlways: false, trim: true, maxHeight: 110, style: { fontSize: "11px", colors: "#6b7280" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 5,
        labels: { formatter: (val: number) => `${Math.round(val)}%`, style: { fontSize: "11px", colors: "#6b7280" } },
      },
      tooltip: { y: { formatter: (val: number) => `${val}%` } },
    }),
    [items],
  );

  const chartSeries = useMemo(
    () => [
      {
        name: "Tỷ lệ phản hồi (%)",
        data: items.map((item) => Math.round(item.responseRatePercent * 100) / 100),
      },
    ],
    [items],
  );

  return (
    <div className="space-y-5" aria-busy={loading}>
      <div>
        <h2 className="text-lg font-bold text-gray-900">Tỷ lệ phản hồi đánh giá</h2>
        <p className="mt-0.5 text-sm text-gray-500">
          Thống kê tổng hợp tỷ lệ phản hồi và cảnh báo nhóm có tỷ lệ thấp bất thường (BR-TS-23).
        </p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Field label="Từ ngày (UTC)">
            <input type="date" value={filters.fromDate} onChange={(e) => updateFilter({ fromDate: e.target.value })} className={INPUT_CLASS} />
          </Field>
          <Field label="Đến ngày (UTC)">
            <input type="date" value={filters.toDate} onChange={(e) => updateFilter({ toDate: e.target.value })} className={INPUT_CLASS} />
          </Field>
          <Field label="Nhóm theo">
            <select value={filters.groupBy} onChange={(e) => updateFilter({ groupBy: e.target.value as FeedbackGroupBy })} className={INPUT_CLASS}>
              {FEEDBACK_GROUP_BY.map((option) => (
                <option key={option} value={option}>{GROUP_BY_LABELS[option]}</option>
              ))}
            </select>
          </Field>
          {filters.groupBy === "period" && (
            <Field label="Đơn vị thời gian">
              <select value={filters.periodUnit} onChange={(e) => updateFilter({ periodUnit: e.target.value as FeedbackPeriodUnit })} className={INPUT_CLASS}>
                {FEEDBACK_PERIOD_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{PERIOD_UNIT_LABELS[unit]}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="ID giáo viên (tùy chọn)">
            <input type="number" min={1} step={1} inputMode="numeric" placeholder="VD: 123" value={filters.teacherAccountId} onChange={(e) => updateFilter({ teacherAccountId: e.target.value })} className={INPUT_CLASS} />
          </Field>
          <Field label="ID lớp học (tùy chọn)">
            <input type="number" min={1} step={1} inputMode="numeric" placeholder="VD: 456" value={filters.classId} onChange={(e) => updateFilter({ classId: e.target.value })} className={INPUT_CLASS} />
          </Field>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" onClick={handleReset} disabled={loading} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:w-auto`}>
            <RotateCcw className="h-4 w-4" />
            Đặt lại
          </button>
          <button type="button" onClick={handleApply} disabled={loading} className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark sm:w-auto`}>
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? "Đang tải..." : "Áp dụng"}
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-rose-800">Không tải được dữ liệu tỷ lệ phản hồi</p>
              <p className="mt-0.5 whitespace-pre-line text-xs text-rose-700">{error}</p>
              {dashboard && <p className="mt-1 text-xs text-rose-600">Đang hiển thị dữ liệu của lần tải gần nhất.</p>}
            </div>
          </div>
          <button type="button" onClick={() => void loadDashboard(appliedQuery)} disabled={loading} className={RETRY_BTN}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Thử lại
          </button>
        </div>
      )}

      {loading && !dashboard ? (
        <DashboardSkeleton />
      ) : dashboard ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
            <KpiCard label="Tổng lời mời" value={(summary?.totalInvited ?? 0).toLocaleString("vi-VN")} icon={<Send className="h-4 w-4" />} />
            <KpiCard label="Đã phản hồi" value={(summary?.totalSubmitted ?? 0).toLocaleString("vi-VN")} icon={<CheckCircle2 className="h-4 w-4" />} />
            <KpiCard label="Chờ phản hồi" value={(summary?.totalPending ?? 0).toLocaleString("vi-VN")} icon={<Clock className="h-4 w-4" />} />
            <KpiCard label="Tỷ lệ phản hồi" value={responseRateText} icon={<TrendingUp className="h-4 w-4" />} accent />
            <KpiCard
              label="Cảnh báo bất thường"
              value={anomalyCount.toLocaleString("vi-VN")}
              hint="Tỷ lệ < 20% với >= 10 lượt mời (BR-TS-23)"
              icon={<AlertTriangle className="h-4 w-4" />}
              highlight={anomalyCount > 0}
            />
          </div>

          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Tỷ lệ phản hồi theo nhóm</h3>
                <p className="mt-0.5 text-xs text-gray-500">Đơn vị: % — nhóm có tỷ lệ phản hồi thấp bất thường được tô đỏ.</p>
              </div>
              {items.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" />Bình thường</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" />Bất thường</span>
                </div>
              )}
            </div>
            {items.length > 0 ? (
              <div className="mt-4 w-full">
                <Chart options={chartOptions} series={chartSeries} type="bar" height={340} width="100%" />
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-4 py-12 text-center">
                <BarChart3 className="h-9 w-9 text-gray-300" />
                <p className="text-sm font-medium text-gray-700">Chưa có dữ liệu biểu đồ</p>
                <p className="max-w-md text-xs text-gray-500">
                  Không có nhóm dữ liệu phù hợp với bộ lọc hiện tại. Hãy thử mở rộng khoảng thời gian hoặc đặt lại bộ lọc.
                </p>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-1 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <h3 className="text-sm font-semibold text-gray-900">Chi tiết theo nhóm</h3>
              <p className="text-xs text-gray-500">Chỉ hiển thị dữ liệu tổng hợp, không bao gồm thông tin cá nhân học viên.</p>
            </div>
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-gray-500">Chưa có dữ liệu chi tiết.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1080px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-3 font-semibold sm:px-5">Nhóm</th>
                      <th className="px-3 py-3 text-right font-semibold">Đã mời</th>
                      <th className="px-3 py-3 text-right font-semibold">Đã phản hồi</th>
                      <th className="px-3 py-3 text-right font-semibold">Hết hạn</th>
                      <th className="px-3 py-3 text-right font-semibold">Chờ phản hồi</th>
                      <th className="px-3 py-3 text-right font-semibold">Tỷ lệ</th>
                      <th className="px-3 py-3 text-right font-semibold">Rõ ràng</th>
                      <th className="px-3 py-3 text-right font-semibold">Tổ chức</th>
                      <th className="px-3 py-3 text-right font-semibold">Tương tác</th>
                      <th className="px-3 py-3 text-right font-semibold">Hỗ trợ</th>
                      <th className="px-3 py-3 text-right font-semibold">Tổng quan</th>
                      <th className="px-3 py-3 text-center font-semibold sm:pr-5">Cảnh báo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.key} className={`border-b border-gray-100 last:border-b-0 ${item.lowResponseAnomaly ? "bg-rose-50/40" : "hover:bg-gray-50/60"}`}>
                        <td className="px-4 py-3 sm:px-5">
                          <p className="font-medium text-gray-900">{item.label || "—"}</p>
                          {item.periodStartUtc && <p className="mt-0.5 text-[11px] text-gray-500">Từ {formatUtcDateTime(item.periodStartUtc)}</p>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{item.totalInvited.toLocaleString("vi-VN")}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{item.totalSubmitted.toLocaleString("vi-VN")}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{item.totalExpired.toLocaleString("vi-VN")}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{item.totalPending.toLocaleString("vi-VN")}</td>
                        <td className={`whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums ${item.lowResponseAnomaly ? "text-rose-600" : "text-gray-900"}`}>{formatScore(item.responseRatePercent, 1)}%</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{formatScore(item.averageClarity, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{formatScore(item.averageOrganization, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{formatScore(item.averageInteraction, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">{formatScore(item.averageSupport, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-gray-900">{formatScore(item.overallAverageScore, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-center sm:pr-5">
                          {item.lowResponseAnomaly ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Bất thường
                            </span>
                          ) : (
                            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                              Bình thường
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
