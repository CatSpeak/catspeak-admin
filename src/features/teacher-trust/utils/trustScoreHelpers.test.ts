import { describe, expect, it } from "vitest";
import {
  formatFileSize,
  formatScore,
  formatUtcDateTime,
  parseContentDispositionFilename,
  sanitizeEvidenceDownloadPath,
  validateScoringConfigJson,
} from "./trustScoreHelpers";

const validConfig = {
  priorPercent: 0.65,
  sessionK: 10,
  learnerK: 5,
  sessionWindowDays: 90,
  learnerWindowDays: 180,
  expandedWindowMonths: 12,
  minSessions: 10,
  minLearners: 5,
  inactivityResetMonths: 12,
  experienceYearsCap: 10,
  teachingHoursCap: 300,
  retentionWindowDays: 30,
  maxWeights: {
    qualificationTotal: 20,
    verifiedExperience: 6,
    relevantExperience: 4,
    certificates: 5,
    teachingHours: 5,
    performanceTotal: 40,
    adjustedStarRating: 16,
    teachingQualityFeedback: 14,
    learnerRetention: 10,
    reliabilityTotal: 40,
    sessionDeliveryRate: 20,
    sessionContinuity: 10,
    punctualityRate: 10,
  },
  telemetry: {
    earlyCancelHours: 48,
    minorDisruptionMinMinutes: 2,
    severeDisruptionMinMinutes: 10,
    minPresenceRatioForCompleted: 0.7,
  },
  feedbackSampling: {
    groupMinInvites: 1,
    groupMaxInvites: 5,
    sampleRatio: 0.3,
    inviteExpiryHours: 48,
  },
  safetyGate: {
    minEligibleSessions: 10,
    tier1FaultRateExclusive: 0.1,
    tier2FaultRateExclusive: 0.15,
    tier1MaxScore: 79,
    tier2MaxScore: 74,
  },
  retentionSteps: [
    { minRate: 0.6, points: 10 },
    { minRate: 0.4, points: 6 },
    { minRate: 0, points: 0 },
  ],
  deliverySteps: [
    { minRate: 0.95, points: 20 },
    { minRate: 0.9, points: 13 },
    { minRate: 0, points: 0 },
  ],
  punctualitySteps: [
    { minRate: 0.9, points: 10 },
    { minRate: 0.7, points: 3 },
    { minRate: 0, points: 0 },
  ],
  trustLevels: [
    { code: "Excellent", minScore: 90 },
    { code: "Good", minScore: 75 },
    { code: "Fair", minScore: 60 },
    { code: "Needs Improvement", minScore: 0 },
  ],
};

describe("sanitizeEvidenceDownloadPath", () => {
  it("accepts relative teacher-trust appeal evidence paths", () => {
    expect(
      sanitizeEvidenceDownloadPath("/api/admin/teacher-trust/appeals/12/evidence/0"),
    ).toBe("/api/admin/teacher-trust/appeals/12/evidence/0");
    expect(
      sanitizeEvidenceDownloadPath("/admin/teacher-trust/appeals/5/evidence/2"),
    ).toBe("/admin/teacher-trust/appeals/5/evidence/2");
  });

  it("rejects foreign, protocol-relative, backslash and scheme URLs", () => {
    expect(sanitizeEvidenceDownloadPath("//evil.com")).toBeNull();
    expect(sanitizeEvidenceDownloadPath("/\\evil.com")).toBeNull();
    expect(sanitizeEvidenceDownloadPath("javascript:alert(1)")).toBeNull();
    expect(
      sanitizeEvidenceDownloadPath(
        "https://evil.com/api/admin/teacher-trust/appeals/1/evidence/0",
      ),
    ).toBeNull();
    expect(
      sanitizeEvidenceDownloadPath("/api/admin/teacher-trust/appeals//evil.com"),
    ).toBeNull();
  });

  it("rejects traversal segments and control characters", () => {
    expect(
      sanitizeEvidenceDownloadPath(
        "/api/admin/teacher-trust/appeals/1/../evidence/0",
      ),
    ).toBeNull();
    expect(
      sanitizeEvidenceDownloadPath(
        "/api/admin/teacher-trust/appeals/1/evidence/0\u0000",
      ),
    ).toBeNull();
    expect(
      sanitizeEvidenceDownloadPath(
        "/api/admin/teacher-trust/appeals/1/evidence/0\r\n",
      ),
    ).toBeNull();
  });

  it("rejects wrong paths and empty input", () => {
    expect(
      sanitizeEvidenceDownloadPath("/api/admin/bug-reports/1/evidence/0"),
    ).toBeNull();
    expect(
      sanitizeEvidenceDownloadPath(
        "/api/admin/teacher-trust/appeals/abc/evidence/0",
      ),
    ).toBeNull();
    expect(sanitizeEvidenceDownloadPath("")).toBeNull();
    expect(sanitizeEvidenceDownloadPath(null)).toBeNull();
    expect(sanitizeEvidenceDownloadPath(undefined)).toBeNull();
  });
});

describe("parseContentDispositionFilename", () => {
  it("prefers RFC 5987 filename* and decodes UTF-8", () => {
    const header =
      'attachment; filename="evidence.pdf"; filename*=UTF-8\'\'b%C3%A1o%20c%C3%A1o.pdf';
    expect(parseContentDispositionFilename(header)).toBe("báo cáo.pdf");
  });

  it("parses quoted filename values", () => {
    expect(
      parseContentDispositionFilename('inline; filename="evidence.png"'),
    ).toBe("evidence.png");
  });

  it("strips path separators and traversal sequences", () => {
    expect(
      parseContentDispositionFilename(
        'attachment; filename="../../etc/passwd"',
      ),
    ).toBe("passwd");
    expect(
      parseContentDispositionFilename(
        'attachment; filename="..\\\\evil\\\\file.pdf"',
      ),
    ).toBe("file.pdf");
  });

  it("falls back cleanly for missing or malformed headers", () => {
    expect(parseContentDispositionFilename(null, "fallback.pdf")).toBe(
      "fallback.pdf",
    );
    expect(parseContentDispositionFilename("", "fallback.pdf")).toBe(
      "fallback.pdf",
    );
    expect(
      parseContentDispositionFilename(
        "attachment; filename*=UTF-8''%E0%A4%A; filename=\"safe.pdf\"",
      ),
    ).toBe("safe.pdf");
    expect(parseContentDispositionFilename("attachment")).toBe("evidence");
  });
});

describe("validateScoringConfigJson", () => {
  it("accepts a valid camelCase config", () => {
    const result = validateScoringConfigJson(JSON.stringify(validConfig));
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("accepts a valid PascalCase config", () => {
    const pascalConfig = {
      PriorPercent: 0.5,
      SessionK: 10,
      MaxWeights: {
        QualificationTotal: 20,
        PerformanceTotal: 40,
        ReliabilityTotal: 40,
      },
      SafetyGate: {
        MinEligibleSessions: 10,
        Tier1FaultRateExclusive: 0.1,
        Tier2FaultRateExclusive: 0.15,
        Tier1MaxScore: 79,
        Tier2MaxScore: 74,
      },
      TrustLevels: [
        { Code: "Excellent", MinScore: 90 },
        { Code: "Good", MinScore: 0 },
      ],
    };
    const result = validateScoringConfigJson(JSON.stringify(pascalConfig));
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects malformed JSON and non-object roots", () => {
    expect(validateScoringConfigJson("{not json").ok).toBe(false);
    expect(validateScoringConfigJson("[]").ok).toBe(false);
    expect(validateScoringConfigJson("null").ok).toBe(false);
    expect(validateScoringConfigJson('"text"').ok).toBe(false);
  });

  it("rejects out-of-range priorPercent", () => {
    const result = validateScoringConfigJson(
      JSON.stringify({ ...validConfig, priorPercent: 1.2 }),
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("priorPercent"))).toBe(true);
  });

  it("rejects non-positive maxWeights sum", () => {
    const result = validateScoringConfigJson(
      JSON.stringify({
        ...validConfig,
        maxWeights: { qualificationTotal: 0, performanceTotal: 0 },
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("maxWeights"))).toBe(true);
  });

  it("rejects inverted safety gate thresholds", () => {
    const invertedRates = validateScoringConfigJson(
      JSON.stringify({
        ...validConfig,
        safetyGate: {
          ...validConfig.safetyGate,
          tier1FaultRateExclusive: 0.2,
          tier2FaultRateExclusive: 0.1,
        },
      }),
    );
    expect(invertedRates.ok).toBe(false);

    const invertedScores = validateScoringConfigJson(
      JSON.stringify({
        ...validConfig,
        safetyGate: {
          ...validConfig.safetyGate,
          tier1MaxScore: 70,
          tier2MaxScore: 80,
        },
      }),
    );
    expect(invertedScores.ok).toBe(false);
  });

  it("rejects unsorted trustLevels", () => {
    const result = validateScoringConfigJson(
      JSON.stringify({
        ...validConfig,
        trustLevels: [
          { code: "Fair", minScore: 60 },
          { code: "Excellent", minScore: 90 },
          { code: "Needs Improvement", minScore: 0 },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("trustLevels"))).toBe(true);
  });
});

describe("formatScore", () => {
  it("formats numbers with configured digits", () => {
    expect(formatScore(87.456)).toBe("87.5");
    expect(formatScore(87.456, 2)).toBe("87.46");
    expect(formatScore(0)).toBe("0.0");
  });

  it("returns an em dash for null, undefined or NaN values", () => {
    expect(formatScore(null)).toBe("—");
    expect(formatScore(undefined)).toBe("—");
    expect(formatScore(Number.NaN)).toBe("—");
  });
});

describe("formatUtcDateTime", () => {
  it("formats valid ISO timestamps in UTC", () => {
    expect(formatUtcDateTime("2026-01-02T03:04:05Z")).toBe("02/01/2026 03:04");
    expect(formatUtcDateTime("2026-01-02T03:04:05")).toBe("02/01/2026 03:04");
  });

  it("returns an em dash for null or invalid timestamps", () => {
    expect(formatUtcDateTime(null)).toBe("—");
    expect(formatUtcDateTime(undefined)).toBe("—");
    expect(formatUtcDateTime("not-a-date")).toBe("—");
  });
});

describe("formatFileSize", () => {
  it("formats byte, KB and MB values", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1024)).toBe("1.0 KB");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
  });

  it("returns an em dash for invalid values", () => {
    expect(formatFileSize(null)).toBe("—");
    expect(formatFileSize(undefined)).toBe("—");
    expect(formatFileSize(-1)).toBe("—");
    expect(formatFileSize(Number.NaN)).toBe("—");
  });
});
