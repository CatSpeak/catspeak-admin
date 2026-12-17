import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Film,
  Globe,
  Mail,
  MessageSquare,
  ShieldAlert,
  Trash2,
  User,
  X,
} from "lucide-react";
import type {
  AdminContentReportDto,
  ContentReportResolutionAction,
} from "../api/contentReports";
import Badge, { type BadgeType } from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { formatDateTime } from "../../../lib/utils";
import { useAuthenticatedMediaUrl } from "../../../lib/authenticatedMedia";
import { useLanguage } from "../../../stores/languageStore";
import { isSafeMediaPreviewUrl } from "../utils/safeMediaUrl";

interface ContentReportDetailModalProps {
  report: AdminContentReportDto;
  isSubmitting: boolean;
  onClose: () => void;
  onDismiss: (
    reportId: number,
    restoreHiddenContent: boolean,
    note?: string,
  ) => Promise<boolean>;
  onResolve: (
    reportId: number,
    action: ContentReportResolutionAction,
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

export default function ContentReportDetailModal({
  report,
  isSubmitting,
  onClose,
  onDismiss,
  onResolve,
}: ContentReportDetailModalProps) {
  const { t } = useLanguage();
  const loc = t.reports.contentReports;

  const [reason, setReason] = useState(
    report.adminNote || report.targetBlockReason || "",
  );
  const [restoreHiddenContent, setRestoreHiddenContent] = useState(true);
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

  const safeVideoUrl = isSafeMediaPreviewUrl(report.videoUrl)
    ? report.videoUrl!
    : null;
  const safeCoverUrl = isSafeMediaPreviewUrl(report.coverUrl)
    ? report.coverUrl!
    : null;
  const { url: resolvedVideoUrl } = useAuthenticatedMediaUrl(safeVideoUrl);
  const { url: resolvedCoverUrl } = useAuthenticatedMediaUrl(safeCoverUrl);

  const getTypeLabel = (targetType: string) => {
    switch (targetType) {
      case "Reel":
        return loc.typeReel;
      case "Letter":
        return loc.typeLetter;
      case "GlobalNews":
        return loc.typeGlobalNews;
      case "PostComment":
        return loc.typePostComment;
      case "ReelComment":
        return loc.typeReelComment;
      default:
        return targetType;
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "high":
        return loc.severityHigh;
      case "medium":
        return loc.severityMedium;
      case "low":
        return loc.severityLow;
      default:
        return severity;
    }
  };

  const getReportStatusLabel = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return loc.statusPending;
      case "approved":
        return loc.statusApproved;
      case "dismissed":
        return loc.statusDismissed;
      default:
        return status;
    }
  };

  const getTargetStatusPresentation = (): {
    type: BadgeType;
    label: string;
  } => {
    if (!report.targetExists) {
      return { type: "Red", label: t.reports.statusDeleted };
    }
    if (report.targetIsAutoHidden) {
      return { type: "Orange", label: loc.autoHiddenBadge };
    }
    switch ((report.targetStatus || "Active").toLowerCase()) {
      case "blocked":
        return { type: "Red", label: loc.targetStatusBlocked };
      case "deleted":
        return { type: "Red", label: t.reports.statusDeleted };
      case "hidden":
        return { type: "Orange", label: loc.targetStatusHidden };
      case "warned":
        return { type: "Orange", label: loc.targetStatusWarned };
      case "active":
      case "public":
      default:
        return { type: "Green", label: loc.targetStatusActive };
    }
  };

  const targetBadge = getTargetStatusPresentation();

  const handleActionWithReason = async (action: "Warn" | "Block") => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError(loc.reasonRequired);
      return;
    }
    setValidationError(null);
    const ok = await onResolve(report.reportId, action, trimmed);
    if (ok) onClose();
  };

  const handleDismiss = async () => {
    setValidationError(null);
    const ok = await onDismiss(
      report.reportId,
      restoreHiddenContent,
      reason.trim() || undefined,
    );
    if (ok) onClose();
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setValidationError(null);
    const ok = await onResolve(report.reportId, "Delete", reason.trim() || undefined);
    if (ok) onClose();
  };

  const renderPreviewPanel = () => {
    if (!report.targetExists) {
      return (
        <div className="aspect-video w-full bg-gray-100 rounded-2xl border border-gray-200 flex flex-col items-center justify-center p-6 text-center text-gray-500">
          <ShieldAlert className="w-9 h-9 mb-2 opacity-60" />
          <p className="text-xs font-medium">{loc.targetMissing}</p>
        </div>
      );
    }

    if (
      report.targetType === "PostComment" ||
      report.targetType === "ReelComment"
    ) {
      const commentTypeLabel =
        report.targetType === "ReelComment"
          ? loc.typeReelComment
          : loc.typePostComment;

      return (
        <div className="rounded-2xl bg-gradient-to-br from-slate-50 via-white to-indigo-50 border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-indigo-700 text-xs font-bold uppercase tracking-wider">
            <MessageSquare className="w-4 h-4" />
            <span>{commentTypeLabel}</span>
          </div>
          <p className="text-sm text-gray-900 whitespace-pre-line leading-relaxed bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs">
            {report.targetContent || report.targetTitle || "—"}
          </p>
          {(report.targetTitle || report.parentTargetId || report.postSlug) && (
            <div className="pt-2 border-t border-slate-200/80 text-xs text-gray-500 space-y-1">
              <p className="font-semibold text-gray-700">
                {loc.parentContentLabel}:{" "}
                <span className="font-normal text-gray-600">
                  {report.targetTitle || "—"}
                  {report.parentTargetId ? ` (#${report.parentTargetId})` : ""}
                </span>
              </p>
              {report.postSlug && (
                <p className="text-[11px] text-gray-400">
                  {loc.openPostHint}: <code>{report.postSlug}</code>
                </p>
              )}
            </div>
          )}
        </div>
      );
    }

    if (report.targetType === "Reel" || safeVideoUrl) {
      return (
        <div className="relative aspect-[9/16] max-h-[440px] w-full bg-black rounded-2xl overflow-hidden border border-gray-200 flex items-center justify-center">
          {safeVideoUrl ? (
            resolvedVideoUrl ? (
              <video
                src={resolvedVideoUrl}
                poster={resolvedCoverUrl || undefined}
                controls
                preload="metadata"
                className="w-full h-full object-contain"
              >
                <track kind="captions" src="" label="Captions" />
              </video>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <Film className="w-9 h-9 mb-2 opacity-60 animate-pulse" />
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 text-gray-400">
              <Film className="w-9 h-9 mb-2 opacity-60" />
              <p className="text-xs font-medium">{loc.targetMissing}</p>
            </div>
          )}
        </div>
      );
    }

    if (report.targetType === "Letter") {
      return (
        <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-blue-100 p-5 space-y-3">
          <div className="flex items-center gap-2 text-blue-700 text-xs font-bold uppercase tracking-wider">
            <Mail className="w-4 h-4" />
            <span>{loc.typeLetter}</span>
          </div>
          <p className="text-sm text-gray-800 whitespace-pre-line leading-relaxed">
            {report.targetContent || report.targetTitle || "—"}
          </p>
          {report.storyExpiresAt && (
            <p className="text-xs text-gray-500 pt-2 border-t border-blue-100">
              {t.reports.expiresAt}: {formatDateTime(report.storyExpiresAt)}
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="rounded-2xl bg-gray-50 border border-gray-200 overflow-hidden space-y-3">
        {resolvedCoverUrl ? (
          <img
            src={resolvedCoverUrl}
            alt={report.targetTitle || "Post media"}
            className="w-full max-h-[260px] object-cover bg-gray-100"
          />
        ) : (
          <div className="h-32 bg-gray-100 flex items-center justify-center text-gray-400">
            <Globe className="w-8 h-8" />
          </div>
        )}
        <div className="p-4 space-y-2">
          <h4 className="text-sm font-bold text-gray-900">
            {report.targetTitle || "—"}
          </h4>
          {report.targetContent && (
            <p className="text-xs text-gray-600 whitespace-pre-line line-clamp-6">
              {report.targetContent}
            </p>
          )}
          {report.postSlug && (
            <p className="text-[11px] text-gray-400 pt-1">
              {loc.openPostHint}: <code>{report.postSlug}</code>
            </p>
          )}
        </div>
      </div>
    );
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
                {loc.detailTitle} #{report.reportId}
              </h3>
              <p className="text-xs text-gray-500">
                {getTypeLabel(report.targetType)} #{report.targetId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge
              type={getReportStatusBadgeType(report.status)}
              showDot
              title={getReportStatusLabel(report.status)}
            />
            <button
              type="button"
              onClick={() => !isSubmitting && onClose()}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              aria-label={t.common.close || "Close"}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">{renderPreviewPanel()}</div>

          <div className="lg:col-span-7 space-y-5">
            {/* Target Summary */}
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h4 className="text-sm font-bold text-gray-900 min-w-0">
                  {report.targetTitle ||
                    `${getTypeLabel(report.targetType)} #${report.targetId}`}
                </h4>
                <Badge
                  type={targetBadge.type}
                  showDot
                  title={targetBadge.label}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  {loc.colAuthor}:{" "}
                  <strong className="text-gray-700">
                    {report.targetAuthorUsername
                      ? `@${report.targetAuthorUsername}`
                      : "—"}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDateTime(report.createdAt)}
                </span>
              </div>
              {report.targetBlockReason && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                  <strong>{loc.reasonLabel}:</strong> {report.targetBlockReason}
                </p>
              )}
            </div>

            {/* Report Info */}
            <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-gray-600">
                    {loc.colReporter}:{" "}
                    <strong className="text-gray-900">
                      {report.reporterUsername
                        ? `@${report.reporterUsername}`
                        : `#${report.reporterId}`}
                    </strong>
                  </span>
                  <span className="font-semibold text-rose-700">
                    {loc.colCategory}: {report.category}
                  </span>
                </div>
                <Badge
                  type={getSeverityBadgeType(report.severity)}
                  showDot
                  title={`${loc.colSeverity}: ${getSeverityLabel(report.severity)}`}
                />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  {loc.reportDescription}
                </p>
                <p className="text-sm text-gray-800 whitespace-pre-line">
                  {report.description?.trim()
                    ? report.description
                    : loc.noDescription}
                </p>
              </div>
              {report.resolvedByAdminUsername && report.resolvedAt && (
                <p className="text-xs text-gray-500 pt-2 border-t border-rose-100">
                  {loc.resolvedByLabel}:{" "}
                  <strong>@{report.resolvedByAdminUsername}</strong> (
                  {report.resolvedAction}) · {formatDateTime(report.resolvedAt)}
                </p>
              )}
            </div>

            {/* Restore auto-hidden checkbox */}
            {report.targetIsAutoHidden && (
              <label className="flex items-center gap-2.5 text-xs font-medium text-gray-700 bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={restoreHiddenContent}
                  onChange={(e) => setRestoreHiddenContent(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary/20"
                />
                <span>{loc.restoreHiddenLabel}</span>
              </label>
            )}

            {/* Moderation Reason */}
            <div className="space-y-1.5">
              <label
                htmlFor="content-report-reason"
                className="block text-xs font-bold uppercase tracking-wider text-gray-500"
              >
                {loc.reasonLabel}
              </label>
              <textarea
                id="content-report-reason"
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={loc.reasonPlaceholder}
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
                {loc.dismissBtn}
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleActionWithReason("Warn")}
                  disabled={isSubmitting || !report.targetExists}
                  className="bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
                >
                  {loc.warnBtn}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleActionWithReason("Block")}
                  disabled={isSubmitting || !report.targetExists}
                >
                  {loc.blockBtn}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isSubmitting || !report.targetExists}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  {confirmDelete ? loc.confirmDeleteBtn : loc.deleteBtn}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
