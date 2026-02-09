import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { FeedbackService } from "../agent-queue/feedback-service";

describe("FeedbackService", () => {
  let service: FeedbackService;

  beforeEach(() => {
    service = new FeedbackService();
  });

  it("should submit feedback", () => {
    const entry = service.submit("job1", "project1", "positive", "Great work!");
    expect(entry.jobId).toBe("job1");
    expect(entry.rating).toBe("positive");
    expect(entry.comment).toBe("Great work!");
  });

  it("should update existing feedback for same job", () => {
    service.submit("job1", "project1", "positive");
    const updated = service.submit("job1", "project1", "negative", "Actually not so good");
    expect(updated.rating).toBe("negative");
    expect(updated.comment).toBe("Actually not so good");
  });

  it("should retrieve feedback by job", () => {
    service.submit("job1", "project1", "positive");
    expect(service.getForJob("job1")).toBeDefined();
    expect(service.getForJob("unknown")).toBeUndefined();
  });

  it("should retrieve feedback by project", () => {
    service.submit("job1", "project1", "positive");
    service.submit("job2", "project1", "negative");
    service.submit("job3", "project2", "positive");
    expect(service.getForProject("project1")).toHaveLength(2);
    expect(service.getForProject("project2")).toHaveLength(1);
  });

  it("should compute stats", () => {
    service.submit("job1", "p1", "positive");
    service.submit("job2", "p1", "positive");
    service.submit("job3", "p1", "negative");
    const stats = service.getStats();
    expect(stats.total).toBe(3);
    expect(stats.positive).toBe(2);
    expect(stats.negative).toBe(1);
    expect(stats.positiveRate).toBe(67);
  });

  it("should handle empty state", () => {
    const stats = service.getStats();
    expect(stats.total).toBe(0);
    expect(stats.positiveRate).toBe(0);
  });
});
