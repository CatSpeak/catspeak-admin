import { Film, ShieldAlert } from "lucide-react";
import type { AdminReelReportDto } from "../types";
import Badge, { type BadgeType } from "../../../components/ui/Badge";
import { formatDateTime } from "../../../lib/utils";
import { useLanguage } from "../../../stores/languageStore";
import { isSafeMediaPreviewUrl } from "../utils/safeMediaUrl";

interface ReelReportsTableProps {
  reports: AdminReelReportDto[];
  loading: boolean;
  onRowClick: (report: AdminReelReportDto) => void;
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

const getReelStatusBadgeType = (status?: string | null): BadgeType => {
  switch ((status || "").toLowerCase()) {
    case "public":
      return "Green";
    case "hidden":
    case "warned":
      return "Orange";
    case "blocked":
      return "Red";
    default:
      return "Gray";
  }
};

export default function ReelReportsTable({
  reports,
  loading,
  onRowClick,
}: ReelReportsTableProps) {
  const { t } = useLanguage();

  const getSeverityLabel = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "high":
        return t.reels.severityHigh;
      case "medium":
        return t.reels.severityMedium;
      case "low":
        return t.reels.severityLow;
      default:
        return severity;
    }
  };

  const getReportStatusLabel = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return t.reels.statusPending;
      case "approved":
        return t.reels.statusApproved;
      case "dismissed":
        return t.reels.statusDismissed;
      default:
        return status;
    }
  };

  const getReelStatusLabel = (status?: string | null) => {
    switch ((status || "").toLowerCase()) {
      case "public":
        return t.reels.privacyPublic;
      case "private":
        return t.reels.privacyPrivate;
      case "hidden":
        return t.reels.statusHidden;
      case "warned":
        return t.reels.statusWarned;
      case "blocked":
        return t.reels.statusBlocked;
      default:
        return status || "—";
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
          {t.reels.noReportsFound}
        </h3>
        <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
          {t.reels.noReportsFoundDesc}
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
              {t.reels.id}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              Reel
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.author}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.reporter}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.category}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.severity}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.reportStatus}
            </th>
            <th className="px-4 py-3 text-left text-sm font-bold tracking-wider whitespace-nowrap">
              {t.reels.reportedAt}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {reports.map((report) => {
            const safeCover = isSafeMediaPreviewUrl(report.reelCoverUrl)
              ? report.reelCoverUrl!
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
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-center gap-3">
                    {safeCover ? (
                      <img
                        src={safeCover}
                        alt={report.reelTitle || `Reel #${report.reelId}`}
                        className="w-10 h-12 rounded-lg object-cover shrink-0 border border-gray-200 bg-gray-100"
                      />
                    ) : (
                      <div className="w-10 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 text-gray-400">
                        <Film className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {report.reelTitle || `Reel #${report.reelId}`}
                      </p>
                      <div className="mt-1">
                        <Badge
                          type={getReelStatusBadgeType(report.reelStatus)}
                          showDot
                          title={getReelStatusLabel(report.reelStatus)}
                        />
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                  {report.reelAuthorUsername
                    ? `@${report.reelAuthorUsername}`
                    : "CatSpeak"}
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
                    title={getReportStatusLabel(report.status)}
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
