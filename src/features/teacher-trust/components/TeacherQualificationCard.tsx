import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { AlertCircle, BadgeCheck, Loader2, RefreshCw, Save } from "lucide-react";
import type {
  TeacherQualificationDto,
  UpsertTeacherQualificationRequest,
} from "../types/teacherTrust";
import {
  getTeacherQualification,
  upsertTeacherQualification,
} from "../api/teacherTrustApi";
import { formatUtcDateTime } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";

interface TeacherQualificationCardProps {
  teacherAccountId: number;
  onUpdated?: () => void;
}

interface QualificationFormState {
  verifiedExperienceYears: string;
  relevantExperienceLevel: string;
  hasPedagogyCertificate: boolean;
  hasHighLanguageCertificate: boolean;
  meetsMinimumGateOnly: boolean;
  note: string;
}

const EXPERIENCE_LEVEL_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "0", label: "Không có / Cơ bản" },
  { value: "1", label: "Liên quan" },
  { value: "2", label: "Chuyên sâu / Cao cấp" },
];

const DEFAULT_FORM: QualificationFormState = {
  verifiedExperienceYears: "0",
  relevantExperienceLevel: "0",
  hasPedagogyCertificate: false,
  hasHighLanguageCertificate: false,
  meetsMinimumGateOnly: false,
  note: "",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const BTN_BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";

function toFormState(dto: TeacherQualificationDto | null): QualificationFormState {
  if (!dto) return { ...DEFAULT_FORM };
  return {
    verifiedExperienceYears: String(dto.verifiedExperienceYears ?? 0),
    relevantExperienceLevel: String(dto.relevantExperienceLevel ?? 0),
    hasPedagogyCertificate: Boolean(dto.hasPedagogyCertificate),
    hasHighLanguageCertificate: Boolean(dto.hasHighLanguageCertificate),
    meetsMinimumGateOnly: Boolean(dto.meetsMinimumGateOnly),
    note: dto.note ?? "",
  };
}

export default function TeacherQualificationCard({
  teacherAccountId,
  onUpdated,
}: TeacherQualificationCardProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const fieldId = useId();
  const requestIdRef = useRef(0);
  const [record, setRecord] = useState<TeacherQualificationDto | null>(null);
  const [form, setForm] = useState<QualificationFormState>({ ...DEFAULT_FORM });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadQualification = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getTeacherQualification(teacherAccountId);
      if (requestId !== requestIdRef.current) return;
      setRecord(data);
      setForm(toFormState(data));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setRecord(null);
        setForm({ ...DEFAULT_FORM });
      } else {
        setLoadError(
          getApiErrorMessage(err, "Không thể tải thông tin xác minh trình độ giáo viên."),
        );
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [teacherAccountId]);

  useEffect(() => {
    setRecord(null);
    setForm({ ...DEFAULT_FORM });
    setSubmitError(null);
    void loadQualification();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadQualification]);

  const updateForm = (patch: Partial<QualificationFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const yearsRaw = form.verifiedExperienceYears.trim();
    const years = Number(yearsRaw);
    if (!yearsRaw || !Number.isFinite(years) || years < 0 || years > 50) {
      setSubmitError("Số năm kinh nghiệm đã xác minh phải nằm trong khoảng 0 đến 50.");
      return;
    }

    const level = Number(form.relevantExperienceLevel);
    if (![0, 1, 2].includes(level)) {
      setSubmitError("Mức độ kinh nghiệm liên quan không hợp lệ.");
      return;
    }

    const note = form.note.trim();
    if (note.length > 1000) {
      setSubmitError("Ghi chú không được vượt quá 1000 ký tự.");
      return;
    }

    const payload: UpsertTeacherQualificationRequest = {
      verifiedExperienceYears: years,
      relevantExperienceLevel: level,
      hasPedagogyCertificate: form.hasPedagogyCertificate,
      hasHighLanguageCertificate: form.hasHighLanguageCertificate,
      meetsMinimumGateOnly: form.meetsMinimumGateOnly,
      note: note ? note : null,
    };

    setSaving(true);
    try {
      await runLocked(async () => {
        try {
          const saved = await upsertTeacherQualification(teacherAccountId, payload);
          setRecord(saved);
          setForm(toFormState(saved));
          addToast("success", "Đã lưu xác minh trình độ giáo viên.");
          onUpdated?.();
        } catch (err) {
          const message = getApiErrorMessage(
            err,
            "Không thể lưu xác minh trình độ giáo viên.",
          );
          setSubmitError(message);
          addToast("error", message);
        }
      });
    } finally {
      setSaving(false);
    }
  };

  const verified = Boolean(record?.verifiedAtUtc);
  const disabled = loading || saving;

  return (
    <section
      className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
      aria-busy={loading || saving}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <BadgeCheck className="h-5 w-5 shrink-0 text-primary" />
            Xác minh trình độ giáo viên
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Thông tin xác minh đầu vào dùng cho tiêu chí Trình độ trong điểm tin cậy.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadQualification()}
          disabled={loading || saving}
          className={`${BTN_BASE} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 sm:w-auto`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {!loading && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
          {verified && record ? (
            <div className="grid grid-cols-1 gap-2 text-xs text-gray-600 sm:grid-cols-3">
              <div>
                <span className="block font-medium text-gray-500">Thời điểm xác minh</span>
                <span className="font-semibold text-gray-800">
                  {formatUtcDateTime(record.verifiedAtUtc)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">Cập nhật gần nhất</span>
                <span className="font-semibold text-gray-800">
                  {formatUtcDateTime(record.updatedAtUtc)}
                </span>
              </div>
              <div>
                <span className="block font-medium text-gray-500">Quản trị viên xác minh</span>
                <span className="font-semibold text-gray-800">
                  {record.verifiedByAdminId != null
                    ? `#${record.verifiedByAdminId}`
                    : "—"}
                </span>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm font-medium text-amber-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Giáo viên chưa xác minh trình độ.
            </p>
          )}
        </div>
      )}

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
            onClick={() => void loadQualification()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-live="polite" className="mt-4 space-y-3">
          <span className="sr-only">Đang tải thông tin xác minh trình độ...</span>
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="h-11 animate-pulse rounded-xl bg-gray-100"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block" htmlFor={`${fieldId}-years`}>
              <span className="mb-1 block text-xs font-medium text-gray-600">
                Số năm kinh nghiệm đã xác minh (0–50)
              </span>
              <input
                id={`${fieldId}-years`}
                type="number"
                min={0}
                max={50}
                step={0.1}
                inputMode="decimal"
                value={form.verifiedExperienceYears}
                onChange={(event) =>
                  updateForm({ verifiedExperienceYears: event.target.value })
                }
                disabled={disabled}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block" htmlFor={`${fieldId}-level`}>
              <span className="mb-1 block text-xs font-medium text-gray-600">
                Mức độ kinh nghiệm liên quan
              </span>
              <select
                id={`${fieldId}-level`}
                value={form.relevantExperienceLevel}
                onChange={(event) =>
                  updateForm({ relevantExperienceLevel: event.target.value })
                }
                disabled={disabled}
                className={INPUT_CLASS}
              >
                {EXPERIENCE_LEVEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="space-y-2.5 rounded-xl border border-gray-200 bg-white p-3">
            <legend className="px-1 text-xs font-semibold text-gray-600">
              Chứng chỉ & điều kiện tối thiểu
            </legend>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.hasPedagogyCertificate}
                onChange={(event) =>
                  updateForm({ hasPedagogyCertificate: event.target.checked })
                }
                disabled={disabled}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/40"
              />
              <span>Có chứng chỉ sư phạm</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.hasHighLanguageCertificate}
                onChange={(event) =>
                  updateForm({ hasHighLanguageCertificate: event.target.checked })
                }
                disabled={disabled}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/40"
              />
              <span>Có chứng chỉ ngoại ngữ cao cấp</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.meetsMinimumGateOnly}
                onChange={(event) =>
                  updateForm({ meetsMinimumGateOnly: event.target.checked })
                }
                disabled={disabled}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/40"
              />
              <span>Chỉ đạt ngưỡng tối thiểu</span>
            </label>
          </fieldset>

          <label className="block" htmlFor={`${fieldId}-note`}>
            <span className="mb-1 block text-xs font-medium text-gray-600">
              Ghi chú xác minh (tối đa 1000 ký tự)
            </span>
            <textarea
              id={`${fieldId}-note`}
              rows={3}
              maxLength={1000}
              value={form.note}
              onChange={(event) => updateForm({ note: event.target.value })}
              disabled={disabled}
              placeholder="Ghi chú nội bộ về hồ sơ xác minh..."
              className="w-full resize-y rounded-xl border border-gray-200 bg-white p-3 text-sm leading-relaxed text-gray-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />
            <span className="mt-1 block text-right text-xs text-gray-400">
              {form.note.length}/1000
            </span>
          </label>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <p className="whitespace-pre-line text-xs text-rose-700">{submitError}</p>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="submit"
              disabled={disabled}
              className={`${BTN_BASE} bg-primary text-white shadow-sm hover:bg-primary-dark sm:w-auto`}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? "Đang lưu..." : "Lưu xác minh trình độ"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
