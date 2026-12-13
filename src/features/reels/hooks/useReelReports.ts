import { useState, useEffect, useCallback, useRef } from "react";
import { getReelReports } from "../api/getReelReports";
import { dismissReelReport } from "../api/dismissReelReport";
import { resolveReelReport } from "../api/resolveReelReport";
import type {
  AdminReelReportDto,
  ReelReportResolutionAction,
  ReelReportSeverity,
  ReelReportStatus,
} from "../types";
import { DEBOUNCE_DELAY_MS } from "../constants";
import { useToastStore } from "../../../stores/toastStore";
import { getApiErrorMessage } from "../../../lib/axios";
import { useLanguage } from "../../../stores/languageStore";

interface UseReelReportsOptions {
  onMutated?: () => void;
}

export function useReelReports(options?: UseReelReportsOptions) {
  const { t } = useLanguage();
  const addToast = useToastStore((s) => s.addToast);
  const onMutated = options?.onMutated;

  const [reports, setReports] = useState<AdminReelReportDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pendingCount, setPendingCount] = useState(0);

  const [searchKeyword, setSearchKeyword] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReelReportStatus | "All">("All");
  const [severityFilter, setSeverityFilter] = useState<ReelReportSeverity | "All">("All");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
      setPage(1);
    }, DEBOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const handleStatusFilterChange = useCallback(
    (next: ReelReportStatus | "All") => {
      setStatusFilter(next);
      setPage(1);
    },
    [],
  );

  const handleSeverityFilterChange = useCallback(
    (next: ReelReportSeverity | "All") => {
      setSeverityFilter(next);
      setPage(1);
    },
    [],
  );

  const fetchReports = useCallback(async () => {
    const currentId = requestIdRef.current + 1;
    requestIdRef.current = currentId;
    setLoading(true);
    setError(null);

    try {
      const response = await getReelReports({
        SearchKeyword: debouncedSearch.trim() || undefined,
        Status: statusFilter,
        Severity: severityFilter,
        Page: page,
        PageSize: pageSize,
      });

      if (currentId !== requestIdRef.current) return;

      const list = response.data ?? [];
      const total = response.total_records ?? list.length;
      const computedPages = Math.max(
        1,
        response.additionalData?.totalPages ?? Math.ceil(total / pageSize),
      );
      const summaryPending = response.additionalData?.summary?.pendingCount;

      setReports(list);
      setTotalRecords(total);
      setTotalPages(computedPages);
      if (typeof summaryPending === "number") {
        setPendingCount(summaryPending);
      }
    } catch (err) {
      if (currentId !== requestIdRef.current) return;
      console.error("Failed to fetch reel reports:", err);
      setError(getApiErrorMessage(err, t.reels.failedLoadReports));
      setReports([]);
    } finally {
      if (currentId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, statusFilter, severityFilter, page, pageSize, t.reels.failedLoadReports]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleDismissReport = useCallback(
    async (reportId: number, restoreHiddenReel = true): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        await dismissReelReport(reportId, restoreHiddenReel);
        addToast("success", t.reels.dismissReportSuccess);
        await fetchReports();
        onMutated?.();
        return true;
      } catch (err) {
        console.error("Failed to dismiss reel report:", err);
        addToast("error", getApiErrorMessage(err, t.reels.dismissReportFailed));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [addToast, fetchReports, onMutated, t.reels.dismissReportFailed, t.reels.dismissReportSuccess],
  );

  const handleResolveReport = useCallback(
    async (
      reportId: number,
      action: ReelReportResolutionAction,
      reason?: string,
    ): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        await resolveReelReport(reportId, {
          action,
          reason: reason?.trim() || undefined,
        });
        addToast("success", t.reels.resolveReportSuccess);
        await fetchReports();
        onMutated?.();
        return true;
      } catch (err) {
        console.error("Failed to resolve reel report:", err);
        addToast("error", getApiErrorMessage(err, t.reels.resolveReportFailed));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [addToast, fetchReports, onMutated, t.reels.resolveReportFailed, t.reels.resolveReportSuccess],
  );

  return {
    reports,
    loading,
    error,
    page,
    setPage,
    pageSize,
    totalRecords,
    totalPages,
    pendingCount,
    searchKeyword,
    setSearchKeyword,
    statusFilter,
    setStatusFilter: handleStatusFilterChange,
    severityFilter,
    setSeverityFilter: handleSeverityFilterChange,
    isSubmitting,
    refetch: fetchReports,
    handleDismissReport,
    handleResolveReport,
  };
}
