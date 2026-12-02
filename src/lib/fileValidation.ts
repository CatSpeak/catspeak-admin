const DANGEROUS_EXTENSIONS = new Set([
  "svg",
  "svgz",
  "html",
  "htm",
  "xhtml",
  "js",
  "mjs",
  "cjs",
  "exe",
  "msi",
  "bat",
  "cmd",
  "ps1",
  "sh",
  "vbs",
]);

const RASTER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const RASTER_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);
const IMPORT_SPREADSHEET_EXTENSIONS = new Set([
  "csv",
  "txt",
  "xlsx",
  "docx",
  "doc",
]);

export function getFileExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx === -1 || dotIdx === fileName.length - 1) return "";
  return fileName.slice(dotIdx + 1).trim().toLowerCase();
}

export function validateImportListFile(
  file: File,
  maxBytes = 10 * 1024 * 1024,
): { valid: boolean; reason?: "empty" | "size" | "type" } {
  if (!file || typeof file.name !== "string") {
    return { valid: false, reason: "type" };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, reason: "empty" };
  }
  if (file.size > maxBytes) {
    return { valid: false, reason: "size" };
  }
  const ext = getFileExtension(file.name);
  if (!ext || DANGEROUS_EXTENSIONS.has(ext) || !IMPORT_SPREADSHEET_EXTENSIONS.has(ext)) {
    return { valid: false, reason: "type" };
  }
  return { valid: true };
}

export function validateRasterImageFile(
  file: File,
  maxBytes = 5 * 1024 * 1024,
  allowedExtensions: Set<string> = RASTER_EXTENSIONS,
): { valid: boolean; reason?: "empty" | "size" | "type" } {
  if (!file || typeof file.name !== "string") {
    return { valid: false, reason: "type" };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, reason: "empty" };
  }
  if (file.size > maxBytes) {
    return { valid: false, reason: "size" };
  }
  const ext = getFileExtension(file.name);
  if (!ext || DANGEROUS_EXTENSIONS.has(ext) || !allowedExtensions.has(ext)) {
    return { valid: false, reason: "type" };
  }
  if (file.type && !RASTER_MIMES.has(file.type.toLowerCase())) {
    return { valid: false, reason: "type" };
  }
  return { valid: true };
}

export function isSafeHttpUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Same safety check, but also accepts same-origin absolute paths such as the
 * authenticated media gateway (`/api/instructor-profile/media/...`). Protocol-
 * relative URLs (`//host`) remain rejected.
 */
export function isSafeHttpUrlOrRelative(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Browsers treat backslashes as slashes for special schemes, so `/\evil.com`
  // is protocol-relative even though it starts with a single `/`.
  if (trimmed.includes("\\")) return false;
  for (let index = 0; index < trimmed.length; index += 1) {
    const code = trimmed.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  return isSafeHttpUrl(trimmed);
}
