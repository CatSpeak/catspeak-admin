import { AlertTriangle, CheckCircle2, Layers, ShieldAlert } from "lucide-react";
import type { ContentReportStatisticsDto } from "../api/contentReports";
import SummaryCard from "../../../components/ui/SummaryCard";
import { useLanguage } from "../../../stores/languageStore";

interface ContentReportsSummaryCardsProps {
  stats: ContentReportStatisticsDto | null;
  loading?: boolean;
}

export default function ContentReportsSummaryCards({
  stats,
  loading = false,
}: ContentReportsSummaryCardsProps) {
  const { t } = useLanguage();
  const loc = t.reports.contentReports;

  const breakdownSubtitle = stats
    ? `Reels: ${stats.reelPending} · Letter: ${stats.letterPending} · News: ${stats.newsPending} · Global: ${stats.globalNewsPending} · Comments: ${stats.commentPending}`
    : undefined;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <SummaryCard
        icon={<ShieldAlert size={20} />}
        label={loc.pendingTotal}
        value={(stats?.totalPending ?? 0).toLocaleString()}
        loading={loading}
        iconClassName="text-rose-600"
        iconContainerClassName="bg-rose-50"
        className="border-rose-100"
      />
      <SummaryCard
        icon={<AlertTriangle size={20} />}
        label={loc.highPending}
        value={(stats?.highSeverityPending ?? 0).toLocaleString()}
        loading={loading}
        iconClassName="text-amber-600"
        iconContainerClassName="bg-amber-50"
        className="border-amber-100"
      />
      <SummaryCard
        icon={<CheckCircle2 size={20} />}
        label={loc.resolvedTotal}
        value={(stats?.resolvedCount ?? 0).toLocaleString()}
        loading={loading}
        iconClassName="text-emerald-600"
        iconContainerClassName="bg-emerald-50"
        className="border-emerald-100"
      />
      <SummaryCard
        icon={<Layers size={20} />}
        label={loc.breakdownTitle}
        value={
          stats
            ? (
                stats.reelPending +
                stats.letterPending +
                stats.newsPending +
                stats.globalNewsPending +
                stats.commentPending
              ).toLocaleString()
            : "0"
        }
        subtitle={breakdownSubtitle}
        loading={loading}
        iconClassName="text-blue-600"
        iconContainerClassName="bg-blue-50"
        className="border-blue-100"
      />
    </div>
  );
}
