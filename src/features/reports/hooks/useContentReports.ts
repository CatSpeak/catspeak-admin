import { useState, useEffect, useCallback, useRef } from "react";
import {
  getContentReports,
  getContentReportStats,
  dismissContentReport,
  resolveContentReport,
  type AdminContentReportDto,
  type ContentReportStatisticsDto,
  type ContentReportTargetType,
  type ContentReportStatus,
  type ContentReportSeverity,
  type ContentReportResolutionAction,
} from "../api/contentReports";
import { useToastStore } from "../../../stores/toastStore";
import { getApiErrorMessage } from "../../../lib/axios";
import { useLanguage } from "../../../stores/languageStore";

const DEBOUNCE_MS = 300;

export function useContentReports() {
  const { t } = useLanguage();
  const addToast = useToastStore((s) => s.addToast);

  const [reports, setReports] = useState<AdminContentReportDto[]>([]);
  const [stats, setStats] = useState<ContentReportStatisticsDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [targetTypeFilter, setTargetTypeFilter] = useState<
    ContentReportTargetType | "All"
  >("All");
  const [statusFilter, setStatusFilter] = useState<
    ContentReportStatus | "All"
  >("All");
  const [severityFilter, setSeverityFilter] = useState<
    ContentReportSeverity | "All"
  >("All");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
      setPage(1);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const handleTargetTypeChange = useCallback(
    (next: ContentReportTargetType | "All") => {
      setTargetTypeFilter(next);
      setPage(1);
    },
    [],
  );

  const handleStatusChange = useCallback(
    (next: ContentReportStatus | "All") => {
      setStatusFilter(next);
      setPage(1);
    },
    [],
  );

  const handleSeverityChange = useCallback(
    (next: ContentReportSeverity | "All") => {
      setSeverityFilter(next);
      setPage(1);
    },
    [],
  );

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await getContentReportStats();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch content report statistics:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchReports = useCallback(async () => {
    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;
    setLoading(true);
    setError(null);

    try {
      const response = await getContentReports({
        TargetType: targetTypeFilter,
        Status: statusFilter,
        Severity: severityFilter,
        SearchKeyword: debouncedSearch.trim() || undefined,
        Page: page,
        PageSize: pageSize,
      });

      if (reqId !== requestIdRef.current) return;

      const list = response.data ?? [];
      const total = response.total_records ?? list.length;
      const computedPages = Math.max(
        1,
        response.additionalData?.totalPages ?? Math.ceil(total / pageSize),
      );

      setReports(list);
      setTotalRecords(total);
      setTotalPages(computedPages);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      console.error("Failed to fetch content reports:", err);
      setError(
        getApiErrorMessage(err, t.reports.contentReports.failedLoadReports),
      );
      setReports([]);
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    targetTypeFilter,
    statusFilter,
    severityFilter,
    debouncedSearch,
    page,
    pageSize,
    t.reports.contentReports.failedLoadReports,
  ]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleDismiss = useCallback(
    async (
      reportId: number,
      restoreHiddenContent = true,
      note?: string,
    ): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        await dismissContentReport(reportId, restoreHiddenContent, note);
        addToast("success", t.reports.contentReports.dismissSuccess);
        await Promise.all([fetchReports(), fetchStats()]);
        return true;
      } catch (err) {
        console.error("Failed to dismiss content report:", err);
        addToast(
          "error",
          getApiErrorMessage(err, t.reports.contentReports.dismissFailed),
        );
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      addToast,
      fetchReports,
      fetchStats,
      t.reports.contentReports.dismissFailed,
      t.reports.contentReports.dismissSuccess,
    ],
  );

  const handleResolve = useCallback(
    async (
      reportId: number,
      action: ContentReportResolutionAction,
      reason?: string,
    ): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        await resolveContentReport(reportId, {
          action,
          reason: reason?.trim() || undefined,
        });
        addToast("success", t.reports.contentReports.resolveSuccess);
        await Promise.all([fetchReports(), fetchStats()]);
        return true;
      } catch (err) {
        console.error("Failed to resolve content report:", err);
        addToast(
          "error",
          getApiErrorMessage(err, t.reports.contentReports.resolveFailed),
        );
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      addToast,
      fetchReports,
      fetchStats,
      t.reports.contentReports.resolveFailed,
      t.reports.contentReports.resolveSuccess,
    ],
  );

  return {
    reports,
    stats,
    loading,
    statsLoading,
    error,
    targetTypeFilter,
    setTargetTypeFilter: handleTargetTypeChange,
    statusFilter,
    setStatusFilter: handleStatusChange,
    severityFilter,
    setSeverityFilter: handleSeverityChange,
    searchKeyword,
    setSearchKeyword,
    page,
    setPage,
    pageSize,
    totalRecords,
    totalPages,
    isSubmitting,
    refetch: () => Promise.all([fetchReports(), fetchStats()]),
    handleDismiss,
    handleResolve,
  };
}
