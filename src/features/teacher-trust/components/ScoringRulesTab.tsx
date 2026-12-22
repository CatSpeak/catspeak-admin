import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Clock, Eye, History, Pencil, Plus, RefreshCw, Send, ShieldCheck } from "lucide-react";
import type { ScoringRuleDto } from "../types/teacherTrust";
import { getScoringRules, publishScoringRule } from "../api/teacherTrustApi";
import { formatUtcDateTime, getStatusBadgeClass } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";
import { ConfirmModal } from "../../../components/ui/ConfirmModal";
import ScoringRuleModal from "./ScoringRuleModal";

type ModalMode = "view" | "edit" | "create";

interface ModalState {
  open: boolean;
  mode: ModalMode;
  rule: ScoringRuleDto | null;
}

const STATUS_LABELS: Record<string, string> = {
  Draft: "Bản nháp",
  Active: "Đang hiệu lực",
  Archived: "Đã lưu trữ",
};

const PRIMARY_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const OUTLINE_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const ROW_ACTION_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-8";

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(status)}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function RulesSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <span className="sr-only">Đang tải danh sách phiên bản quy tắc...</span>
      <div className="h-36 animate-pulse rounded-2xl border border-gray-200 bg-white" aria-hidden="true" />
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white" aria-hidden="true">
        <div className="h-12 animate-pulse border-b border-gray-200 bg-gray-50" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-4 border-b border-gray-100 px-4 py-4 last:border-b-0">
            <div className="h-5 w-14 animate-pulse rounded bg-gray-100" />
            <div className="h-5 w-24 animate-pulse rounded-full bg-gray-100" />
            <div className="hidden h-5 w-32 animate-pulse rounded bg-gray-100 sm:block" />
            <div className="ml-auto h-9 w-28 animate-pulse rounded-xl bg-gray-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ScoringRulesTab() {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const [rules, setRules] = useState<ScoringRuleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const [modal, setModal] = useState<ModalState>({ open: false, mode: "view", rule: null });
  const [publishTarget, setPublishTarget] = useState<ScoringRuleDto | null>(null);
  const [publishing, setPublishing] = useState(false);

  const loadRules = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getScoringRules();
      if (requestId !== requestIdRef.current) return;
      setRules(Array.isArray(data) ? data : []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, "Không thể tải danh sách phiên bản quy tắc tính điểm."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  const sortedRules = useMemo(() => [...rules].sort((a, b) => b.version - a.version), [rules]);
  const activeRule = useMemo(() => rules.find((item) => item.status === "Active") ?? null, [rules]);

  const openModal = (mode: ModalMode, rule: ScoringRuleDto | null = null) => {
    setModal({ open: true, mode, rule });
  };
  const closeModal = () => setModal((prev) => ({ ...prev, open: false }));
  const handleSaved = () => {
    void loadRules();
  };

  const handleConfirmPublish = async () => {
    if (!publishTarget || publishing) return;
    setPublishing(true);
    try {
      await runLocked(async () => {
        const target = publishTarget;
        const response = await publishScoringRule(target.id);
        const message = response.recalculationMessage?.trim()
          ? response.recalculationMessage
          : `Đã công bố phiên bản v${response.rule?.version ?? target.version}.`;
        addToast("success", message);
        setPublishTarget(null);
        await loadRules();
      });
    } catch (err) {
      addToast("error", getApiErrorMessage(err, "Không thể công bố phiên bản quy tắc."));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-5" aria-busy={loading}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Phiên bản quy tắc tính điểm</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Quản lý các phiên bản cấu hình tính &quot;Điểm tin cậy&quot; của giáo viên.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRules()}
            disabled={loading}
            className={`${OUTLINE_BTN} flex-1 sm:flex-none`}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => openModal("create")}
            className={`${PRIMARY_BTN} flex-1 sm:flex-none`}
          >
            <Plus className="h-4 w-4" />
            Tạo bản nháp mới
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-rose-800">Không tải được danh sách phiên bản quy tắc</p>
              <p className="mt-0.5 whitespace-pre-line text-xs text-rose-700">{error}</p>
              {rules.length > 0 && (
                <p className="mt-1 text-xs text-rose-600">Đang hiển thị danh sách của lần tải gần nhất.</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadRules()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Thử lại
          </button>
        </div>
      )}

      {loading && rules.length === 0 ? (
        <RulesSkeleton />
      ) : (
        <>
          <section className="rounded-2xl border border-primary/25 bg-gradient-to-br from-red-50/80 via-white to-white p-4 shadow-sm sm:p-5">
            {activeRule ? (
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Phiên bản đang hiệu lực</p>
                      <StatusBadge status={activeRule.status} />
                    </div>
                    <p className="mt-1 text-xl font-bold text-gray-900">Phiên bản v{activeRule.version}</p>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Công bố: {formatUtcDateTime(activeRule.publishedAtUtc)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <History className="h-3.5 w-3.5" />
                        Tạo: {formatUtcDateTime(activeRule.createdAtUtc)}
                      </span>
                      {activeRule.publishedByAdminId != null && (
                        <span>Admin công bố: #{activeRule.publishedByAdminId}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => openModal("view", activeRule)}
                    className={`${OUTLINE_BTN} w-full sm:w-auto`}
                  >
                    <Eye className="h-4 w-4" />
                    Xem cấu hình
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal("create")}
                    className={`${PRIMARY_BTN} w-full sm:w-auto`}
                  >
                    <Plus className="h-4 w-4" />
                    Tạo bản nháp mới
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
                    <AlertCircle className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Chưa có phiên bản nào đang hiệu lực</p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Tạo bản nháp mới và công bố để bắt đầu áp dụng quy tắc tính điểm.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openModal("create")}
                  className={`${PRIMARY_BTN} w-full sm:w-auto`}
                >
                  <Plus className="h-4 w-4" />
                  Tạo bản nháp mới
                </button>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-semibold text-gray-900">Danh sách phiên bản ({sortedRules.length})</h3>
            </div>
            {sortedRules.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                <History className="h-8 w-8 text-gray-300" />
                <p className="text-sm font-medium text-gray-700">Chưa có phiên bản quy tắc nào</p>
                <p className="text-xs text-gray-500">Tạo bản nháp đầu tiên để bắt đầu cấu hình quy tắc tính điểm.</p>
                <button type="button" onClick={() => openModal("create")} className={`${PRIMARY_BTN} mt-2`}>
                  <Plus className="h-4 w-4" />
                  Tạo bản nháp mới
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-3 font-semibold sm:px-5">Phiên bản</th>
                      <th className="px-4 py-3 font-semibold">Trạng thái</th>
                      <th className="px-4 py-3 font-semibold">Ngày tạo</th>
                      <th className="px-4 py-3 font-semibold">Ngày công bố</th>
                      <th className="px-4 py-3 font-semibold">Admin</th>
                      <th className="px-4 py-3 text-right font-semibold sm:px-5">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRules.map((item) => {
                      const isActive = item.status === "Active";
                      const isDraft = item.status === "Draft";
                      return (
                        <tr
                          key={item.id}
                          className={`border-b border-gray-100 last:border-b-0 ${isActive ? "bg-red-50/40" : "hover:bg-gray-50/60"}`}
                        >
                          <td className="whitespace-nowrap px-4 py-3 sm:px-5">
                            <span className="font-semibold text-gray-900">v{item.version}</span>
                            {isActive && <span className="ml-2 text-[11px] font-semibold text-primary">Đang hiệu lực</span>}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-gray-600">{formatUtcDateTime(item.createdAtUtc)}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-gray-600">{formatUtcDateTime(item.publishedAtUtc)}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">
                            <div>Tạo: {item.createdByAdminId != null ? `#${item.createdByAdminId}` : "—"}</div>
                            <div>Công bố: {item.publishedByAdminId != null ? `#${item.publishedByAdminId}` : "—"}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right sm:px-5">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openModal("view", item)}
                                className={`${ROW_ACTION_BTN} border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}
                              >
                                <Eye className="h-4 w-4" />
                                Xem
                              </button>
                              {isDraft && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openModal("edit", item)}
                                    className={`${ROW_ACTION_BTN} border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                    Sửa
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPublishTarget(item)}
                                    className={`${ROW_ACTION_BTN} border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}
                                  >
                                    <Send className="h-4 w-4" />
                                    Công bố
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ScoringRuleModal
        open={modal.open}
        mode={modal.mode}
        rule={modal.rule}
        allRules={rules}
        onClose={closeModal}
        onSaved={handleSaved}
      />

      <ConfirmModal
        isOpen={publishTarget !== null}
        onClose={() => {
          if (!publishing) setPublishTarget(null);
        }}
        onConfirm={() => void handleConfirmPublish()}
        title={publishTarget ? `Công bố phiên bản v${publishTarget.version}?` : "Công bố phiên bản?"}
        description={
          <div className="space-y-2 text-left sm:text-center">
            <p>
              Khi công bố, phiên bản <strong>v{publishTarget?.version}</strong> sẽ trở thành phiên bản đang hiệu lực.
            </p>
            {activeRule && activeRule.id !== publishTarget?.id && (
              <p>
                Phiên bản đang hiệu lực <strong>v{activeRule.version}</strong> sẽ được chuyển sang trạng thái{" "}
                <strong>Đã lưu trữ</strong>.
              </p>
            )}
            <p>
              Hệ thống sẽ xếp hàng tính toán lại toàn bộ điểm tin cậy của giáo viên đã được duyệt (chạy nền, không chặn thao tác).
            </p>
          </div>
        }
        confirmText="Công bố"
        cancelText="Hủy bỏ"
        variant="primary"
        isLoading={publishing}
      />
    </div>
  );
}
