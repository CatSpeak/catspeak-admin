import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Globe,
  Layers,
  Mail,
  MessageSquare,
  Newspaper,
  Search,
  ShieldAlert,
} from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import Card from "../../../components/ui/Card";
import { useLanguage } from "../../../stores/languageStore";
import { useContentReports } from "../hooks/useContentReports";
import ContentReportsSummaryCards from "../components/ContentReportsSummaryCards";
import ContentReportsTable from "../components/ContentReportsTable";
import ContentReportDetailModal from "../components/ContentReportDetailModal";
import type {
  AdminContentReportDto,
  ContentReportSeverity,
  ContentReportStatus,
  ContentReportTargetType,
} from "../api/contentReports";

export default function HandleReportsPage() {
  const { t } = useLanguage();
  const loc = t.reports.contentReports;
  const {
    reports,
    stats,
    loading,
    statsLoading,
    error,
    targetTypeFilter,
    setTargetTypeFilter,
    statusFilter,
    setStatusFilter,
    severityFilter,
    setSeverityFilter,
    searchKeyword,
    setSearchKeyword,
    page,
    setPage,
    totalRecords,
    totalPages,
    isSubmitting,
    handleDismiss,
    handleResolve,
  } = useContentReports();

  const [selectedReport, setSelectedReport] =
    useState<AdminContentReportDto | null>(null);

  const typeTabs: Array<{
    key: ContentReportTargetType | "All";
    label: string;
    icon: React.ReactNode;
    pendingCount?: number;
  }> = [
    {
      key: "All",
      label: loc.allTypes,
      icon: <Layers className="w-4 h-4" />,
      pendingCount: stats?.totalPending,
    },
    {
      key: "Reel",
      label: loc.typeReel,
      icon: <Film className="w-4 h-4" />,
      pendingCount: stats?.reelPending,
    },
    {
      key: "Letter",
      label: loc.typeLetter,
      icon: <Mail className="w-4 h-4" />,
      pendingCount: stats?.letterPending,
    },
    {
      key: "News",
      label: loc.typeNews,
      icon: <Newspaper className="w-4 h-4" />,
      pendingCount: stats?.newsPending,
    },
    {
      key: "GlobalNews",
      label: loc.typeGlobalNews,
      icon: <Globe className="w-4 h-4" />,
      pendingCount: stats?.globalNewsPending,
    },
    {
      key: "Comment",
      label: loc.typeComment,
      icon: <MessageSquare className="w-4 h-4" />,
      pendingCount: stats?.commentPending,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <PageHeader
        icon={<ShieldAlert />}
        title={loc.title}
        desc={loc.desc}
      />

      <ContentReportsSummaryCards stats={stats} loading={statsLoading} />

      {/* Content-Type Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {typeTabs.map((tab) => {
          const isActive = targetTypeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTargetTypeFilter(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isActive
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.pendingCount === "number" && tab.pendingCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {tab.pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filters & Search Bar */}
      <div className="w-full bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between w-full">
          <div className="relative flex-1 max-w-md w-full">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder={loc.searchPlaceholder}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-200 rounded-lg placeholder-gray-400 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all duration-200 shadow-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <select
                value={severityFilter}
                onChange={(e) =>
                  setSeverityFilter(
                    e.target.value as ContentReportSeverity | "All",
                  )
                }
                className="w-full sm:w-auto appearance-none pl-3 pr-8 py-1.5 text-sm font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
              >
                <option value="All">{loc.allSeverities}</option>
                <option value="High">{loc.severityHigh}</option>
                <option value="Medium">{loc.severityMedium}</option>
                <option value="Low">{loc.severityLow}</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400">
                <ChevronDown size={16} />
              </div>
            </div>

            <div className="relative w-full sm:w-auto">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as ContentReportStatus | "All")
                }
                className="w-full sm:w-auto appearance-none pl-3 pr-8 py-1.5 text-sm font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
              >
                <option value="All">{loc.allStatuses}</option>
                <option value="Pending">{loc.statusPending}</option>
                <option value="Approved">{loc.statusApproved}</option>
                <option value="Dismissed">{loc.statusDismissed}</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400">
                <ChevronDown size={16} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 border border-red-200 bg-red-50/60 rounded-lg text-sm text-red-600">
          {error}
        </Card>
      )}

      <Card noPadding className="overflow-hidden">
        <ContentReportsTable
          reports={reports}
          loading={loading}
          onRowClick={setSelectedReport}
        />
      </Card>

      {totalRecords > 0 && (
        <nav
          aria-label={`${loc.title} ${t.pagination.pagination}`}
          className="flex flex-col sm:flex-row items-center justify-between px-2 py-2 gap-4"
        >
          <span className="text-sm text-gray-500 font-normal">
            {t.common.total}{" "}
            <span className="font-semibold text-gray-900">{totalRecords}</span>{" "}
            {loc.reportUnit}
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label={t.pagination.previousPage}
                className="p-2 rounded-lg transition-all text-gray-700 hover:bg-gray-50 border border-transparent hover:border-gray-100 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-sm text-gray-600 font-medium px-2">
                {t.pagination.page} {page} {t.common.of} {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label={t.pagination.nextPage}
                className="p-2 rounded-lg transition-all text-gray-700 hover:bg-gray-50 border border-transparent hover:border-gray-100 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </nav>
      )}

      {selectedReport && (
        <ContentReportDetailModal
          report={selectedReport}
          isSubmitting={isSubmitting}
          onClose={() => setSelectedReport(null)}
          onDismiss={handleDismiss}
          onResolve={handleResolve}
        />
      )}
    </div>
  );
}
