import type { AxiosProgressEvent } from "axios";
import { axiosClient } from "../../../lib/axios";
import { validateRasterImageFile } from "../../../lib/fileValidation";
import { resolveNewsMediaUrl } from "../utils/resolveNewsMediaUrl";

export interface UploadedPostEditorImage {
  url: string;
  alt: string;
}

const URL_KEYS = [
  "url",
  "src",
  "mediaUrl",
  "secureUrl",
  "secure_url",
  "imageUrl",
  "fileUrl",
] as const;

function isUsableUrl(value: string): boolean {
  try {
    const trimmed = value.trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      return true;
    }
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeCandidateUrl(value: string): string {
  const trimmed = value.trim();
  if (isUsableUrl(trimmed)) return trimmed;
  if (/^(?:covers|uploads|reels|post-media|posts)\//i.test(trimmed)) {
    const resolved = resolveNewsMediaUrl(trimmed);
    if (resolved && isUsableUrl(resolved)) return resolved;
  }
  return "";
}

function collectUrls(value: unknown, urls: string[]): void {
  if (!value) return;

  if (typeof value === "string") {
    const normalized = normalizeCandidateUrl(value);
    if (normalized && !urls.includes(normalized)) {
      urls.push(normalized);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item) => collectUrls(item, urls));
    return;
  }

  if (typeof value !== "object") return;

  const record = value as Record<string, unknown>;

  for (const key of URL_KEYS) {
    const candidate = record[key];
    if (typeof candidate === "string") {
      const normalized = normalizeCandidateUrl(candidate);
      if (normalized) {
        if (!urls.includes(normalized)) {
          urls.push(normalized);
        }
        return;
      }
    }
  }

  for (const key of [
    "data",
    "files",
    "images",
    "imageUrls",
    "media",
    "mediaUrls",
    "items",
    "result",
    "urls",
  ]) {
    collectUrls(record[key], urls);
  }
}

export async function uploadPostEditorImages(
  files: File[],
  onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
): Promise<UploadedPostEditorImage[]> {
  const uploadedImages: UploadedPostEditorImage[] = [];
  const loadedByFile = new Map<number, number>();
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  for (const [index, file] of files.entries()) {
    const validation = validateRasterImageFile(file, 10 * 1024 * 1024);
    if (!validation.valid) {
      throw new Error(
        validation.reason === "size"
          ? `Image "${file.name}" exceeds the 10MB upload limit.`
          : `Unsupported image format for "${file.name}". Only PNG, JPEG, WebP, and GIF are allowed.`,
      );
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("image", file);
    formData.append("name", file.name.replace(/\.[^.]+$/, ""));

    const response = await axiosClient.post<unknown>(
      "/post/upload-image",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (event) => {
          loadedByFile.set(index, event.loaded);
          const loadedBytes = Array.from(loadedByFile.values()).reduce(
            (sum, loaded) => sum + loaded,
            0,
          );

          onUploadProgress?.({
            ...event,
            loaded: loadedBytes,
            total: totalBytes,
          });
        },
      },
    );

    const urls: string[] = [];
    collectUrls(response.data, urls);

    const rawUrl = urls[0];
    const url = rawUrl
      ? rawUrl.trim().startsWith("/") || /^https?:\/\//i.test(rawUrl.trim())
        ? rawUrl.trim()
        : resolveNewsMediaUrl(rawUrl)
      : "";
    if (!url || !isUsableUrl(url)) {
      throw new Error(`Upload completed for ${file.name}, but no URL returned.`);
    }

    uploadedImages.push({
      url,
      alt: file.name || "carousel image",
    });
  }

  return uploadedImages;
}
