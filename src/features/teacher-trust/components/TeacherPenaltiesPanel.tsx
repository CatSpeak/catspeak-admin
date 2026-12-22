import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, FileSearch, Loader2, Plus, RefreshCw, RotateCcw, X } from "lucide-react";
import {
  PENALTY_STATUSES,
  type AdminTrustPagedResult,
  type CreateTeacherTrustPenaltyRequest,
  type PenaltyStatus,
  type TeacherTrustPenaltyDto,
} from "../types/teacherTrust";
import {
  confirmTeacherTrustPenalty, createTeacherTrustPenalty,
  getTeacherTrustPenalties, revokeTeacherTrustPenalty,
} from "../api/teacherTrustApi";
import { formatScore, formatUtcDateTime, getStatusBadgeClass } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";

interface TeacherPenaltiesPanelProps { teacherAccountId?: number; onChanged?: () => void; }
type StatusFilter = "" | PenaltyStatus;
interface AppliedPenaltyFilters { status?: PenaltyStatus; teacherAccountId?: number; }
interface CreatePenaltyForm {
  teacherAccountId: string; sourceModule: string; sourceEventId: string; points: string;
  reason: string; effectiveAtUtc: string; expiresAtUtc: string; confirmImmediately: boolean;
}

const PAGE_SIZE = 20;
const STATUS_LABELS: Record<PenaltyStatus, string> = { Pending: "Chờ xác nhận", Confirmed: "Đã xác nhận", Revoked: "Đã thu hồi" };
const INPUT_CLASS = "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const TEXTAREA_CLASS = "w-full resize-y rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const BTN_BASE = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const PAGE_BTN = "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const ROW_BTN = "inline-flex min-h-[36px] items-center justify-center rounded-xl border border-primary/30 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50";
const DANGER_ROW_BTN = "inline-flex min-h-[36px] items-center justify-center rounded-xl border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50";
const FIELD_LABEL = "mb-1 block text-xs font-medium text-gray-600";

function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
function defaultCreateForm(fixedTeacherId?: number): CreatePenaltyForm {
  return { teacherAccountId: fixedTeacherId !== undefined ? String(fixedTeacherId) : "", sourceModule: "", sourceEventId: "", points: "", reason: "", effectiveAtUtc: "", expiresAtUtc: "", confirmImmediately: false };
}
function toUtcIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className={FIELD_LABEL}>{label}</span>{children}</label>;
}
function ModalShell({ titleId, title, onClose, busy, children }: { titleId: string; title: string; onClose: () => void; busy: boolean; children: ReactNode }) {
  useEffect(() => {
    if (busy) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);
  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h3 id={titleId} className="text-base font-bold text-gray-900">{title}</h3>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-50"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function TeacherPenaltiesPanel({ teacherAccountId, onChanged }: TeacherPenaltiesPanelProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const uid = useId();
  const fixedTeacherId = teacherAccountId;
  const isStandalone = fixedTeacherId === undefined;
  const requestIdRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [applied, setApplied] = useState<AppliedPenaltyFilters>({});
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const [result, setResult] = useState<AdminTrustPagedResult<TeacherTrustPenaltyDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreatePenaltyForm>(() => defaultCreateForm(fixedTeacherId));
  const [confirmTarget, setConfirmTarget] = useState<TeacherTrustPenaltyDto | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<TeacherTrustPenaltyDto | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadPenalties = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const query: { teacherAccountId?: number; status?: string; page: number; pageSize: number } = { page, pageSize: PAGE_SIZE };
      if (applied.status) query.status = applied.status;
      const tid = fixedTeacherId ?? applied.teacherAccountId;
      if (tid !== undefined) query.teacherAccountId = tid;
      const data = await getTeacherTrustPenalties(query);
      if (requestId === requestIdRef.current) setResult(data);
    } catch (err) {
      if (requestId === requestIdRef.current) setError(getApiErrorMessage(err, "Không thể tải danh sách chế tài."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [applied, fixedTeacherId, page]);

  useEffect(() => {
    void loadPenalties();
    return () => { requestIdRef.current += 1; };
  }, [loadPenalties, reloadTick]);

  const refresh = () => setReloadTick((prev) => prev + 1);

  const handleApply = () => {
    let tid: number | undefined;
    if (isStandalone && teacherFilter.trim()) {
      const parsed = parsePositiveInt(teacherFilter);
      if (parsed === null) { addToast("error", "ID giáo viên phải là số nguyên dương."); return; }
      tid = parsed;
    }
    const query: AppliedPenaltyFilters = {};
    if (statusFilter) query.status = statusFilter;
    if (tid !== undefined) query.teacherAccountId = tid;
    setApplied(query);
    setPage(1);
  };

  const handleReset = () => {
    setStatusFilter(""); setTeacherFilter(""); setApplied({}); setPage(1);
  };

  const openCreate = () => {
    setCreateForm(defaultCreateForm(fixedTeacherId)); setModalError(null); setCreateOpen(true);
  };
  const closeModals = () => {
    if (actionBusy) return;
    setCreateOpen(false); setConfirmTarget(null); setRevokeTarget(null); setModalError(null);
  };
  const updateCreate = (patch: Partial<CreatePenaltyForm>) => setCreateForm((prev) => ({ ...prev, ...patch }));

  const runAction = async <T,>(task: () => Promise<T>, fallback: string, onSuccess: (result: T) => void) => {
    if (actionBusy) return;
    setModalError(null);
    setActionBusy(true);
    try {
      await runLocked(async () => {
        try {
          const res = await task();
          onSuccess(res);
        } catch (err) {
          const message = getApiErrorMessage(err, fallback);
          setModalError(message);
          addToast("error", message);
        }
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModalError(null);
    const teacherId = fixedTeacherId ?? parsePositiveInt(createForm.teacherAccountId);
    if (teacherId === null || teacherId === undefined) return setModalError("ID giáo viên phải là số nguyên dương.");
    const sourceModule = createForm.sourceModule.trim();
    const sourceEventId = createForm.sourceEventId.trim();
    const reason = createForm.reason.trim();
    const points = Number(createForm.points);
    if (sourceModule.length < 1 || sourceModule.length > 60) return setModalError("Module nguồn phải từ 1 đến 60 ký tự.");
    if (sourceEventId.length < 1 || sourceEventId.length > 120) return setModalError("Mã sự kiện nguồn phải từ 1 đến 120 ký tự.");
    if (!createForm.points.trim() || !Number.isFinite(points) || points <= 0 || points > 100) return setModalError("Điểm phạt phải lớn hơn 0 và không vượt quá 100.");
    if (reason.length < 1 || reason.length > 500) return setModalError("Lý do phải từ 1 đến 500 ký tự.");
    const effectiveAtUtc = createForm.effectiveAtUtc.trim() ? toUtcIso(createForm.effectiveAtUtc) : null;
    const expiresAtUtc = createForm.expiresAtUtc.trim() ? toUtcIso(createForm.expiresAtUtc) : null;
    if (createForm.effectiveAtUtc.trim() && !effectiveAtUtc) return setModalError("Thời điểm bắt đầu hiệu lực không hợp lệ.");
    if (createForm.expiresAtUtc.trim() && !expiresAtUtc) return setModalError("Thời điểm hết hạn không hợp lệ.");
    if (effectiveAtUtc && expiresAtUtc && new Date(expiresAtUtc) <= new Date(effectiveAtUtc)) return setModalError("Thời điểm hết hạn phải sau thời điểm bắt đầu hiệu lực.");
    const payload: CreateTeacherTrustPenaltyRequest = { teacherAccountId: teacherId, sourceModule, sourceEventId, points, reason, effectiveAtUtc, expiresAtUtc, confirmImmediately: createForm.confirmImmediately };
    void runAction(
      () => createTeacherTrustPenalty(payload),
      "Không thể tạo chế tài.",
      (created) => { addToast("success", `Đã tạo chế tài #${created.id}.`); setCreateOpen(false); refresh(); onChanged?.(); },
    );
  };

  const handleConfirm = () => {
    if (!confirmTarget) return;
    const id = confirmTarget.id;
    void runAction(
      () => confirmTeacherTrustPenalty(id),
      "Không thể xác nhận chế tài.",
      () => { addToast("success", `Đã xác nhận chế tài #${id}.`); setConfirmTarget(null); refresh(); onChanged?.(); },
    );
  };

  const handleRevoke = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!revokeTarget) return;
    const trimmed = revokeReason.trim();
    if (trimmed.length < 1 || trimmed.length > 500) return setModalError("Lý do thu hồi phải từ 1 đến 500 ký tự.");
    const id = revokeTarget.id;
    void runAction(
      () => revokeTeacherTrustPenalty(id, { revokeReason: trimmed }),
      "Không thể thu hồi chế tài.",
      () => { addToast("success", `Đã thu hồi chế tài #${id}.`); setRevokeTarget(null); setRevokeReason(""); refresh(); onChanged?.(); },
    );
  };

  const pagination = result?.pagination ?? null;
  const items = result?.data ?? [];
  const totalPages = pagination?.totalPages ?? 0;
  const busy = loading || actionBusy;
  const handlePageChange = (nextPage: number) => {
    const bounded = Math.min(Math.max(nextPage, 1), Math.max(totalPages, 1));
    if (bounded !== page) setPage(bounded);
  };

  return (
    <div className="space-y-5" aria-busy={busy}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Chế tài điểm tin cậy</h2>
          <p className="mt-0.5 text-sm text-gray-500">Quản lý điểm phạt, xác nhận hoặc thu hồi chế tài ảnh hưởng đến điểm tin cậy của giáo viên.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={refresh} disabled={loading} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới</button>
          <button type="button" onClick={openCreate} disabled={busy} className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark`}><Plus className="h-4 w-4" />Tạo chế tài</button>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Trạng thái">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} disabled={loading} className={INPUT_CLASS}>
              <option value="">Tất cả trạng thái</option>
              {PENALTY_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
            </select>
          </Field>
          {isStandalone && (
            <Field label="ID giáo viên (tùy chọn)">
              <input type="number" min={1} step={1} inputMode="numeric" placeholder="VD: 123" value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)} disabled={loading} className={INPUT_CLASS} />
            </Field>
          )}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" onClick={handleReset} disabled={loading} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}><RotateCcw className="h-4 w-4" />Đặt lại</button>
          <button type="button" onClick={handleApply} disabled={loading} className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark`}>Áp dụng</button>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" /><p className="whitespace-pre-line text-xs text-rose-700">{error}</p></div>
          <button type="button" onClick={refresh} disabled={loading} className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50">Thử lại</button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading && !result ? (
          <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-5">
            <span className="sr-only">Đang tải danh sách chế tài...</span>
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" aria-hidden="true" />)}
          </div>
        ) : result && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <FileSearch className="h-9 w-9 text-gray-300" />
            <p className="text-sm font-medium text-gray-700">Không có chế tài phù hợp</p>
            <p className="max-w-md text-xs text-gray-500">Chưa có chế tài nào theo bộ lọc hiện tại.</p>
          </div>
        ) : result ? (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-semibold sm:px-5">ID</th>
                  {isStandalone && <th className="px-3 py-3 font-semibold">Giáo viên</th>}
                  <th className="px-3 py-3 font-semibold">Nguồn</th>
                  <th className="px-3 py-3 font-semibold">Điểm</th>
                  <th className="px-3 py-3 font-semibold">Lý do</th>
                  <th className="px-3 py-3 font-semibold">Trạng thái</th>
                  <th className="px-3 py-3 font-semibold">Hiệu lực / Hết hạn</th>
                  <th className="px-3 py-3 text-right font-semibold sm:pr-5">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-gray-100 align-top last:border-b-0 hover:bg-gray-50/60">
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900 sm:px-5">#{item.id}</td>
                    {isStandalone && (
                      <td className="px-3 py-3">
                        <p className="font-medium text-gray-900">{item.teacherName?.trim() || "—"}</p>
                        <Link to={`/users/${item.teacherAccountId}`} className="text-xs font-medium text-primary underline-offset-2 hover:underline">#{item.teacherAccountId}</Link>
                      </td>
                    )}
                    <td className="px-3 py-3 text-gray-700"><span className="break-all font-medium">{item.sourceModule}:{item.sourceEventId}</span></td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-rose-700">-{formatScore(item.points, 1)}</td>
                    <td className="max-w-[240px] px-3 py-3 text-gray-700">
                      <p className="break-words">{item.reason}</p>
                      {item.revokeReason && <p className="mt-1 break-words text-xs text-gray-500">Thu hồi: {item.revokeReason}</p>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3"><span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(item.status)}`}>{STATUS_LABELS[item.status] ?? item.status}</span></td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-gray-700">
                      <p>{formatUtcDateTime(item.effectiveAtUtc)}</p>
                      <p className="mt-0.5 text-gray-500">Hết hạn: {formatUtcDateTime(item.expiresAtUtc)}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right sm:pr-5">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {item.status === "Pending" && <button type="button" onClick={() => { setModalError(null); setConfirmTarget(item); }} disabled={busy} className={ROW_BTN}>Xác nhận</button>}
                        {(item.status === "Pending" || item.status === "Confirmed") && <button type="button" onClick={() => { setRevokeReason(""); setModalError(null); setRevokeTarget(item); }} disabled={busy} className={DANGER_ROW_BTN}>Thu hồi</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {result && pagination && (
          <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-gray-600">Trang {pagination.page}/{Math.max(totalPages, 1)} · Tổng {pagination.total.toLocaleString("vi-VN")} chế tài</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => handlePageChange(page - 1)} disabled={loading || page <= 1} className={PAGE_BTN}>Trước</button>
              <button type="button" onClick={() => handlePageChange(page + 1)} disabled={loading || page >= totalPages} className={PAGE_BTN}>Sau</button>
            </div>
          </div>
        )}
      </section>

      {createOpen && (
        <ModalShell titleId={`${uid}-create-title`} title="Tạo chế tài mới" onClose={closeModals} busy={actionBusy}>
          <form onSubmit={handleCreate}>
            <p className="mt-1 text-xs text-gray-500">Chế tài sẽ tác động đến điểm tin cậy khi được xác nhận.</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="ID giáo viên"><input type="number" min={1} step={1} inputMode="numeric" required value={createForm.teacherAccountId} onChange={(e) => updateCreate({ teacherAccountId: e.target.value })} disabled={!isStandalone || actionBusy} className={INPUT_CLASS} /></Field>
              <Field label="Điểm phạt (0–100, bước 0.5)"><input type="number" min={0.5} max={100} step={0.5} inputMode="decimal" required value={createForm.points} onChange={(e) => updateCreate({ points: e.target.value })} disabled={actionBusy} className={INPUT_CLASS} /></Field>
              <Field label="Module nguồn (1–60)"><input type="text" maxLength={60} required value={createForm.sourceModule} onChange={(e) => updateCreate({ sourceModule: e.target.value })} disabled={actionBusy} placeholder="VD: ClassSession" className={INPUT_CLASS} /></Field>
              <Field label="Mã sự kiện nguồn (1–120)"><input type="text" maxLength={120} required value={createForm.sourceEventId} onChange={(e) => updateCreate({ sourceEventId: e.target.value })} disabled={actionBusy} placeholder="VD: 456" className={INPUT_CLASS} /></Field>
              <Field label="Hiệu lực từ (tùy chọn)"><input type="datetime-local" value={createForm.effectiveAtUtc} onChange={(e) => updateCreate({ effectiveAtUtc: e.target.value })} disabled={actionBusy} className={INPUT_CLASS} /></Field>
              <Field label="Hết hạn lúc (tùy chọn)"><input type="datetime-local" value={createForm.expiresAtUtc} onChange={(e) => updateCreate({ expiresAtUtc: e.target.value })} disabled={actionBusy} className={INPUT_CLASS} /></Field>
              <div className="sm:col-span-2">
                <Field label="Lý do (1–500 ký tự)"><textarea rows={3} maxLength={500} required value={createForm.reason} onChange={(e) => updateCreate({ reason: e.target.value })} disabled={actionBusy} placeholder="Mô tả căn cứ áp dụng chế tài..." className={TEXTAREA_CLASS} /></Field>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700 sm:col-span-2">
                <input type="checkbox" checked={createForm.confirmImmediately} onChange={(e) => updateCreate({ confirmImmediately: e.target.checked })} disabled={actionBusy} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/40" />
                <span>Xác nhận ngay sau khi tạo</span>
              </label>
            </div>
            {modalError && <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /><p className="whitespace-pre-line break-words">{modalError}</p></div>}
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeModals} disabled={actionBusy} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}>Hủy</button>
              <button type="submit" disabled={actionBusy} className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark`}>{actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}{actionBusy ? "Đang tạo..." : "Tạo chế tài"}</button>
            </div>
          </form>
        </ModalShell>
      )}

      {confirmTarget && (
        <ModalShell titleId={`${uid}-confirm-title`} title={`Xác nhận chế tài #${confirmTarget.id}`} onClose={closeModals} busy={actionBusy}>
          <p className="mt-2 text-sm text-gray-600">Xác nhận áp dụng <strong className="text-rose-700">-{formatScore(confirmTarget.points, 1)} điểm</strong> cho giáo viên #{confirmTarget.teacherAccountId}?</p>
          <p className="mt-1 break-words text-xs text-gray-500">{confirmTarget.reason}</p>
          {modalError && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{modalError}</div>}
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={closeModals} disabled={actionBusy} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}>Hủy</button>
            <button type="button" onClick={handleConfirm} disabled={actionBusy} className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark`}>{actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}{actionBusy ? "Đang xác nhận..." : "Xác nhận"}</button>
          </div>
        </ModalShell>
      )}

      {revokeTarget && (
        <ModalShell titleId={`${uid}-revoke-title`} title={`Thu hồi chế tài #${revokeTarget.id}`} onClose={closeModals} busy={actionBusy}>
          <form onSubmit={handleRevoke}>
            <p className="mt-2 text-sm text-gray-600">Nhập lý do thu hồi chế tài <strong className="text-rose-700">-{formatScore(revokeTarget.points, 1)} điểm</strong>. Hành động này sẽ được ghi nhận vào lịch sử.</p>
            <label className="mt-3 block">
              <span className={FIELD_LABEL}>Lý do thu hồi (1–500 ký tự)</span>
              <textarea rows={3} maxLength={500} required value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} disabled={actionBusy} placeholder="Nhập lý do thu hồi..." className={TEXTAREA_CLASS} />
            </label>
            {modalError && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{modalError}</div>}
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeModals} disabled={actionBusy} className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}>Hủy</button>
              <button type="submit" disabled={actionBusy} className={`${BTN_BASE} border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100`}>{actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}{actionBusy ? "Đang thu hồi..." : "Thu hồi chế tài"}</button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
}
