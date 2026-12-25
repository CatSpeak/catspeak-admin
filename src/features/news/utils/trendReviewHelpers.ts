import { isSafeHttpUrl } from "../../../lib/fileValidation";
import type { UpdatePostPayload } from "../types";

function hasControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates a trend draft's external source URL before rendering an anchor link.
 * Rejects backslashes, protocol-relative URLs, control characters, and non-HTTP(S) schemes.
 */
export function getSafeSourceUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.includes("\\") || trimmed.startsWith("//") || hasControlChars(trimmed)) {
    return null;
  }

  return isSafeHttpUrl(trimmed) ? trimmed : null;
}

export interface SaveAndMaybeApproveTrendDraftParams {
  postId: number;
  payload: UpdatePostPayload | Omit<UpdatePostPayload, "id">;
  wantsPublic: boolean;
  updatePostFn: (id: number, payload: UpdatePostPayload) => Promise<unknown>;
  approveFn: (id: number) => Promise<unknown>;
}

/**
 * Saves a trend draft as Private first so the backend does not reject PendingReview
 * edits with 409 Conflict or leave an empty draft, then calls approveFn when publishing.
 */
export async function saveAndMaybeApproveTrendDraft({
  postId,
  payload,
  wantsPublic,
  updatePostFn,
  approveFn,
}: SaveAndMaybeApproveTrendDraftParams): Promise<void> {
  const safePayload: UpdatePostPayload = {
    ...payload,
    id: postId,
    Privacy: "Private",
  };

  await updatePostFn(postId, safePayload);

  if (wantsPublic) {
    await approveFn(postId);
  }
}

/**
 * Cleans control characters and bounds long pipeline error text for safe UI rendering.
 */
export function sanitizePipelineErrorSummary(
  summary?: string | null,
  maxLength = 240,
): string | null {
  if (!summary || typeof summary !== "string") {
    return null;
  }

  let cleaned = "";
  for (let index = 0; index < summary.length; index += 1) {
    const code = summary.charCodeAt(index);
    cleaned += code <= 0x1f || code === 0x7f ? " " : summary[index];
  }

  const normalized = cleaned.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return null;
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 1)}…`;
}
