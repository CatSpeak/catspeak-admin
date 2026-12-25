import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import Button from "../../../components/ui/Button";
import { getApiErrorMessage } from "../../../lib/axios";
import { useLanguage } from "../../../stores/languageStore";
import {
  getTrendPipelineStatus,
  triggerTrendPipeline,
  type TrendPipelineState,
  type TrendPipelineStatus,
} from "../api/trendReview";
import { sanitizePipelineErrorSummary } from "../utils/trendReviewHelpers";

const PIPELINE_POLL_INTERVAL_MS = 2500;

const COMMUNITY_OPTIONS = [
  "All",
  "Vietnamese",
  "English",
  "Chinese",
  "Japanese",
] as const;

interface TrendPipelinePanelProps {
  onPipelineFinished: () => void | Promise<void>;
}

export default function TrendPipelinePanel({
  onPipelineFinished,
}: TrendPipelinePanelProps) {
  const { t } = useLanguage();
  const [selectedCommunity, setSelectedCommunity] = useState<string>("All");
  const [status, setStatus] = useState<TrendPipelineStatus | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [panelNotice, setPanelNotice] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  const prevStateRef = useRef<TrendPipelineState | null>(null);
  const mountedRef = useRef(true);
  const onFinishedRef = useRef(onPipelineFinished);

  useEffect(() => {
    onFinishedRef.current = onPipelineFinished;
  }, [onPipelineFinished]);

  const applyStatusUpdate = useCallback((next: TrendPipelineStatus) => {
    if (!mountedRef.current) return;
    const prevState = prevStateRef.current;
    prevStateRef.current = next.state;
    setStatus(next);

    if (prevState === "Running" && next.state !== "Running") {
      void onFinishedRef.current();
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const latest = await getTrendPipelineStatus();
      applyStatusUpdate(latest);
    } catch {
      // Keep status area quiet if initial status check fails transiently
    }
  }, [applyStatusUpdate]);

  useEffect(() => {
    mountedRef.current = true;
    void fetchStatus();
    return () => {
      mountedRef.current = false;
    };
  }, [fetchStatus]);

  useEffect(() => {
    if (status?.state !== "Running") return;

    let active = true;
    const timerId = window.setInterval(() => {
      if (!active) return;
      void fetchStatus();
    }, PIPELINE_POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(timerId);
    };
  }, [status?.state, fetchStatus]);

  const communityLabel = (code: string) => {
    switch (code) {
      case "All":
        return t.news.communityAll;
      case "Vietnamese":
        return t.news.communityVi;
      case "English":
        return t.news.communityEn;
      case "Chinese":
        return t.news.communityZh;
      case "Japanese":
        return t.news.communityJa;
      default:
        return code;
    }
  };

  const handleRunPipeline = async () => {
    setTriggering(true);
    setPanelNotice(null);
    setPanelError(null);
    try {
      const result = await triggerTrendPipeline(
        selectedCommunity === "All" ? null : selectedCommunity,
      );
      if (result) {
        applyStatusUpdate(result);
      }
      await fetchStatus();
      if (mountedRef.current) {
        setPanelNotice(t.news.pipelineTriggerSuccess);
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        if (mountedRef.current) {
          setPanelNotice(t.news.pipelineAlreadyRunning);
        }
        await fetchStatus();
      } else if (mountedRef.current) {
        setPanelError(getApiErrorMessage(err, t.news.pipelineTriggerFailed));
      }
    } finally {
      if (mountedRef.current) {
        setTriggering(false);
      }
    }
  };

  const isRunning = status?.state === "Running";
  const lastRunRaw =
    status?.completedAtUtc || status?.lastRunAtUtc || status?.startedAtUtc;
  const lastRunDisplay = lastRunRaw
    ? new Date(lastRunRaw).toLocaleString()
    : t.news.pipelineNeverRun;
  const sanitizedError = sanitizePipelineErrorSummary(status?.errorSummary);

  const renderStateBadge = (state: TrendPipelineState) => {
    switch (state) {
      case "Running":
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            {t.news.pipelineStateRunning}
          </span>
        );
      case "Completed":
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            {t.news.pipelineStateCompleted}
          </span>
        );
      case "Failed":
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">
            <XCircle className="h-3.5 w-3.5 shrink-0" />
            {t.news.pipelineStateFailed}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-gray-200 bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {t.news.pipelineStateIdle}
          </span>
        );
    }
  };

  return (
    <section
      aria-label={t.news.pipelineTitle}
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-gray-900 whitespace-nowrap shrink-0">
              {t.news.pipelineTitle}
            </h2>
            {status && renderStateBadge(status.state)}
          </div>
          <p className="text-xs text-gray-500">
            {t.news.pipelineLastRun}:{" "}
            <span className="font-medium text-gray-700">{lastRunDisplay}</span>
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end lg:shrink-0">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="trend-pipeline-community"
              className="text-xs font-medium text-gray-600"
            >
              {t.news.pipelineCommunityLabel}
            </label>
            <select
              id="trend-pipeline-community"
              value={selectedCommunity}
              onChange={(e) => setSelectedCommunity(e.target.value)}
              disabled={triggering || isRunning}
              aria-label={t.news.pipelineCommunityLabel}
              className="min-h-[44px] w-full sm:w-48 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-gray-50"
            >
              {COMMUNITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {communityLabel(opt)}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={triggering}
            disabled={triggering || isRunning}
            onClick={() => void handleRunPipeline()}
            className="min-h-[44px] w-full sm:w-auto whitespace-nowrap shrink-0"
          >
            <Sparkles className="mr-1.5 h-4 w-4 shrink-0" />
            {triggering ? t.news.pipelineTriggering : t.news.runTrendPipeline}
          </Button>
        </div>
      </div>

      {panelNotice && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800"
        >
          {panelNotice}
        </div>
      )}

      {panelError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 break-words"
        >
          {panelError}
        </div>
      )}

      {sanitizedError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 break-words"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="min-w-0 flex-1">{sanitizedError}</span>
        </div>
      )}

      {status && status.communities.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4 pt-1">
          {status.communities.map((comm) => {
            const commError = sanitizePipelineErrorSummary(comm.errorSummary);
            const hasWarning = Boolean(commError) || comm.imageFailedCount > 0;
            return (
              <div
                key={comm.languageCommunity}
                className={`h-full rounded-lg border px-3 py-2 text-xs space-y-1.5 ${
                  hasWarning
                    ? "border-amber-200 bg-amber-50/40"
                    : "border-gray-200 bg-gray-50/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">
                    {communityLabel(comm.languageCommunity)}
                  </span>
                  {hasWarning && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-600">
                  <span>
                    {t.news.pipelineStatsFetched}:{" "}
                    <strong className="text-gray-900">{comm.fetchedCount}</strong>
                  </span>
                  <span>
                    {t.news.pipelineStatsDiscovered}:{" "}
                    <strong className="text-gray-900">
                      {comm.discoveredCount}
                    </strong>
                  </span>
                  <span>
                    {t.news.pipelineStatsDrafted}:{" "}
                    <strong className="text-gray-900">{comm.draftedCount}</strong>
                  </span>
                  {comm.imageFailedCount > 0 && (
                    <span className="text-amber-800">
                      {t.news.pipelineStatsImageFailed}:{" "}
                      <strong>{comm.imageFailedCount}</strong>
                    </span>
                  )}
                  {comm.skippedCount > 0 && (
                    <span>
                      {t.news.pipelineStatsSkipped}:{" "}
                      <strong className="text-gray-900">{comm.skippedCount}</strong>
                    </span>
                  )}
                  {comm.releasedCount > 0 && (
                    <span>
                      {t.news.pipelineStatsReleased}:{" "}
                      <strong className="text-gray-900">{comm.releasedCount}</strong>
                    </span>
                  )}
                </div>
                {commError && (
                  <p className="text-[11px] text-amber-900 break-words">
                    {commError}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
