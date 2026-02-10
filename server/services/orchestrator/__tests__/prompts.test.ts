import { describe, it, expect } from "vitest";
import {
  PLANNING_PROMPT,
  BUILDING_PROMPT,
  FIX_PROMPT,
  DIAGNOSIS_PROMPT,
  REVIEW_PROMPT,
} from "../prompts";

describe("orchestrator prompts", () => {
  describe("PLANNING_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(typeof PLANNING_PROMPT).toBe("string");
      expect(PLANNING_PROMPT.length).toBeGreaterThan(0);
    });

    it("contains quality profile definitions", () => {
      expect(PLANNING_PROMPT).toContain("prototype");
      expect(PLANNING_PROMPT).toContain("demo");
      expect(PLANNING_PROMPT).toContain("production");
    });

    it("requests JSON output", () => {
      expect(PLANNING_PROMPT).toContain("JSON");
    });

    it("defines expected response fields", () => {
      expect(PLANNING_PROMPT).toContain("summary");
      expect(PLANNING_PROMPT).toContain("architecture");
      expect(PLANNING_PROMPT).toContain("qualityProfile");
      expect(PLANNING_PROMPT).toContain("tasks");
      expect(PLANNING_PROMPT).toContain("searchNeeded");
    });

    it("defines task types", () => {
      expect(PLANNING_PROMPT).toContain("build");
      expect(PLANNING_PROMPT).toContain("validate");
      expect(PLANNING_PROMPT).toContain("review");
    });
  });

  describe("BUILDING_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(typeof BUILDING_PROMPT).toBe("string");
      expect(BUILDING_PROMPT.length).toBeGreaterThan(0);
    });

    it("includes context and plan placeholders", () => {
      expect(BUILDING_PROMPT).toContain("{context}");
      expect(BUILDING_PROMPT).toContain("{plan}");
    });

    it("specifies React requirements", () => {
      expect(BUILDING_PROMPT).toContain("React");
    });
  });

  describe("FIX_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(typeof FIX_PROMPT).toBe("string");
      expect(FIX_PROMPT.length).toBeGreaterThan(0);
    });

    it("includes errors and code placeholders", () => {
      expect(FIX_PROMPT).toContain("{errors}");
      expect(FIX_PROMPT).toContain("{code}");
    });
  });

  describe("DIAGNOSIS_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(typeof DIAGNOSIS_PROMPT).toBe("string");
      expect(DIAGNOSIS_PROMPT.length).toBeGreaterThan(0);
    });

    it("includes errors and codeSnippet placeholders", () => {
      expect(DIAGNOSIS_PROMPT).toContain("{errors}");
      expect(DIAGNOSIS_PROMPT).toContain("{codeSnippet}");
    });
  });

  describe("REVIEW_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(typeof REVIEW_PROMPT).toBe("string");
      expect(REVIEW_PROMPT.length).toBeGreaterThan(0);
    });

    it("includes planSummary and qualityProfile placeholders", () => {
      expect(REVIEW_PROMPT).toContain("{planSummary}");
      expect(REVIEW_PROMPT).toContain("{qualityProfile}");
      expect(REVIEW_PROMPT).toContain("{code}");
    });

    it("requests JSON output", () => {
      expect(REVIEW_PROMPT).toContain("JSON");
    });

    it("defines review response fields", () => {
      expect(REVIEW_PROMPT).toContain("summary");
      expect(REVIEW_PROMPT).toContain("strengths");
      expect(REVIEW_PROMPT).toContain("issues");
      expect(REVIEW_PROMPT).toContain("recommendations");
    });

    it("specifies severity levels", () => {
      expect(REVIEW_PROMPT).toContain("high");
      expect(REVIEW_PROMPT).toContain("medium");
      expect(REVIEW_PROMPT).toContain("low");
    });
  });

  describe("all prompts are distinct", () => {
    it("no two prompts are the same", () => {
      const prompts = [PLANNING_PROMPT, BUILDING_PROMPT, FIX_PROMPT, DIAGNOSIS_PROMPT, REVIEW_PROMPT];
      const unique = new Set(prompts);
      expect(unique.size).toBe(prompts.length);
    });
  });
});
