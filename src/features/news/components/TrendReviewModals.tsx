import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useLanguage } from "../../../stores/languageStore";
import type { TrendReviewItem } from "../api/trendReview";

interface TrendRejectModalProps {
  target: TrendReviewItem | null;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export function TrendRejectModal({
  target,
  isBusy,
  onClose,
  onConfirm,
}: TrendRejectModalProps) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!target) return;
    cancelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isBusy) {
        setReason("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, isBusy, onClose]);

  const handleClose = () => {
    setReason("");
    onClose();
  };

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trend-reject-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-[fadeIn_150ms_ease-out]"
        onClick={() => {
          if (!isBusy) handleClose();
        }}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 animate-[scaleIn_200ms_ease-out]">
        <div className="space-y-2 text-center">
          <h3
            id="trend-reject-modal-title"
            className="text-lg font-bold text-gray-900"
          >
            {t.news.rejectTrendTitle}
          </h3>
          <p className="text-xs text-gray-500">{t.news.confirmRejectTrend}</p>
          <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-700 line-clamp-2 break-words">
            {target.title}
          </div>
        </div>

        <div className="space-y-1.5 text-left">
          <label
            htmlFor="trend-reject-reason"
            className="block text-xs font-semibold text-gray-700"
          >
            {t.news.rejectReasonLabel}
          </label>
          <textarea
            id="trend-reject-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isBusy}
            placeholder={t.news.rejectReasonPlaceholder}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-gray-50"
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="min-h-[44px] rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm(reason)}
            disabled={isBusy}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.news.confirmRejectBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ApproveWithoutImageModalProps {
  target: TrendReviewItem | null;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ApproveWithoutImageModal({
  target,
  isBusy,
  onClose,
  onConfirm,
}: ApproveWithoutImageModalProps) {
  const { t } = useLanguage();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!target) return;
    cancelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isBusy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, isBusy, onClose]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trend-approve-no-image-title"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-[fadeIn_150ms_ease-out]"
        onClick={() => {
          if (!isBusy) onClose();
        }}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-5 animate-[scaleIn_200ms_ease-out]">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3
            id="trend-approve-no-image-title"
            className="text-lg font-bold text-gray-900"
          >
            {t.news.approveWithoutImageTitle}
          </h3>
          <p className="mt-2 text-sm text-gray-600 leading-relaxed">
            {t.news.approveWithoutImageDesc}
          </p>
          <div className="mt-3 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-700 line-clamp-2 break-words">
            {target.title}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="min-h-[44px] rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={isBusy}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
          >
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.news.approveWithoutImageConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
