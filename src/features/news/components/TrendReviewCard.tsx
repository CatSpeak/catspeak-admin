import { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImagePlus,
  Pencil,
  X,
} from "lucide-react";
import Button from "../../../components/ui/Button";
import { useLanguage } from "../../../stores/languageStore";
import type { TrendReviewItem } from "../api/trendReview";
import { resolveNewsMediaUrl } from "../utils/resolveNewsMediaUrl";
import { getSafeSourceUrl } from "../utils/trendReviewHelpers";
import PostContent from "./PostContent";

interface TrendReviewCardProps {
  item: TrendReviewItem;
  isExpanded: boolean;
  isActionBusy: boolean;
  isApprovingOrRejecting: boolean;
  isLoadingEdit: boolean;
  isRegeneratingImage: boolean;
  onToggleExpand: (postId: number) => void;
  onApprove: (item: TrendReviewItem) => void;
  onOpenEdit: (item: TrendReviewItem) => void;
  onOpenReject: (item: TrendReviewItem) => void;
  onRegenerateImage: (postId: number, imagePrompt: string) => Promise<boolean>;
}

export default function TrendReviewCard({
  item,
  isExpanded,
  isActionBusy,
  isApprovingOrRejecting,
  isLoadingEdit,
  isRegeneratingImage,
  onToggleExpand,
  onApprove,
  onOpenEdit,
  onOpenReject,
  onRegenerateImage,
}: TrendReviewCardProps) {
  const { t } = useLanguage();
  const [showPromptEditor, setShowPromptEditor] = useState(false);
  const [promptDraft, setPromptDraft] = useState(item.imagePrompt ?? "");

  const rawMedia = item.mediaUrls[0];
  const resolvedImageUrl = rawMedia ? resolveNewsMediaUrl(rawMedia) : "";
  const hasDisplayImage = item.hasImage && Boolean(resolvedImageUrl);
  const safeSourceUrl = getSafeSourceUrl(item.sourceUrl);
  const promptInputId = `trend-image-prompt-${item.postId}`;
  const communityLabelMap: Record<string, string> = {
    All: t.news.communityAll,
    Vietnamese: t.news.communityVi,
    English: t.news.communityEn,
    Chinese: t.news.communityZh,
    Japanese: t.news.communityJa,
  };
  const communityLabel =
    communityLabelMap[item.languageCommunity] ?? item.languageCommunity;

  const handleSubmitRegenerate = async () => {
    const ok = await onRegenerateImage(item.postId, promptDraft);
    if (ok) {
      setShowPromptEditor(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      {/* Compact Header Row */}
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <button
          type="button"
          onClick={() => onToggleExpand(item.postId)}
          aria-expanded={isExpanded}
          aria-label={`${isExpanded ? t.news.collapse : t.news.expand}: ${item.title}`}
          className="flex min-w-0 min-h-[44px] flex-1 items-center gap-3.5 text-left"
        >
          {hasDisplayImage ? (
            <img
              src={resolvedImageUrl}
              alt={item.title}
              className="h-14 w-14 shrink-0 rounded-lg border border-gray-200 bg-gray-50 object-contain"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50 text-[10px] font-semibold text-amber-700">
              N/A
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-gray-900">
              {item.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
              <span className="whitespace-nowrap shrink-0 rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-700">
                {communityLabel}
              </span>
              {!item.hasImage && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {t.news.missingImageWarning}
                </span>
              )}
              <span aria-hidden="true">·</span>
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
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto">
          <button
            type="button"
            onClick={() => onToggleExpand(item.postId)}
            aria-expanded={isExpanded}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                {t.news.collapse}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                {t.news.expand}
              </>
            )}
          </button>

          <Button
            size="sm"
            variant="outline"
            isLoading={isRegeneratingImage}
            disabled={isActionBusy}
            onClick={() => {
              if (!showPromptEditor) {
                setPromptDraft(item.imagePrompt ?? "");
              }
              setShowPromptEditor((prev) => !prev);
            }}
            aria-expanded={showPromptEditor}
            aria-label={`${t.news.regenerateImage}: ${item.title}`}
            className="min-h-[44px]"
          >
            <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
            {t.news.regenerateImage}
          </Button>

          <Button
            size="sm"
            isLoading={isApprovingOrRejecting}
            disabled={isActionBusy}
            onClick={() => onApprove(item)}
            aria-label={`${t.news.approveTrend}: ${item.title}`}
            className="min-h-[44px]"
          >
            <Check className="mr-1 h-4 w-4" />
            {t.news.approveTrend}
          </Button>

          <Button
            size="sm"
            variant="outline"
            isLoading={isLoadingEdit}
            disabled={isActionBusy}
            onClick={() => onOpenEdit(item)}
            aria-label={`${t.news.editTrend}: ${item.title}`}
            className="min-h-[44px]"
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            {t.news.editTrend}
          </Button>

          <Button
            size="sm"
            variant="danger"
            isLoading={isApprovingOrRejecting}
            disabled={isActionBusy}
            onClick={() => onOpenReject(item)}
            aria-label={`${t.news.rejectTrend}: ${item.title}`}
            className="min-h-[44px]"
          >
            <X className="mr-1 h-4 w-4" />
            {t.news.rejectTrend}
          </Button>
        </div>
      </div>

      {/* Expandable AI Image Prompt Form */}
      {showPromptEditor && (
        <div className="border-t border-gray-100 bg-amber-50/40 px-4 py-3.5 space-y-2.5">
          <label
            htmlFor={promptInputId}
            className="block text-xs font-semibold text-gray-800"
          >
            {t.news.imagePromptLabel}
          </label>
          <textarea
            id={promptInputId}
            rows={2}
            value={promptDraft}
            onChange={(e) => setPromptDraft(e.target.value)}
            disabled={isRegeneratingImage}
            placeholder={t.news.imagePromptPlaceholder}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-gray-50"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isRegeneratingImage}
              onClick={() => {
                setPromptDraft(item.imagePrompt ?? "");
                setShowPromptEditor(false);
              }}
              className="min-h-[44px]"
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              isLoading={isRegeneratingImage}
              disabled={isActionBusy}
              onClick={() => void handleSubmitRegenerate()}
              className="min-h-[44px]"
            >
              <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
              {isRegeneratingImage
                ? t.news.regeneratingImage
                : t.news.confirmRegenerateImage}
            </Button>
          </div>
        </div>
      )}

      {/* Expanded Body */}
      {isExpanded && (
        <div className="border-t border-gray-100 bg-gray-50/50 p-4 sm:p-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
            <div className="min-w-0 space-y-4">
              <div className="rounded-lg border border-gray-200 bg-white p-4 overflow-x-auto">
                <PostContent html={item.content} />
              </div>

              <section className="rounded-lg border border-blue-100 bg-blue-50 p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-blue-900 break-words">
                  {t.news.source}: {item.sourceTitle}
                </h3>
                {item.summary && (
                  <p className="text-sm text-blue-900/80 break-words">
                    {item.summary}
                  </p>
                )}
                {safeSourceUrl ? (
                  <a
                    href={safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-blue-700 underline break-all"
                  >
                    {t.news.openSource}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-xs font-medium text-gray-600 break-all">
                    {item.sourceUrl
                      ? `${t.news.unsafeSourceUrl}: ${item.sourceUrl}`
                      : t.news.unsafeSourceUrl}
                  </p>
                )}
              </section>
            </div>

            <aside className="space-y-3">
              {hasDisplayImage ? (
                <img
                  src={resolvedImageUrl}
                  alt={item.title}
                  className="w-full rounded-lg border border-gray-200 bg-white object-contain"
                />
              ) : (
                <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-amber-300 bg-amber-50/40 p-4 text-center text-sm text-amber-800">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <span>{t.news.noMascotImage}</span>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </article>
  );
}
