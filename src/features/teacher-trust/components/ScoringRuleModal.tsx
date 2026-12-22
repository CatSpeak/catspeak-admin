import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckCircle2, Eye, FileCog, Loader2, Save, Wand2, X } from "lucide-react";
import type { CreateScoringRuleDraftRequest, ScoringRuleDto } from "../types/teacherTrust";
import { createScoringRuleDraft, updateScoringRuleDraft } from "../api/teacherTrustApi";
import { formatUtcDateTime, getStatusBadgeClass, validateScoringConfigJson } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";

type ScoringRuleModalMode = "view" | "edit" | "create";

interface ScoringRuleModalProps {
  open: boolean;
  mode: ScoringRuleModalMode;
  rule: ScoringRuleDto | null;
  allRules: ScoringRuleDto[];
  onClose: () => void;
  onSaved: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  Draft: "Bản nháp",
  Active: "Đang hiệu lực",
  Archived: "Đã lưu trữ",
};

const ACTION_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const TOOL_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const TEXTAREA_CLASS =
  "w-full resize-y rounded-xl border border-gray-200 bg-white p-3 font-mono text-xs leading-relaxed text-gray-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

function prettyJson(raw: string): string {
  try {
    const parsed: unknown = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

export default function ScoringRuleModal({
  open,
  mode,
  rule,
  allRules,
  onClose,
  onSaved,
}: ScoringRuleModalProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [configText, setConfigText] = useState("");
  const [cloneFromRuleId, setCloneFromRuleId] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const activeRuleId = useMemo(
    () => allRules.find((item) => item.status === "Active")?.id ?? null,
    [allRules],
  );
  const sortedRules = useMemo(
    () => [...allRules].sort((a, b) => b.version - a.version),
    [allRules],
  );

  useEffect(() => {
    if (!open) return;
    setConfigText(mode === "create" ? "" : rule?.configJson ?? "");
    setCloneFromRuleId(
      mode === "create" && activeRuleId !== null ? String(activeRuleId) : "",
    );
    setSubmitError(null);
    setBusy(false);
  }, [open, mode, rule, activeRuleId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, busy, onClose]);

  useEffect(() => {
    if (open) closeBtnRef.current?.focus();
  }, [open]);

  const trimmedConfig = configText.trim();
  const validation = useMemo(() => {
    if (mode === "view" || (mode === "create" && !trimmedConfig)) return null;
    return validateScoringConfigJson(configText);
  }, [mode, configText, trimmedConfig]);
  const isValid = validation ? validation.ok : true;
  const viewJson = useMemo(
    () => (mode === "view" && rule ? prettyJson(rule.configJson ?? "") : ""),
    [mode, rule],
  );

  if (!open || (mode !== "create" && !rule)) return null;

  const isCreate = mode === "create";
  const showValidationOk =
    validation?.ok === true && (!isCreate || trimmedConfig.length > 0);
  const title = isCreate
    ? "Tạo bản nháp quy tắc mới"
    : mode === "edit"
      ? `Chỉnh sửa bản nháp phiên bản v${rule?.version}`
      : `Cấu hình phiên bản v${rule?.version}`;

  const handlePrettify = () => {
    if (!trimmedConfig) {
      addToast("warning", "Chưa có nội dung JSON để định dạng.");
      return;
    }
    const result = validateScoringConfigJson(configText);
    if (!result.ok || !result.parsed) {
      addToast("error", "JSON chưa hợp lệ. Vui lòng kiểm tra các lỗi bên dưới.");
      return;
    }
    setConfigText(JSON.stringify(result.parsed, null, 2));
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    if (busy || mode === "view" || (mode === "edit" && !rule)) return;
    if (mode !== "create" || trimmedConfig) {
      const result = validateScoringConfigJson(configText);
      if (!result.ok) {
        setSubmitError("Cấu hình JSON chưa hợp lệ. Vui lòng sửa các lỗi được liệt kê.");
        return;
      }
    }
    setSubmitError(null);
    setBusy(true);
    try {
      await runLocked(async () => {
        if (mode === "create") {
          const payload: CreateScoringRuleDraftRequest = {};
          if (trimmedConfig) payload.configJson = trimmedConfig;
          if (cloneFromRuleId) {
            const cloneId = Number(cloneFromRuleId);
            if (Number.isFinite(cloneId)) payload.cloneFromRuleId = cloneId;
          }
          const created = await createScoringRuleDraft(payload);
          addToast("success", `Đã tạo bản nháp phiên bản v${created.version}.`);
        } else if (rule) {
          await updateScoringRuleDraft(rule.id, { configJson: trimmedConfig });
          addToast("success", `Đã lưu cấu hình cho phiên bản v${rule.version}.`);
        }
        onSaved();
        onClose();
      });
    } catch (err) {
      const message = getApiErrorMessage(err, "Không thể lưu cấu hình quy tắc.");
      setSubmitError(message);
      addToast("error", message);
    } finally {
      setBusy(false);
    }
  };

  const meta: Array<[string, string]> = rule
    ? [
        ["Phiên bản", `v${rule.version}`],
        ["Trạng thái", STATUS_LABELS[rule.status] ?? rule.status],
        ["Tạo lúc", formatUtcDateTime(rule.createdAtUtc)],
        ["Công bố lúc", formatUtcDateTime(rule.publishedAtUtc)],
        ["Admin tạo", rule.createdByAdminId != null ? `#${rule.createdByAdminId}` : "—"],
        ["Admin công bố", rule.publishedByAdminId != null ? `#${rule.publishedByAdminId}` : "—"],
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-70 flex items-start justify-center overflow-y-auto p-4 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
        onClick={() => !busy && onClose()}
        aria-hidden="true"
      />
      <div className="relative z-10 my-auto flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl lg:max-w-3xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-primary">
              {mode === "view" ? <Eye className="h-5 w-5" /> : <FileCog className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <h3 id={titleId} className="text-base font-bold text-gray-900 sm:text-lg">
                {title}
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">Điểm tin cậy — Cấu hình quy tắc tính điểm</p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => !busy && onClose()}
            disabled={busy}
            aria-label="Đóng hộp thoại"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {mode === "view" && rule && (
            <>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {meta.map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-gray-900">
                      {label === "Trạng thái" ? (
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(rule.status)}`}>
                          {value}
                        </span>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Nội dung cấu hình (JSON)</span>
                  <span className="text-[11px] text-gray-400">Chỉ đọc</span>
                </div>
                <pre className="max-h-[48vh] overflow-auto whitespace-pre rounded-xl border border-gray-200 bg-gray-50 p-3 font-mono text-xs leading-relaxed text-gray-800">
                  {viewJson}
                </pre>
              </div>
            </>
          )}

          {mode !== "view" && (
            <div className="space-y-3">
              {mode === "edit" && rule && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                  Chỉ phiên bản ở trạng thái <strong>Bản nháp</strong> mới được chỉnh sửa. Phiên bản v{rule.version} hiện là bản nháp.
                </div>
              )}
              {isCreate && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-gray-700">Sao chép từ phiên bản</span>
                  <select
                    value={cloneFromRuleId}
                    onChange={(e) => setCloneFromRuleId(e.target.value)}
                    disabled={busy}
                    className={INPUT_CLASS}
                  >
                    <option value="">Mặc định của hệ thống</option>
                    {sortedRules.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        v{item.version} — {STATUS_LABELS[item.status] ?? item.status}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-gray-500">
                    Nếu để trống JSON bên dưới, bản nháp mới sẽ sao chép cấu hình từ phiên bản được chọn hoặc dùng cấu hình mặc định của hệ thống.
                  </span>
                </label>
              )}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="scoring-rule-json" className="text-xs font-semibold text-gray-700">
                    {isCreate ? "Cấu hình JSON (tùy chọn)" : "Cấu hình JSON"}
                  </label>
                  <button type="button" onClick={handlePrettify} disabled={busy || !trimmedConfig} className={TOOL_BTN}>
                    <Wand2 className="h-4 w-4" /> Định dạng JSON
                  </button>
                </div>
                <textarea
                  id="scoring-rule-json"
                  value={configText}
                  onChange={(e) => {
                    setConfigText(e.target.value);
                    setSubmitError(null);
                  }}
                  disabled={busy}
                  rows={isCreate ? 13 : 15}
                  spellCheck={false}
                  placeholder={isCreate ? "Để trống để sao chép từ phiên bản đã chọn hoặc dùng cấu hình mặc định của hệ thống." : undefined}
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>
          )}

          {validation && !validation.ok && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3">
              <p className="text-xs font-semibold text-rose-700">
                Cấu hình chưa hợp lệ ({validation.errors.length} lỗi)
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-rose-700">
                {validation.errors.slice(0, 12).map((err, index) => (
                  <li key={`${index}-${err}`} className="break-words">{err}</li>
                ))}
              </ul>
              {validation.errors.length > 12 && (
                <p className="mt-1 text-xs text-rose-600">… và {validation.errors.length - 12} lỗi khác.</p>
              )}
            </div>
          )}

          {showValidationOk && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Cấu hình JSON hợp lệ.
            </p>
          )}

          {submitError && (
            <div role="alert" className="whitespace-pre-line rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              {submitError}
            </div>
          )}
        </div>

        <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-gray-200 bg-gray-50/60 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {mode === "view" ? (
            <button
              type="button"
              onClick={onClose}
              className={`${ACTION_BTN} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:min-w-[110px]`}
            >
              Đóng
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className={`${ACTION_BTN} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:min-w-[110px]`}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={busy || !isValid}
                className={`${ACTION_BTN} bg-primary text-white shadow-sm hover:bg-primary-dark sm:min-w-[150px]`}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCreate ? (
                  <FileCog className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isCreate ? "Tạo bản nháp" : "Lưu thay đổi"}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
