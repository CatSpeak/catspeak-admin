export interface ScoringConfigValidationResult {
  ok: boolean;
  errors: string[];
  parsed?: Record<string, unknown>;
}

const EVIDENCE_PATH_PATTERN = /^\/(?:api\/)?admin\/teacher-trust\/appeals\/\d+\/evidence\/\d+(?:\?.*)?$/;
const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const POSITIVE_NUMBER_FIELDS = [
  "sessionK", "learnerK", "sessionWindowDays", "learnerWindowDays",
  "expandedWindowMonths", "minSessions", "minLearners",
  "inactivityResetMonths", "experienceYearsCap", "teachingHoursCap",
  "retentionWindowDays",
] as const;
const STEP_ARRAY_FIELDS = [
  { key: "retentionSteps", prop: "minRate" },
  { key: "deliverySteps", prop: "minRate" },
  { key: "punctualitySteps", prop: "minRate" },
  { key: "trustLevels", prop: "minScore" },
] as const;

interface NumberBound {
  key: string;
  min?: number;
  exclusiveMin?: boolean;
  max?: number;
}

function isControlChar(code: number): boolean {
  return code <= 0x1f || code === 0x7f;
}

/**
 * Validates an evidence download URL/path before it is used as an API target
 * or DOM sink. Only relative teacher-trust appeal evidence paths are allowed.
 */
export function sanitizeEvidenceDownloadPath(rawUrl?: string | null): string | null {
  if (typeof rawUrl !== "string") return null;
  // Reject control characters on the raw input before trimming so trailing
  // CR/LF/NUL smuggling is never normalized away.
  for (let i = 0; i < rawUrl.length; i += 1) {
    if (isControlChar(rawUrl.charCodeAt(i))) return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.includes("\\") || trimmed.startsWith("//")) return null;
  if (URL_SCHEME_PATTERN.test(trimmed)) return null;

  const pathPart = trimmed.split("?")[0];
  for (const segment of pathPart.split("/")) {
    const lowered = segment.toLowerCase();
    if (segment === ".." || ["%2e%2e", ".%2e", "%2e."].includes(lowered)) return null;
  }
  return EVIDENCE_PATH_PATTERN.test(trimmed) ? trimmed : null;
}

function stripControlChars(value: string): string {
  let result = "";
  for (const char of value) {
    if (!isControlChar(char.charCodeAt(0))) result += char;
  }
  return result;
}

function sanitizeFileName(raw: string): string {
  const segments = stripControlChars(raw).split(/[\\/]/);
  const lastSegment = segments[segments.length - 1] ?? "";
  const cleaned = lastSegment.replace(/^["']+|["']+$/g, "").trim();
  return !cleaned || cleaned === "." || cleaned === ".." ? "" : cleaned;
}

export function parseContentDispositionFilename(
  header?: string | null,
  fallback = "evidence",
): string {
  const safeFallback = sanitizeFileName(fallback || "") || "evidence";
  if (typeof header !== "string" || !header.trim()) return safeFallback;

  const extendedMatch = /filename\*\s*=\s*([^;]+)/i.exec(header);
  if (extendedMatch) {
    const rawValue = extendedMatch[1].trim().replace(/^["']+|["']+$/g, "");
    const parts = rawValue.split("'");
    const encoded = parts.length >= 3 ? parts.slice(2).join("'") : rawValue;
    try {
      const cleaned = sanitizeFileName(decodeURIComponent(encoded));
      if (cleaned) return cleaned;
    } catch {
      // Malformed percent-encoding: fall through to the ASCII filename.
    }
  }

  const quotedMatch = /filename\s*=\s*"([^"]*)"/i.exec(header);
  if (quotedMatch) {
    const cleaned = sanitizeFileName(quotedMatch[1]);
    if (cleaned) return cleaned;
  }

  const plainMatch = /filename\s*=\s*([^;]+)/i.exec(header);
  if (plainMatch) {
    const cleaned = sanitizeFileName(plainMatch[1]);
    if (cleaned) return cleaned;
  }
  return safeFallback;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Reads a config field in camelCase, PascalCase, or any case variant. */
function getField(obj: Record<string, unknown>, camelKey: string): unknown {
  if (Object.prototype.hasOwnProperty.call(obj, camelKey)) return obj[camelKey];
  const pascal = camelKey.charAt(0).toUpperCase() + camelKey.slice(1);
  if (Object.prototype.hasOwnProperty.call(obj, pascal)) return obj[pascal];
  const lower = camelKey.toLowerCase();
  for (const key of Object.keys(obj)) {
    if (key.toLowerCase() === lower) return obj[key];
  }
  return undefined;
}

function checkBounds(
  errors: string[],
  obj: Record<string, unknown>,
  label: string,
  bounds: NumberBound[],
): void {
  for (const bound of bounds) {
    const rawValue = getField(obj, bound.key);
    if (rawValue === undefined) continue;
    const fullKey = label ? `${label}.${bound.key}` : bound.key;
    const value = asFiniteNumber(rawValue);
    if (value === null) {
      errors.push(`${fullKey} must be a number.`);
      continue;
    }
    const belowMin =
      bound.min !== undefined &&
      (bound.exclusiveMin ? value <= bound.min : value < bound.min);
    if (belowMin || (bound.max !== undefined && value > bound.max)) {
      errors.push(`${fullKey} is out of the allowed range.`);
    }
  }
}

/** Returns the numeric field when present and valid, otherwise undefined. */
function readOptionalNumber(obj: Record<string, unknown>, key: string): number | undefined {
  return asFiniteNumber(getField(obj, key)) ?? undefined;
}

function validateMaxWeights(errors: string[], maxWeightsRaw: unknown): void {
  if (maxWeightsRaw === undefined) return;
  if (!isPlainObject(maxWeightsRaw)) {
    errors.push("maxWeights must be an object.");
    return;
  }
  let sum = 0;
  let allValid = true;
  for (const [key, rawValue] of Object.entries(maxWeightsRaw)) {
    const value = asFiniteNumber(rawValue);
    if (value === null || value < 0) {
      errors.push(`maxWeights.${key} must be a non-negative number.`);
      allValid = false;
    } else {
      sum += value;
    }
  }
  if (allValid && sum <= 0) errors.push("maxWeights sum must be positive.");
}

function validateTelemetry(
  errors: string[],
  telemetry: Record<string, unknown>,
): void {
  checkBounds(errors, telemetry, "telemetry", [
    { key: "earlyCancelHours", min: 0 },
    { key: "minorDisruptionMinMinutes", min: 0 },
    { key: "severeDisruptionMinMinutes", min: 0 },
    { key: "minPresenceRatioForCompleted", min: 0, exclusiveMin: true, max: 1 },
  ]);
  const minor = readOptionalNumber(telemetry, "minorDisruptionMinMinutes");
  const severe = readOptionalNumber(telemetry, "severeDisruptionMinMinutes");
  if (minor !== undefined && severe !== undefined && minor > severe) {
    errors.push(
      "telemetry.minorDisruptionMinMinutes must be <= telemetry.severeDisruptionMinMinutes.",
    );
  }
}

function validateFeedbackSampling(
  errors: string[],
  sampling: Record<string, unknown>,
): void {
  checkBounds(errors, sampling, "feedbackSampling", [
    { key: "groupMinInvites", min: 0 },
    { key: "groupMaxInvites", min: 0 },
    { key: "sampleRatio", min: 0, exclusiveMin: true, max: 1 },
    { key: "inviteExpiryHours", min: 0, exclusiveMin: true },
  ]);
  const min = readOptionalNumber(sampling, "groupMinInvites");
  const max = readOptionalNumber(sampling, "groupMaxInvites");
  if (min !== undefined && max !== undefined && min > max) {
    errors.push(
      "feedbackSampling.groupMinInvites must be <= feedbackSampling.groupMaxInvites.",
    );
  }
}

function validateSafetyGate(
  errors: string[],
  gate: Record<string, unknown>,
): void {
  checkBounds(errors, gate, "safetyGate", [
    { key: "minEligibleSessions", min: 0 },
    { key: "tier1FaultRateExclusive", min: 0, max: 1 },
    { key: "tier2FaultRateExclusive", min: 0, max: 1 },
    { key: "tier1MaxScore", min: 0, max: 100 },
    { key: "tier2MaxScore", min: 0, max: 100 },
  ]);
  const tier1Rate = readOptionalNumber(gate, "tier1FaultRateExclusive");
  const tier2Rate = readOptionalNumber(gate, "tier2FaultRateExclusive");
  if (tier1Rate !== undefined && tier2Rate !== undefined && tier1Rate > tier2Rate) {
    errors.push(
      "safetyGate.tier1FaultRateExclusive must be <= safetyGate.tier2FaultRateExclusive.",
    );
  }
  const tier1Score = readOptionalNumber(gate, "tier1MaxScore");
  const tier2Score = readOptionalNumber(gate, "tier2MaxScore");
  if (tier1Score !== undefined && tier2Score !== undefined && tier2Score > tier1Score) {
    errors.push("safetyGate.tier2MaxScore must be <= safetyGate.tier1MaxScore.");
  }
}

function validateStepArrays(errors: string[], config: Record<string, unknown>): void {
  for (const { key, prop } of STEP_ARRAY_FIELDS) {
    const rawArray = getField(config, key);
    if (rawArray === undefined) continue;
    if (!Array.isArray(rawArray) || rawArray.length === 0) {
      errors.push(`${key} must be a non-empty array.`);
      continue;
    }
    const values: number[] = [];
    let valid = true;
    for (const item of rawArray) {
      if (!isPlainObject(item)) {
        errors.push(`${key} items must be objects.`);
        valid = false;
        break;
      }
      const rawValue = getField(item, prop);
      if (rawValue === undefined) continue;
      const value = asFiniteNumber(rawValue);
      if (value === null) {
        errors.push(`${key}.${prop} must be a number.`);
        valid = false;
        break;
      }
      values.push(value);
    }
    if (!valid) continue;
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] > values[i - 1]) {
        errors.push(`${key} must be sorted in descending order by ${prop}.`);
        break;
      }
    }
  }
}

export function validateScoringConfigJson(
  raw: string,
): ScoringConfigValidationResult {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, errors: ["Config JSON is required."] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ["Config JSON is not valid JSON."] };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, errors: ["Config JSON root must be an object."] };
  }

  const errors: string[] = [];
  checkBounds(errors, parsed, "", [
    { key: "priorPercent", min: 0, max: 1 },
    ...POSITIVE_NUMBER_FIELDS.map((key) => ({ key, min: 0, exclusiveMin: true })),
  ]);
  validateMaxWeights(errors, getField(parsed, "maxWeights"));

  const nested = [
    { key: "telemetry", validate: validateTelemetry },
    { key: "feedbackSampling", validate: validateFeedbackSampling },
    { key: "safetyGate", validate: validateSafetyGate },
  ];
  for (const { key, validate } of nested) {
    const rawSection = getField(parsed, key);
    if (rawSection === undefined) continue;
    if (!isPlainObject(rawSection)) errors.push(`${key} must be an object.`);
    else validate(errors, rawSection);
  }
  validateStepArrays(errors, parsed);
  return { ok: errors.length === 0, errors, parsed };
}

function ensureUtcTimestamp(value: string): string {
  const trimmed = value.trim();
  if (
    /^\d{4}-\d{2}-\d{2}T/.test(trimmed) &&
    !/[Zz]$|[+-]\d{2}:?\d{2}$/.test(trimmed)
  ) {
    return `${trimmed}Z`;
  }
  return trimmed;
}

export function formatUtcDateTime(iso?: string | null): string {
  if (!iso || typeof iso !== "string") return "—";
  const trimmed = iso.trim();
  if (!trimmed) return "—";
  const date = new Date(ensureUtcTimestamp(trimmed));
  if (Number.isNaN(date.getTime())) return "—";

  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = date.getUTCFullYear();
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const min = String(date.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function formatScore(value?: number | null, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const safeDigits = Number.isFinite(digits) ? Math.min(Math.max(Math.trunc(digits), 0), 6) : 1;
  return value.toFixed(safeDigits);
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"] as const;
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

const BADGE_TONES: Record<string, string> = {
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  slate: "border-slate-200 bg-slate-100 text-slate-600",
};
const STATUS_TONE: Record<string, keyof typeof BADGE_TONES> = {};
for (const key of ["active", "published", "approved", "confirmed", "ontimeclean"]) STATUS_TONE[key] = "emerald";
for (const key of ["draft", "pending", "updating"]) STATUS_TONE[key] = "amber";
for (const key of ["rejected", "revoked", "error", "failed"]) STATUS_TONE[key] = "rose";
for (const key of ["archived", "excluded"]) STATUS_TONE[key] = "slate";

export function getStatusBadgeClass(status?: string | null): string {
  const key = (status ?? "").trim().toLowerCase();
  return BADGE_TONES[STATUS_TONE[key]] ?? "border-slate-200 bg-slate-100 text-slate-700";
}

const TRUST_LEVEL_LABELS: Record<string, string> = {
  excellent: "Xuất sắc",
  good: "Tốt",
  fair: "Khá",
  "needs improvement": "Cần cải thiện",
};

export function getTrustLevelLabel(level?: string | null): string {
  if (typeof level !== "string") return "—";
  const trimmed = level.trim();
  if (!trimmed) return "—";
  return TRUST_LEVEL_LABELS[trimmed.toLowerCase()] ?? trimmed;
}
