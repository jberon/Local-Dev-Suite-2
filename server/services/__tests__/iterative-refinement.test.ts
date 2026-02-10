import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { iterativeRefinementService } from "../iterative-refinement.service";

describe("IterativeRefinementService", () => {
  const service = iterativeRefinementService;

  it("should classify style refinement", () => {
    const result = service.classifyRefinement("change the color to blue", "<div>Hello</div>");
    expect(result.type).toBe("style");
    expect(result.suggestedApproach).toBe("surgical");
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("should classify add-feature refinement", () => {
    const result = service.classifyRefinement("add a search bar", "<div>App</div>");
    expect(result.type).toBe("add-feature");
    expect(result.suggestedApproach).toBe("section-rewrite");
  });

  it("should classify fix-bug refinement", () => {
    const result = service.classifyRefinement("fix the broken button", "<button>Click</button>");
    expect(result.type).toBe("fix-bug");
    expect(result.suggestedApproach).toBe("surgical");
  });

  it("should classify remove refinement", () => {
    const result = service.classifyRefinement("remove the footer section", "<footer>Footer</footer>");
    expect(result.type).toBe("remove");
  });

  it("should classify restructure refinement", () => {
    const result = service.classifyRefinement("reorganize the layout", "<div>content</div>");
    expect(result.type).toBe("restructure");
    expect(result.suggestedApproach).toBe("section-rewrite");
  });

  it("should default to full-regeneration for unclassifiable input", () => {
    const result = service.classifyRefinement("xyz abc 123", "<div>content</div>");
    expect(result.type).toBe("full-regeneration");
    expect(result.suggestedApproach).toBe("full-rewrite");
    expect(result.confidence).toBeLessThanOrEqual(0.5);
  });

  it("should extract target elements from message", () => {
    const result = service.classifyRefinement("change the button color", "<button>Click</button>");
    expect(result.targetElements).toContain("button");
  });

  it("should build refinement prompt for surgical approach", () => {
    const classification = service.classifyRefinement("change color to red", "<div>Hello</div>");
    const prompt = service.buildRefinementPrompt(classification, "change color to red", "<div>Hello</div>");
    expect(prompt).toContain("surgical");
    expect(prompt).toContain("change color to red");
  });

  it("should build refinement prompt for section-rewrite approach", () => {
    const classification = {
      type: "add-feature" as const,
      confidence: 0.8,
      targetElements: ["form"],
      description: "Feature addition",
      suggestedApproach: "section-rewrite" as const,
    };
    const prompt = service.buildRefinementPrompt(classification, "add a form", "<div>App</div>");
    expect(prompt).toContain("rewriting a section");
  });

  it("should build refinement prompt for full-rewrite approach", () => {
    const classification = {
      type: "full-regeneration" as const,
      confidence: 0.3,
      targetElements: [],
      description: "Full regeneration",
      suggestedApproach: "full-rewrite" as const,
    };
    const prompt = service.buildRefinementPrompt(classification, "redo everything", "<div>Old</div>");
    expect(prompt).toContain("regenerating code");
  });

  it("should apply refinement and compute diff", () => {
    const original = "line1\nline2\nline3";
    const refined = "line1\nline2-modified\nline3\nline4";
    const result = service.applyRefinement(original, refined);
    expect(result.code).toBe(refined);
    expect(result.linesModified).toBe(1);
    expect(result.linesAdded).toBe(1);
    expect(result.linesRemoved).toBe(0);
  });

  it("should detect removed lines", () => {
    const original = "line1\nline2\nline3";
    const refined = "line1\nline2";
    const result = service.applyRefinement(original, refined);
    expect(result.linesRemoved).toBe(1);
  });

  it("should record refinement", () => {
    const classification = {
      type: "style" as const,
      confidence: 0.9,
      targetElements: ["button"],
      description: "Style change",
      suggestedApproach: "surgical" as const,
    };
    service.recordRefinement("proj-ir-1", "change color", classification, 5, true);
    const history = service.getProjectHistory("proj-ir-1");
    expect(history).toBeDefined();
    expect(history!.refinements.length).toBeGreaterThanOrEqual(1);
  });

  it("should return undefined for unknown project history", () => {
    expect(service.getProjectHistory("unknown-ir-proj")).toBeUndefined();
  });

  it("should compute stats with refinements", () => {
    const classification = {
      type: "style" as const,
      confidence: 0.9,
      targetElements: [],
      description: "Style change",
      suggestedApproach: "surgical" as const,
    };
    service.recordRefinement("proj-ir-2", "msg1", classification, 10, true);
    service.recordRefinement("proj-ir-2", "msg2", classification, 5, false);
    const stats = service.getStats();
    expect(stats.totalRefinements).toBeGreaterThanOrEqual(2);
    expect(stats.typeDistribution["style"]).toBeGreaterThanOrEqual(2);
  });
});
