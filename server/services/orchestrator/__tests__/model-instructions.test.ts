import { describe, it, expect, vi } from "vitest";
import { getModelInstructions } from "../model-instructions";

vi.mock("@shared/schema", () => ({
  detectModelRole: vi.fn((name: string) => {
    if (name.includes("reasoning")) return "reasoning";
    if (name.includes("coding")) return "coding";
    return "general";
  }),
}));

describe("getModelInstructions", () => {
  describe("planner role", () => {
    it("returns design mode instructions when mode is design", () => {
      const result = getModelInstructions("any-model", "planner", "design");
      expect(result).toContain("DESIGN MODE");
      expect(result).toContain("designNotes");
      expect(result).toContain("No code");
    });

    it("returns review mode instructions when mode is review", () => {
      const result = getModelInstructions("any-model", "planner", "review");
      expect(result).toContain("REVIEW MODE");
      expect(result).toContain("Principal Engineer");
      expect(result).toContain("No code");
    });

    it("returns reasoning model planning instructions for reasoning models", () => {
      const result = getModelInstructions("reasoning-model", "planner", "planning");
      expect(result).toContain("PLANNING MODE");
      expect(result).toContain("PLAN ONLY");
      expect(result).toContain("qualityProfile");
    });

    it("returns generic planner instructions for non-reasoning models", () => {
      const result = getModelInstructions("general-model", "planner", "planning");
      expect(result).toContain("structured plan");
      expect(result).toContain("qualityProfile");
    });

    it("design mode takes priority over model role", () => {
      const result = getModelInstructions("reasoning-model", "planner", "design");
      expect(result).toContain("DESIGN MODE");
      expect(result).not.toContain("PLANNING MODE");
    });

    it("review mode takes priority over model role", () => {
      const result = getModelInstructions("reasoning-model", "planner", "review");
      expect(result).toContain("REVIEW MODE");
      expect(result).not.toContain("PLANNING MODE");
    });
  });

  describe("builder role", () => {
    it("returns coding model instructions for coding models", () => {
      const result = getModelInstructions("coding-model", "builder");
      expect(result).toContain("CODING MODEL");
      expect(result).toContain("[FILE:");
      expect(result).toContain("production-ready");
    });

    it("returns generic builder instructions for non-coding models", () => {
      const result = getModelInstructions("general-model", "builder");
      expect(result).toContain("production-ready");
      expect(result).toContain("No explanations");
    });

    it("includes multi-file format instructions for coding models", () => {
      const result = getModelInstructions("coding-model", "builder");
      expect(result).toContain("[FILE: path/to/file.ext]");
    });
  });
});
