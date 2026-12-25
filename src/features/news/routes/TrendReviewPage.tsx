import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Newspaper,
  Pencil,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import { getApiErrorMessage } from "../../../lib/axios";
import { useLanguage } from "../../../stores/languageStore";
import { PostContent, PostFormView } from "../components";
import {
  approveTrendReview,
  getPendingTrendReviews,
  rejectTrendReview,
  type TrendReviewItem,
} from "../api/trendReview";
import { getPostById } from "../api/getPostById";
import { updatePost } from "../api/updatePost";
import { resolveNewsMediaUrl } from "../utils/resolveNewsMediaUrl";
import type { Post, UpdatePostPayload } from "../types";

const LANGUAGE_ORDER = ["Vietnamese", "English", "Chinese", "Japanese"];

export default function TrendReviewPage() {
  const { t, language } = useLanguage();
  const [items, setItems] = useState<TrendReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<number | null>(null);

  // Filter & Collapse state
  const [selectedLang, setSelectedLang] = useState<string>("All");
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  // Reject Modal state
  const [rejectTarget, setRejectTarget] = useState<TrendReviewItem | null>(null);
  const rejectCancelRef = useRef<HTMLButtonElement>(null);

  // Full PostFormView Edit state
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<number | null>(null);

  const uiText = useMemo(() => {
    if (language === "en") {
      return {
        all: "All",
        expandAll: "Expand all",
        collapseAll: "Collapse all",
        expand: "View",
        collapse: "Hide",
        emptyFilter: "No pending drafts in this language.",
      };
    }
    if (language === "zh") {
      return {
        all: "全部",
        expandAll: "全部展开",
        collapseAll: "全部收起",
        expand: "查看",
        collapse: "收起",
        emptyFilter: "该语言暂无待审核文章。",
      };
    }
    return {
      all: "Tất cả",
      expandAll: "Mở tất cả",
      collapseAll: "Thu gọn tất cả",
      expand: "Xem",
      collapse: "Thu gọn",
      emptyFilter: "Không có bài chờ duyệt cho ngôn ngữ này.",
    };
  }, [language]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await getPendingTrendReviews());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewLoadFailed));
    } finally {
      setLoading(false);
    }
  }, [t.news.reviewLoadFailed]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  // ESC closes reject modal
  useEffect(() => {
    if (!rejectTarget) return;
    rejectCancelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeAction === null) {
        setRejectTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rejectTarget, activeAction]);

  // Counts per language for filter pills
  const languageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      const key = item.languageCommunity || "Other";
      counts[key] = (counts[key] || 0) + 1;
    }
    const keys = Object.keys(counts).sort((a, b) => {
      const ia = LANGUAGE_ORDER.indexOf(a);
      const ib = LANGUAGE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return { keys, counts };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (selectedLang === "All") return items;
    return items.filter((item) => item.languageCommunity === selectedLang);
  }, [items, selectedLang]);

  const allExpanded =
    filteredItems.length > 0 &&
    filteredItems.every((item) => Boolean(expandedIds[item.postId]));

  const toggleExpand = (postId: number) => {
    setExpandedIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds((prev) => {
        const next = { ...prev };
        for (const item of filteredItems) delete next[item.postId];
        return next;
      });
    } else {
      setExpandedIds((prev) => {
        const next = { ...prev };
        for (const item of filteredItems) next[item.postId] = true;
        return next;
      });
    }
  };

  const handleApprove = async (item: TrendReviewItem) => {
    setActiveAction(item.postId);
    setError(null);
    setNotice(null);
    try {
      await approveTrendReview(item.postId);
      setItems((current) => current.filter((entry) => entry.postId !== item.postId));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewActionFailed));
    } finally {
      setActiveAction(null);
    }
  };

  const openRejectModal = (item: TrendReviewItem) => {
    setRejectTarget(item);
    setError(null);
    setNotice(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setActiveAction(rejectTarget.postId);
    setError(null);
    setNotice(null);
    try {
      await rejectTrendReview(rejectTarget.postId);
      setItems((current) =>
        current.filter((entry) => entry.postId !== rejectTarget.postId),
      );
      setRejectTarget(null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, t.news.reviewActionFailed));
    } finally {
      setActiveAction(null);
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
    await updatePost({
      id: editingPost.postId,
      ...payload,
    });

    if (payload.Privacy === "Public") {
      await approveTrendReview(editingPost.postId);
    } else {
      setNotice(t.news.updateTrendSuccess);
    }

    setEditingPost(null);
    await loadQueue();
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
              className="hover:text-gray-900 hover:underline transition-colors"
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
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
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
    String(items.length),
  );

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
              className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
                items.length > 0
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
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.news.backToList}
          </Link>,
        ].filter(Boolean)}
      />

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-green-700 hover:text-green-900"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            className="ml-3 font-semibold underline"
            onClick={() => void loadQueue()}
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedLang("All")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedLang === "All"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <span>{uiText.all}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                  selectedLang === "All"
                    ? "bg-white/20 text-white"
                    : "bg-white text-gray-600"
                }`}
              >
                {items.length}
              </span>
            </button>

            {languageCounts.keys.map((lang) => {
              const active = selectedLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLang(lang)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  <span>{lang}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-gray-600"
                    }`}
                  >
                    {languageCounts.counts[lang]}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredItems.length > 0 && (
            <button
              type="button"
              onClick={toggleExpandAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              {allExpanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  {uiText.collapseAll}
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  {uiText.expandAll}
                </>
              )}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
          {t.common.loading}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
          {t.news.emptyReviewQueue}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          {uiText.emptyFilter}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const imageUrl = resolveNewsMediaUrl(item.mediaUrls[0]);
            const isExpanded = Boolean(expandedIds[item.postId]);
            const isBusy = activeAction !== null || loadingEditId !== null;

            return (
              <article
                key={item.intakeId}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Compact Header Row */}
                <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <button
                    type="button"
                    onClick={() => toggleExpand(item.postId)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={item.title}
                        className="h-14 w-14 shrink-0 rounded-lg border border-gray-200 bg-gray-50 object-contain"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 text-[10px] text-gray-400">
                        N/A
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-base font-semibold text-gray-900">
                        {item.title}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                        <span className="rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-700">
                          {item.languageCommunity}
                        </span>
                        <span>·</span>
                        <span>{new Date(item.createdAtUtc).toLocaleString()}</span>
                        {item.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700"
                          >
                            #{topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>

                  {/* Quick Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 pl-[70px] lg:pl-0">
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.postId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          {uiText.collapse}
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          {uiText.expand}
                        </>
                      )}
                    </button>

                    <Button
                      size="sm"
                      isLoading={activeAction === item.postId}
                      disabled={isBusy}
                      onClick={() => void handleApprove(item)}
                    >
                      <Check className="mr-1 h-4 w-4" />
                      {t.news.approveTrend}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={loadingEditId === item.postId}
                      disabled={isBusy}
                      onClick={() => void handleOpenEdit(item)}
                    >
                      <Pencil className="mr-1 h-3.5 w-3.5" />
                      {t.news.editTrend}
                    </Button>

                    <Button
                      size="sm"
                      variant="danger"
                      isLoading={activeAction === item.postId}
                      disabled={isBusy}
                      onClick={() => openRejectModal(item)}
                    >
                      <X className="mr-1 h-4 w-4" />
                      {t.news.rejectTrend}
                    </Button>
                  </div>
                </div>

                {/* Expanded Body */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/50 p-5">
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
                      <div className="min-w-0 space-y-4">
                        <div className="rounded-lg border border-gray-200 bg-white p-4">
                          <PostContent html={item.content} />
                        </div>

                        <section className="rounded-lg border border-blue-100 bg-blue-50 p-4">
                          <h3 className="text-sm font-semibold text-blue-900">
                            {t.news.source}: {item.sourceTitle}
                          </h3>
                          {item.summary && (
                            <p className="mt-1 text-sm text-blue-900/80">
                              {item.summary}
                            </p>
                          )}
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline"
                          >
                            {t.news.openSource}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </section>
                      </div>

                      <aside className="space-y-3">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={item.title}
                            className="w-full rounded-lg border border-gray-200 bg-white object-contain"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white text-sm text-gray-400">
                            {t.news.noMascotImage}
                          </div>
                        )}
                      </aside>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Reject Confirm Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-[fadeIn_150ms_ease-out]"
            onClick={() => {
              if (activeAction === null) setRejectTarget(null);
            }}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-5 animate-[scaleIn_200ms_ease-out]">
            <div className="flex flex-col items-center text-center">
              <h3 className="text-lg font-bold text-gray-900">
                {t.news.rejectTrendTitle}
              </h3>
              <div className="mt-3 w-full rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-700 line-clamp-2">
                {rejectTarget.title}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                ref={rejectCancelRef}
                type="button"
                onClick={() => setRejectTarget(null)}
                disabled={activeAction !== null}
                className="rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReject()}
                disabled={activeAction !== null}
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {activeAction === rejectTarget.postId && (
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                )}
                {t.news.confirmRejectBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
