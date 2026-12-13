import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Film,
  ShieldAlert,
  Trash2,
  User,
  X,
} from "lucide-react";
import type {
  AdminReelReportDto,
  ReelReportResolutionAction,
} from "../types";
import Badge, { type BadgeType } from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { formatDateTime } from "../../../lib/utils";
import { useLanguage } from "../../../stores/languageStore";
import { isSafeMediaPreviewUrl } from "../utils/safeMediaUrl";

interface ReelReportDetailModalProps {
  report: AdminReelReportDto;
  isSubmitting: boolean;
  onClose: () => void;
  onDismiss: (reportId: number, restoreHiddenReel: boolean) => Promise<boolean>;
  onResolve: (
    reportId: number,
    action: ReelReportResolutionAction,
    reason?: string,
  ) => Promise<boolean>;
}

const getSeverityBadgeType = (severity: string): BadgeType => {
  switch (severity.toLowerCase()) {
    case "high":
      return "Red";
    case "medium":
      return "Orange";
    default:
      return "Gray";
  }
};

const getReportStatusBadgeType = (status: string): BadgeType => {
  switch (status.toLowerCase()) {
    case "pending":
      return "Yellow";
    case "approved":
      return "Green";
    default:
      return "Gray";
  }
};

export default function ReelReportDetailModal({
  report,
  isSubmitting,
  onClose,
  onDismiss,
  onResolve,
}: ReelReportDetailModalProps) {
  const { t } = useLanguage();
  const [reason, setReason] = useState(report.reelBlockReason || "");
  const [restoreHiddenReel, setRestoreHiddenReel] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const safeVideoUrl = isSafeMediaPreviewUrl(report.reelVideoUrl)
    ? report.reelVideoUrl!
    : null;
  const safeCoverUrl = isSafeMediaPreviewUrl(report.reelCoverUrl)
    ? report.reelCoverUrl!
    : undefined;
  const hasReel = Boolean(report.reelTitle || report.reelVideoUrl);

  const handleActionWithReason = async (action: "Warn" | "Block") => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError(t.reels.reasonRequired);
      return;
    }
    setValidationError(null);
    const ok = await onResolve(report.reportId, action, trimmed);
    if (ok) onClose();
  };

  const handleDismiss = async () => {
    setValidationError(null);
    const ok = await onDismiss(report.reportId, restoreHiddenReel);
    if (ok) onClose();
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setValidationError(null);
    const ok = await onResolve(report.reportId, "Delete");
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fadeIn"
        onClick={() => !isSubmitting && onClose()}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-gray-100 animate-[scaleIn_200ms_ease-out]">
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-white border-b border-gray-100 rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {t.reels.reportDetails} #{report.reportId}
              </h3>
              <p className="text-xs text-gray-500">
                Reel #{report.reelId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label={t.common.close || "Close"}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Video Preview */}
          <div className="lg:col-span-5">
            <div className="relative aspect-[9/16] max-h-[440px] w-full bg-black rounded-2xl overflow-hidden border border-gray-200 flex items-center justify-center">
              {safeVideoUrl ? (
                <video
                  src={safeVideoUrl}
                  poster={safeCoverUrl}
                  controls
                  preload="metadata"
                  className="w-full h-full object-contain"
                >
                  <track kind="captions" src="" label="Captions" />
                </video>
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-6 text-gray-400">
                  <Film className="w-9 h-9 mb-2 opacity-60" />
                  <p className="text-xs font-medium">
                    {t.reels.deletedOrMissingReel}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Details & Moderation Form */}
          <div className="lg:col-span-7 space-y-5">
            {/* Badges row */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                type={getSeverityBadgeType(report.severity)}
                showDot
                title={`${t.reels.severity}: ${report.severity}`}
              />
              <Badge
                type={getReportStatusBadgeType(report.status)}
                showDot
                title={`${t.reels.reportStatus}: ${report.status}`}
              />
              {report.reelStatus && (
                <Badge
                  type={
                    report.reelStatus === "Blocked"
                      ? "Red"
                      : report.reelStatus === "Hidden" ||
                          report.reelStatus === "Warned"
                        ? "Orange"
                        : "Green"
                  }
                  showDot
                  title={`${t.reels.reelStatus}: ${report.reelStatus}`}
                />
              )}
            </div>

            {/* Reel Summary */}
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
              <h4 className="text-sm font-bold text-gray-900">
                {report.reelTitle || t.reels.untitledReel}
              </h4>
              {report.reelDescription && (
                <p className="text-xs text-gray-600 whitespace-pre-line">
                  {report.reelDescription}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  {t.reels.author}:{" "}
                  <strong className="text-gray-700">
                    {report.reelAuthorUsername
                      ? `@${report.reelAuthorUsername}`
                      : "CatSpeak"}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDateTime(report.createdAt)}
                </span>
              </div>
              {report.reelBlockReason && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                  <strong>{t.reels.reason}:</strong> {report.reelBlockReason}
                </p>
              )}
            </div>

            {/* Report Info */}
            <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-gray-600">
                  {t.reels.reporter}:{" "}
                  <strong className="text-gray-900">
                    {report.reporterUsername
                      ? `@${report.reporterUsername}`
                      : `#${report.reporterId}`}
                  </strong>
                </span>
                <span className="font-semibold text-rose-700">
                  {t.reels.category}: {report.category}
                </span>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  {t.reels.reportDescription}
                </p>
                <p className="text-sm text-gray-800 whitespace-pre-line">
                  {report.description?.trim()
                    ? report.description
                    : t.reels.noReportDescription}
                </p>
              </div>
            </div>

            {/* Restore auto-hidden checkbox */}
            {report.reelStatus === "Hidden" && (
              <label className="flex items-center gap-2.5 text-xs font-medium text-gray-700 bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={restoreHiddenReel}
                  onChange={(e) => setRestoreHiddenReel(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary/20"
                />
                <span>{t.reels.restoreHiddenReelLabel}</span>
              </label>
            )}

            {/* Moderation Reason */}
            <div className="space-y-1.5">
              <label
                htmlFor="reel-report-reason"
                className="block text-xs font-bold uppercase tracking-wider text-gray-500"
              >
                {t.reels.reason}
              </label>
              <textarea
                id="reel-report-reason"
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={t.reels.moderationReasonPlaceholder}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all"
              />
              {validationError && (
                <p className="text-xs text-red-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validationError}</span>
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-gray-100">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDismiss}
                disabled={isSubmitting}
                isLoading={isSubmitting}
              >
                {t.reels.dismissReport}
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleActionWithReason("Warn")}
                  disabled={isSubmitting || !hasReel}
                  className="bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
                >
                  {t.reels.actionWarnReel}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleActionWithReason("Block")}
                  disabled={isSubmitting || !hasReel}
                >
                  {t.reels.actionBlockReel}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isSubmitting || !hasReel}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  {confirmDelete
                    ? t.reels.confirmDeleteReportedReel
                    : t.reels.actionDeleteReel}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
