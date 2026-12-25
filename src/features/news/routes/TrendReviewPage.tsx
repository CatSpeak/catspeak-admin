import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Newspaper,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { PageHeader } from "../../../components/ui/PageHeader";
import { getApiErrorMessage } from "../../../lib/axios";
import { useLanguage } from "../../../stores/languageStore";
import { PostFormView } from "../components";
import TrendPipelinePanel from "../components/TrendPipelinePanel";
import TrendReviewCard from "../components/TrendReviewCard";
import {
  ApproveWithoutImageModal,
  TrendRejectModal,
} from "../components/TrendReviewModals";
import { getPostById } from "../api/getPostById";
import {
  approveTrendReview,
  getPendingTrendReviews,
  regenerateTrendImage,
  rejectTrendReview,
  type TrendReviewItem,
} from "../api/trendReview";
import { updatePost } from "../api/updatePost";
import type { Post, UpdatePostPayload } from "../types";
import { saveAndMaybeApproveTrendDraft } from "../utils/trendReviewHelpers";

const PAGE_SIZE = 20;
const FILTER_LANGUAGES = [
  "All",
  "Vietnamese",
  "English",
  "Chinese",
  "Japanese",
] as const;

export default function TrendReviewPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState<TrendReviewItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [selectedLang, setSelectedLang] = useState<string>("All");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<number | null>(null);
  const [regeneratingPostId, setRegeneratingPostId] = useState<number | null>(
    null,
  );
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  // Modals state
  const [rejectTarget, setRejectTarget] = useState<TrendReviewItem | null>(
    null,
  );
  const [approveMissingImageTarget, setApproveMissingImageTarget] =
    useState<TrendReviewItem | null>(null);

  // Full PostFormView Edit state
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<number | null>(null);

  const loadQueue = useCallback(
    async (targetPage: number, targetLang: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await getPendingTrendReviews({
          languageCommunity: targetLang === "All" ? undefined : targetLang,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });

        if (
          res.items.length === 0 &&
          targetPage > 1 &&
          res.totalCount > 0
        ) {
          const fallbackPage = Math.max(1, res.totalPages || 1);
          const fallbackRes = await getPendingTrendReviews({
            languageCommunity: targetLang === "All" ? undefined : targetLang,
            page: fallbackPage,
            pageSize: PAGE_SIZE,
          });
          setItems(fallbackRes.items);
          setPage(fallbackRes.page);
          setTotalCount(fallbackRes.totalCount);
          setTotalPages(fallbackRes.totalPages);
          return;
        }

        setItems(res.items);
        setPage(res.page);
        setTotalCount(res.totalCount);
        setTotalPages(res.totalPages);
      } catch (err: unknown) {
        setError(getApiErrorMessage(err, t.news.reviewLoadFailed));
      } finally {
        setLoading(false);
      }
    },
    [t.news.reviewLoadFailed],
  );

  useEffect(() => {
    void loadQueue(page, selectedLang);
  }, [loadQueue, page, selectedLang]);

  const handleSelectLanguage = (lang: string) => {
    if (lang === selectedLang) return;
    setSelectedLang(lang);
    setPage(1);
    setExpandedIds({});
  };

  const allExpanded =
    items.length > 0 && items.every((item) => Boolean(expandedIds[item.postId]));

  const toggleExpand = (postId: number) => {
    setExpandedIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<number, boolean> = {};
      for (const item of items) {
        next[item.postId] = true;
      }
      setExpandedIds(next);
    }
  };

  const executeApprove = async (postId: number) => {
    setActiveAction(postId);
    setError(null);
    setNotice(null);
    try {
      await approveTrendReview(postId);
      setApproveMissingImageTarget(null);
      setNotice(t.news.approveSuccess);
      await loadQueue(page, selectedLang);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewActionFailed));
    } finally {
      setActiveAction(null);
    }
  };

  const handleApproveClick = (item: TrendReviewItem) => {
    if (!item.hasImage) {
      setApproveMissingImageTarget(item);
      setError(null);
      setNotice(null);
      return;
    }
    void executeApprove(item.postId);
  };

  const openRejectModal = (item: TrendReviewItem) => {
    setRejectTarget(item);
    setError(null);
    setNotice(null);
  };

  const handleConfirmReject = async (reason: string) => {
    if (!rejectTarget) return;
    setActiveAction(rejectTarget.postId);
    setError(null);
    setNotice(null);
    try {
      await rejectTrendReview(rejectTarget.postId, reason);
      setRejectTarget(null);
      setNotice(t.news.rejectSuccess);
      await loadQueue(page, selectedLang);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewActionFailed));
    } finally {
      setActiveAction(null);
    }
  };

  const handleRegenerateImage = async (
    postId: number,
    imagePrompt: string,
  ): Promise<boolean> => {
    setRegeneratingPostId(postId);
    setError(null);
    setNotice(null);
    try {
      const res = await regenerateTrendImage(postId, imagePrompt);
      setItems((current) =>
        current.map((entry) => {
          if (entry.postId !== postId) return entry;
          const nextMediaUrls = Array.isArray(res.mediaUrls)
            ? res.mediaUrls
            : res.mediaUrl
              ? [res.mediaUrl]
              : entry.mediaUrls;
          const nextHasImage =
            typeof res.hasImage === "boolean"
              ? res.hasImage
              : nextMediaUrls.length > 0;
          const nextPrompt =
            res.imagePrompt !== undefined
              ? res.imagePrompt
              : imagePrompt.trim() || entry.imagePrompt;
          return {
            ...entry,
            mediaUrls: nextMediaUrls,
            hasImage: nextHasImage,
            imagePrompt: nextPrompt,
          };
        }),
      );
      setNotice(t.news.regenerateImageSuccess);
      return true;
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.regenerateImageFailed));
      return false;
    } finally {
      setRegeneratingPostId(null);
    }
  };

  const handleOpenEdit = async (item: TrendReviewItem) => {
    setLoadingEditId(item.postId);
    setError(null);
    setNotice(null);
    try {
      const response = await getPostById(item.postId);
      setEditingPost(response.data);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewLoadFailed));
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSubmitEdit = async (payload: Omit<UpdatePostPayload, "id">) => {
    if (!editingPost) return;
    const wantsPublic = payload.Privacy === "Public";

    await saveAndMaybeApproveTrendDraft({
      postId: editingPost.postId,
      payload,
      wantsPublic,
      updatePostFn: (_id, nextPayload) => updatePost(nextPayload),
      approveFn: approveTrendReview,
    });

    setNotice(
      wantsPublic ? t.news.updateAndApproveSuccess : t.news.updateTrendSuccess,
    );
    setEditingPost(null);
    await loadQueue(page, selectedLang);
  };

  // Full Edit View reusing PostFormView (same UI as published post edit)
  if (editingPost) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="text-sm text-gray-500">
            <Link
              to="/news"
              className="hover:text-gray-900 hover:underline transition-colors"
            >
              {t.news.title}
            </Link>
            <span className="mx-2">{">"}</span>
            <button
              type="button"
              onClick={() => setEditingPost(null)}
              className="hover:text-gray-900 hover:underline transition-colors min-h-[44px]"
            >
              {t.news.reviewQueueTitle}
            </button>
            <span className="mx-2">{">"}</span>
            <span className="font-medium text-gray-900">{t.common.edit}</span>
          </nav>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditingPost(null)}
            className="min-h-[44px] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="mr-1 h-4 w-4 shrink-0" />
            {t.news.reviewQueueTitle}
          </Button>
        </div>

        <PostFormView
          mode="edit"
          initialPost={editingPost}
          onSubmitEdit={handleSubmitEdit}
        />
      </div>
    );
  }

  const pendingBadgeText = t.news.pendingCountLabel.replace(
    "{count}",
    String(totalCount),
  );
  const safeTotalPages = Math.max(1, totalPages);
  const isActionBusy =
    activeAction !== null ||
    loadingEditId !== null ||
    regeneratingPostId !== null;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<Newspaper />}
        title={t.news.reviewQueueTitle}
        desc={t.news.reviewQueueDesc}
        rightButtons={[
          !loading && (
            <span
              key="pending-badge"
              className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                totalCount > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-green-50 text-green-700 border border-green-200"
              }`}
            >
              {pendingBadgeText}
            </span>
          ),
          <Link
            key="back-news"
            to="/news"
            className="min-h-[44px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            {t.news.backToList}
          </Link>,
        ].filter(Boolean)}
      />

      <TrendPipelinePanel
        onPipelineFinished={() => {
          if (page !== 1) {
            setPage(1);
          } else {
            void loadQueue(1, selectedLang);
          }
        }}
      />

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-green-700 hover:bg-green-100 hover:text-green-900"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <button
            type="button"
            className="min-h-[44px] px-3 font-semibold underline"
            onClick={() => void loadQueue(page, selectedLang)}
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {/* Language Filter Pills + Expand/Collapse */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div
          role="group"
          aria-label={t.news.languageCommunity}
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_LANGUAGES.map((lang) => {
            const active = selectedLang === lang;
            const label =
              lang === "All"
                ? t.news.communityAll
                : t.room?.languages?.[lang] || lang;

            return (
              <button
                key={lang}
                type="button"
                onClick={() => handleSelectLanguage(lang)}
                aria-pressed={active}
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={toggleExpandAll}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            {allExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                {t.news.collapseAll}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                {t.news.expandAll}
              </>
            )}
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
          {t.common.loading}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
          {selectedLang === "All"
            ? t.news.emptyReviewQueue
            : t.news.emptyFilter}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <TrendReviewCard
              key={item.intakeId}
              item={item}
              isExpanded={Boolean(expandedIds[item.postId])}
              isActionBusy={isActionBusy}
              isApprovingOrRejecting={activeAction === item.postId}
              isLoadingEdit={loadingEditId === item.postId}
              isRegeneratingImage={regeneratingPostId === item.postId}
              onToggleExpand={toggleExpand}
              onApprove={handleApproveClick}
              onOpenEdit={(entry) => void handleOpenEdit(entry)}
              onOpenReject={openRejectModal}
              onRegenerateImage={handleRegenerateImage}
            />
          ))}
        </div>
      )}

      {/* Backend-backed Pagination */}
      {totalCount > 0 && (
        <nav
          aria-label={t.news.paginationLabel}
          className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-xs font-medium text-gray-600">
            {t.news.paginationTotal.replace("{total}", String(totalCount))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label={t.news.paginationPrev}
              className="min-h-[44px]"
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              {t.news.paginationPrev}
            </Button>

            <span className="px-2 text-xs font-semibold text-gray-700 tabular-nums">
              {t.news.paginationPageOf
                .replace("{page}", String(page))
                .replace("{totalPages}", String(safeTotalPages))}
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || page >= safeTotalPages}
              onClick={() => setPage((p) => Math.min(safeTotalPages, p + 1))}
              aria-label={t.news.paginationNext}
              className="min-h-[44px]"
            >
              {t.news.paginationNext}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </nav>
      )}

      <TrendRejectModal
        key={rejectTarget?.postId ?? "closed"}
        target={rejectTarget}
        isBusy={activeAction !== null}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
      />

      <ApproveWithoutImageModal
        target={approveMissingImageTarget}
        isBusy={activeAction !== null}
        onClose={() => setApproveMissingImageTarget(null)}
        onConfirm={() => {
          if (!approveMissingImageTarget) return Promise.resolve();
          return executeApprove(approveMissingImageTarget.postId);
        }}
      />
    </div>
  );
}
