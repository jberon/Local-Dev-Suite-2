import { describe, it, expect } from "vitest";
import {
  reviewFindingSchema,
  codeReviewSchema,
  reviewSeverities,
  reviewCategories,
  reviewStatuses,
} from "./features";

describe("reviewFindingSchema", () => {
  const validFinding = {
    id: "f1",
    severity: "warning" as const,
    category: "bug" as const,
    title: "Potential null dereference",
    description: "Variable could be null when accessed",
  };

  it("accepts a valid minimal finding", () => {
    const result = reviewFindingSchema.safeParse(validFinding);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.autoFixAvailable).toBe(false);
    }
  });

  it("accepts a fully populated finding", () => {
    const full = {
      ...validFinding,
      file: "App.tsx",
      line: 42,
      codeSnippet: "const x = obj.value;",
      suggestion: "const x = obj?.value;",
      autoFixAvailable: true,
    };
    const result = reviewFindingSchema.safeParse(full);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.file).toBe("App.tsx");
      expect(result.data.line).toBe(42);
      expect(result.data.autoFixAvailable).toBe(true);
    }
  });

  it("defaults autoFixAvailable to false when omitted", () => {
    const result = reviewFindingSchema.safeParse(validFinding);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.autoFixAvailable).toBe(false);
    }
  });

  it.each(reviewSeverities)("accepts severity '%s'", (sev) => {
    const result = reviewFindingSchema.safeParse({ ...validFinding, severity: sev });
    expect(result.success).toBe(true);
  });

  it("rejects invalid severity", () => {
    const result = reviewFindingSchema.safeParse({ ...validFinding, severity: "info" });
    expect(result.success).toBe(false);
  });

  it.each(reviewCategories)("accepts category '%s'", (cat) => {
    const result = reviewFindingSchema.safeParse({ ...validFinding, category: cat });
    expect(result.success).toBe(true);
  });

  it("rejects invalid category", () => {
    const result = reviewFindingSchema.safeParse({ ...validFinding, category: "unknown" });
    expect(result.success).toBe(false);
  });

  it("rejects finding without required id", () => {
    const { id: _, ...noId } = validFinding;
    const result = reviewFindingSchema.safeParse(noId);
    expect(result.success).toBe(false);
  });

  it("rejects finding without required title", () => {
    const { title: _, ...noTitle } = validFinding;
    const result = reviewFindingSchema.safeParse(noTitle);
    expect(result.success).toBe(false);
  });

  it("rejects finding without required description", () => {
    const { description: _, ...noDesc } = validFinding;
    const result = reviewFindingSchema.safeParse(noDesc);
    expect(result.success).toBe(false);
  });

  it("treats file and line as optional", () => {
    const result = reviewFindingSchema.safeParse(validFinding);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.file).toBeUndefined();
      expect(result.data.line).toBeUndefined();
    }
  });

  it("rejects non-numeric line", () => {
    const result = reviewFindingSchema.safeParse({ ...validFinding, line: "five" });
    expect(result.success).toBe(false);
  });
});

describe("codeReviewSchema", () => {
  const validReview = {
    id: "rev-1",
    projectId: "proj-1",
    provider: "replit",
    model: "gpt-4o-mini",
    findings: [],
    summary: null,
    score: null,
    codeSnippetReviewed: null,
    createdAt: Date.now(),
    completedAt: null,
    errorMessage: null,
  };

  it("accepts a valid review with defaults", () => {
    const result = codeReviewSchema.safeParse(validReview);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("pending");
    }
  });

  it("accepts a fully populated completed review", () => {
    const full = {
      ...validReview,
      status: "completed" as const,
      findings: [
        {
          id: "f1", severity: "critical" as const, category: "security" as const,
          title: "XSS vulnerability", description: "User input not sanitized",
          file: "index.tsx", line: 10, codeSnippet: "dangerouslySetInnerHTML",
          suggestion: "Use DOMPurify", autoFixAvailable: true,
        },
      ],
      summary: "Review complete",
      score: 72,
      codeSnippetReviewed: "const x = 1;",
      completedAt: Date.now(),
    };
    const result = codeReviewSchema.safeParse(full);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.findings).toHaveLength(1);
      expect(result.data.score).toBe(72);
    }
  });

  it.each(reviewStatuses)("accepts status '%s'", (status) => {
    const result = codeReviewSchema.safeParse({ ...validReview, status });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = codeReviewSchema.safeParse({ ...validReview, status: "cancelled" });
    expect(result.success).toBe(false);
  });

  it("accepts nullable fields as null", () => {
    const result = codeReviewSchema.safeParse(validReview);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.summary).toBeNull();
      expect(result.data.score).toBeNull();
      expect(result.data.completedAt).toBeNull();
      expect(result.data.errorMessage).toBeNull();
      expect(result.data.codeSnippetReviewed).toBeNull();
    }
  });

  it("rejects missing required fields", () => {
    expect(codeReviewSchema.safeParse({}).success).toBe(false);
    expect(codeReviewSchema.safeParse({ id: "x" }).success).toBe(false);
  });

  it("rejects non-numeric score", () => {
    const result = codeReviewSchema.safeParse({ ...validReview, score: "high" });
    expect(result.success).toBe(false);
  });

  it("validates nested findings within a review", () => {
    const withBadFinding = {
      ...validReview,
      findings: [{ id: "f1", severity: "invalid", category: "bug", title: "t", description: "d" }],
    };
    const result = codeReviewSchema.safeParse(withBadFinding);
    expect(result.success).toBe(false);
  });

  it("accepts review with multiple findings", () => {
    const withFindings = {
      ...validReview,
      findings: [
        { id: "f1", severity: "critical" as const, category: "bug" as const, title: "Bug 1", description: "Desc 1" },
        { id: "f2", severity: "praise" as const, category: "architecture" as const, title: "Good job", description: "Well structured" },
        { id: "f3", severity: "suggestion" as const, category: "performance" as const, title: "Optimize", description: "Could be faster", autoFixAvailable: true, suggestion: "Use memo" },
      ],
    };
    const result = codeReviewSchema.safeParse(withFindings);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.findings).toHaveLength(3);
    }
  });
});

describe("Enum arrays", () => {
  it("reviewSeverities has 4 values", () => {
    expect(reviewSeverities).toEqual(["critical", "warning", "suggestion", "praise"]);
  });

  it("reviewCategories has 8 values", () => {
    expect(reviewCategories).toEqual([
      "bug", "security", "performance", "accessibility",
      "best-practice", "error-handling", "style", "architecture",
    ]);
  });

  it("reviewStatuses has 4 values", () => {
    expect(reviewStatuses).toEqual(["pending", "running", "completed", "failed"]);
  });
});
