import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, Eye, Loader2, Paperclip, X } from "lucide-react";
import type { AdminAppealEvidenceItemDto } from "../types/teacherTrust";
import { fetchAppealEvidenceBlob } from "../api/teacherTrustApi";
import { formatFileSize, sanitizeEvidenceDownloadPath } from "../utils/trustScoreHelpers";
import { getApiErrorMessage } from "../../../lib/axios";
import { useToastStore } from "../../../stores/toastStore";
import { useSubmitLock } from "../../../lib/useSubmitLock";

interface AppealEvidenceViewerProps {
  appealId: number;
  evidence: AdminAppealEvidenceItemDto[];
}

const PREVIEWABLE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const ACTION_BTN =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";

function normalizeContentType(contentType?: string | null): string {
  return (contentType ?? "").split(";")[0].trim().toLowerCase();
}

function isPreviewableImage(contentType?: string | null): boolean {
  return PREVIEWABLE_IMAGE_TYPES.has(normalizeContentType(contentType));
}

function safeDownloadFileName(raw: string | null | undefined, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  let stripped = "";
  for (const char of raw) {
    const code = char.charCodeAt(0);
    if (code > 0x1f && code !== 0x7f) stripped += char;
  }
  const segments = stripped.split(/[\\/]/);
  const last = (segments[segments.length - 1] ?? "").replace(/^["']+|["']+$/g, "").trim();
  if (!last || last === "." || last === "..") return fallback;
  return last.slice(0, 180);
}

export default function AppealEvidenceViewer({ appealId, evidence }: AppealEvidenceViewerProps) {
  const addToast = useToastStore((s) => s.addToast);
  const { runLocked } = useSubmitLock();
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewAlt, setPreviewAlt] = useState("");
  const [previewLoadingIndex, setPreviewLoadingIndex] = useState<number | null>(null);
  const [downloadLoadingIndex, setDownloadLoadingIndex] = useState<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);

  const closePreview = useCallback(() => {
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewIndex(null);
    setPreviewAlt("");
    setPreviewLoadingIndex(null);
  }, []);

  // Revoke any preview object URL and abort in-flight fetches on unmount / appeal change.
  useEffect(() => {
    closePreview();
    return () => {
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [appealId, closePreview]);

  // Close preview if the evidence list changes so the active item is no longer valid.
  useEffect(() => {
    if (previewIndex === null) return;
    const current = evidence.find((item) => item.index === previewIndex);
    if (
      !current ||
      !isPreviewableImage(current.contentType) ||
      sanitizeEvidenceDownloadPath(current.downloadUrl) === null
    ) {
      closePreview();
    }
  }, [evidence, previewIndex, closePreview]);

  const handlePreview = async (item: AdminAppealEvidenceItemDto) => {
    if (sanitizeEvidenceDownloadPath(item.downloadUrl) === null) return;
    if (!isPreviewableImage(item.contentType)) return;
    if (previewIndex === item.index && previewUrl) {
      closePreview();
      return;
    }

    closePreview();
    const controller = new AbortController();
    previewAbortRef.current = controller;
    setPreviewLoadingIndex(item.index);
    try {
      const result = await fetchAppealEvidenceBlob(appealId, item.index, controller.signal);
      if (controller.signal.aborted) return;
      const objectUrl = URL.createObjectURL(result.blob);
      previewUrlRef.current = objectUrl;
      setPreviewUrl(objectUrl);
      setPreviewIndex(item.index);
      setPreviewAlt(item.fileName?.trim() || result.fileName?.trim() || `Bằng chứng #${item.index}`);
    } catch (err) {
      if (controller.signal.aborted) return;
      addToast("error", getApiErrorMessage(err, "Không thể tải ảnh xem trước bằng chứng."));
    } finally {
      if (previewAbortRef.current === controller) {
        previewAbortRef.current = null;
        setPreviewLoadingIndex((current) => (current === item.index ? null : current));
      }
    }
  };

  const handleDownload = async (item: AdminAppealEvidenceItemDto) => {
    if (sanitizeEvidenceDownloadPath(item.downloadUrl) === null) return;
    if (downloadLoadingIndex !== null) return;
    setDownloadLoadingIndex(item.index);
    try {
      await runLocked(async () => {
        const result = await fetchAppealEvidenceBlob(appealId, item.index);
        const fallback = `evidence-${item.index}`;
        const fileName = safeDownloadFileName(result.fileName || item.fileName, fallback);
        const objectUrl = URL.createObjectURL(result.blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = fileName;
        link.rel = "noopener";
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      });
    } catch (err) {
      addToast("error", getApiErrorMessage(err, "Không thể tải xuống bằng chứng."));
    } finally {
      setDownloadLoadingIndex(null);
    }
  };

  const previewItem =
    previewIndex !== null ? evidence.find((item) => item.index === previewIndex) ?? null : null;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <Paperclip className="h-4 w-4 text-gray-500" />
          Bằng chứng đính kèm
        </h4>
        <span className="text-xs text-gray-500">{evidence.length} tệp</span>
      </div>

      {evidence.length === 0 ? (
        <div className="mt-3 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-4 py-8 text-center">
          <Paperclip className="h-7 w-7 text-gray-300" />
          <p className="text-sm font-medium text-gray-700">Không có bằng chứng đính kèm</p>
          <p className="text-xs text-gray-500">Giáo viên chưa tải lên tệp bằng chứng nào cho khiếu nại này.</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {evidence.map((item) => {
            const isValidPath = sanitizeEvidenceDownloadPath(item.downloadUrl) !== null;
            const canPreview = isValidPath && isPreviewableImage(item.contentType);
            const previewLoading = previewLoadingIndex === item.index;
            const downloadLoading = downloadLoadingIndex === item.index;
            const isPreviewing = previewIndex === item.index && previewUrl !== null;

            return (
              <li
                key={item.index}
                className="rounded-xl border border-gray-200 bg-gray-50/60 p-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900" title={item.fileName}>
                      {item.fileName?.trim() || `Bằng chứng #${item.index}`}
                    </p>
                    <p className="mt-0.5 break-all text-xs text-gray-500">
                      {item.contentType?.trim() || "application/octet-stream"} · {formatFileSize(item.sizeBytes)}
                    </p>
                  </div>

                  {!isValidPath ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Đường dẫn bằng chứng không hợp lệ
                    </span>
                  ) : (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canPreview && (
                        <button
                          type="button"
                          onClick={() => void handlePreview(item)}
                          disabled={previewLoading}
                          aria-pressed={isPreviewing}
                          className={ACTION_BTN}
                        >
                          {previewLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          {isPreviewing ? "Đóng xem trước" : "Xem trước"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDownload(item)}
                        disabled={downloadLoading || downloadLoadingIndex !== null}
                        className={ACTION_BTN}
                      >
                        {downloadLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Tải xuống
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {previewUrl && previewIndex !== null && (
        <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2">
            <p className="min-w-0 truncate text-xs font-semibold text-gray-700">
              Xem trước: {previewItem?.fileName?.trim() || previewAlt || `Bằng chứng #${previewIndex}`}
            </p>
            <button
              type="button"
              onClick={closePreview}
              aria-label="Đóng xem trước bằng chứng"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <X className="h-3.5 w-3.5" />
              Đóng
            </button>
          </div>
          <div className="flex justify-center p-3">
            <img
              src={previewUrl}
              alt={previewAlt || previewItem?.fileName || "Xem trước bằng chứng"}
              className="max-h-[60vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
