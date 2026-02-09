import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { feedbackLoopService } from "../feedback-loop.service";

describe("FeedbackLoopService", () => {
  it("should process positive feedback and increase weight", async () => {
    await feedbackLoopService.processFeedback({
      jobId: "job-1",
      rating: "positive",
      modelUsed: "gpt-4-test",
      templateUsed: "react-app-test",
    });

    const weights = await feedbackLoopService.getAdjustedWeights();
    expect(weights.modelWeights["gpt-4-test"]).toBeGreaterThan(1.0);
    expect(weights.templateWeights["react-app-test"]).toBeGreaterThan(1.0);
  });

  it("should process negative feedback and decrease weight", async () => {
    await feedbackLoopService.processFeedback({
      jobId: "job-2",
      rating: "negative",
      modelUsed: "gpt-3-test",
      templateUsed: "vue-app-test",
    });

    const weights = await feedbackLoopService.getAdjustedWeights();
    expect(weights.modelWeights["gpt-3-test"]).toBeLessThan(1.0);
    expect(weights.templateWeights["vue-app-test"]).toBeLessThan(1.0);
  });

  it("should converge weight upward with mostly positive feedback", async () => {
    const modelKey = "claude-converge-test";
    for (let i = 0; i < 8; i++) {
      await feedbackLoopService.processFeedback({
        jobId: `job-pos-${i}`,
        rating: "positive",
        modelUsed: modelKey,
      });
    }
    for (let i = 0; i < 2; i++) {
      await feedbackLoopService.processFeedback({
        jobId: `job-neg-${i}`,
        rating: "negative",
        modelUsed: modelKey,
      });
    }

    const weights = await feedbackLoopService.getAdjustedWeights();
    expect(weights.modelWeights[modelKey]).toBeGreaterThan(1.0);
  });

  it("should return valid weight structure from getAdjustedWeights", async () => {
    const weights = await feedbackLoopService.getAdjustedWeights();
    expect(weights).toHaveProperty("templateWeights");
    expect(weights).toHaveProperty("modelWeights");
  });

  it("should clamp weights within min/max bounds", async () => {
    const modelKey = "super-model-test";
    for (let i = 0; i < 50; i++) {
      await feedbackLoopService.processFeedback({
        jobId: `job-clamp-${i}`,
        rating: "positive",
        modelUsed: modelKey,
      });
    }

    const weights = await feedbackLoopService.getAdjustedWeights();
    expect(weights.modelWeights[modelKey]).toBeLessThanOrEqual(3.0);
    expect(weights.modelWeights[modelKey]).toBeGreaterThanOrEqual(0.1);
  });
});
