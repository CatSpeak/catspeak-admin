import { Film, Globe, Mail, MessageSquare, Newspaper, ShieldAlert } from "lucide-react";
import type { AdminContentReportDto } from "../api/contentReports";
import Badge, { type BadgeType } from "../../../components/ui/Badge";
import { formatDateTime } from "../../../lib/utils";
import { useAuthenticatedMediaUrl } from "../../../lib/authenticatedMedia";
import { useLanguage } from "../../../stores/languageStore";
import { isSafeMediaPreviewUrl } from "../utils/safeMediaUrl";

interface ContentReportsTableProps {
  reports: AdminContentReportDto[];
  loading: boolean;
  onRowClick: (report: AdminContentReportDto) => void;
}

const getTypeBadgeType = (targetType: string): BadgeType => {
  switch (targetType) {
    case "Reel":
      return "Purple";
    case "Letter":
      return "Blue";
    case "News":
      return "Green";
    case "GlobalNews":
      return "Orange";
    case "PostComment":
      return "Blue";
    case "ReelComment":
      return "Purple";
    default:
      return "Gray";
  }
};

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

const getTargetStatusBadgeType = (status?: string | null): BadgeType => {
  switch ((status || "").toLowerCase()) {
    case "public":
    case "active":
      return "Green";
    case "hidden":
    case "warned":
      return "Orange";
    case "blocked":
    case "deleted":
      return "Red";
    default:
      return "Gray";
  }
};

function renderTypeIcon(targetType: string) {
  switch (targetType) {
    case "Reel":
      return <Film className="w-4 h-4" />;
    case "Letter":
      return <Mail className="w-4 h-4" />;
    case "News":
      return <Newspaper className="w-4 h-4" />;
    case "GlobalNews":
      return <Globe className="w-4 h-4" />;
    case "PostComment":
    case "ReelComment":
      return <MessageSquare className="w-4 h-4" />;
    default:
      return <ShieldAlert className="w-4 h-4" />;
  }
}

interface ReportCoverThumbnailProps {
  coverUrl: string | null;
  alt: string;
  targetType: string;
}

function ReportCoverThumbnail({
  coverUrl,
  alt,
  targetType,
}: ReportCoverThumbnailProps) {
  const { url: resolvedCover } = useAuthenticatedMediaUrl(coverUrl);
  if (resolvedCover) {
    return (
      <img
        src={resolvedCover}
        alt={alt}
        className="w-10 h-10 rounded-lg object-cover shrink-0 border border-gray-200 bg-gray-100"
      />
    );
  }
  return (
    <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 text-gray-400">
      {renderTypeIcon(targetType)}
    </div>
  );
}

export default function ContentReportsTable({
  reports,
  loading,
  onRowClick,
}: ContentReportsTableProps) {
  const { t } = useLanguage();
  const loc = t.reports.contentReports;

  const getTypeLabel = (targetType: string) => {
    switch (targetType) {
      case "Reel":
        return loc.typeReel;
      case "Letter":
        return loc.typeLetter;
      case "News":
        return loc.typeNews;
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

  const getStatusLabel = (status: string) => {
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

  if (loading && reports.length === 0) {
    return (
      <div className="bg-white rounded-xl p-4 space-y-4 animate-pulse">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center space-x-4 py-3 border-b border-gray-100"
          >
            <div className="h-4 w-10 bg-gray-200 rounded" />
            <div className="h-6 w-24 bg-gray-200 rounded-full" />
            <div className="h-10 w-10 bg-gray-200 rounded-lg" />
            <div className="h-4 flex-1 bg-gray-200 rounded" />
            <div className="h-6 w-20 bg-gray-200 rounded-full" />
            <div className="h-6 w-20 bg-gray-200 rounded-full" />
            <div className="h-4 w-28 bg-gray-200 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white min-h-[36vh] text-center">
        <div className="w-14 h-14 rounded-full bg-rose-50 flex items-center justify-center mb-4 text-rose-500">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h3 className="text-base font-bold text-gray-900 mb-1">
          {loc.noReportsTitle}
        </h3>
        <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
          {loc.noReportsDesc}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full">
        <thead className="bg-primary text-white sticky top-0 z-10">
          <tr>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colId}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colType}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colContent}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colAuthor}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colReporter}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colCategory}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colSeverity}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colStatus}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {loc.colReportedAt}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {reports.map((report) => {
            const safeCover = isSafeMediaPreviewUrl(report.coverUrl)
              ? report.coverUrl!
              : null;

            return (
              <tr
                key={report.reportId}
                onClick={() => onRowClick(report)}
                className="hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3 text-sm font-semibold text-gray-700 whitespace-nowrap">
                  #{report.reportId}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <Badge
                    type={getTypeBadgeType(report.targetType)}
                    icon={renderTypeIcon(report.targetType)}
                    title={getTypeLabel(report.targetType)}
                  />
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-center gap-3">
                    <ReportCoverThumbnail
                      coverUrl={safeCover}
                      alt={
                        report.targetTitle ||
                        `${report.targetType} #${report.targetId}`
                      }
                      targetType={report.targetType}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {(report.targetType === "PostComment" ||
                        report.targetType === "ReelComment"
                          ? report.targetContent || report.targetTitle
                          : report.targetTitle) ||
                          `${report.targetType} #${report.targetId}`}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Badge
                          type={getTargetStatusBadgeType(
                            report.targetExists
                              ? report.targetStatus
                              : "Deleted",
                          )}
                          showDot
                          title={
                            report.targetExists
                              ? report.targetStatus || "Active"
                              : t.reports.statusDeleted
                          }
                        />
                        {report.targetIsAutoHidden && (
                          <Badge type="Red" title={loc.autoHiddenBadge} />
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                  {report.targetAuthorUsername
                    ? `@${report.targetAuthorUsername}`
                    : report.targetType === "News"
                      ? "CatSpeak"
                      : "—"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                  {report.reporterUsername
                    ? `@${report.reporterUsername}`
                    : `#${report.reporterId}`}
                </td>
                <td className="px-4 py-3 text-sm font-medium text-gray-800 whitespace-nowrap">
                  {report.category}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <Badge
                    type={getSeverityBadgeType(report.severity)}
                    showDot
                    title={getSeverityLabel(report.severity)}
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <Badge
                    type={getReportStatusBadgeType(report.status)}
                    showDot
                    title={getStatusLabel(report.status)}
                  />
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap tabular-nums">
                  {formatDateTime(report.createdAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
