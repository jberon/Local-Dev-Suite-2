import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), db: vi.fn() },
}));

import { FeedbackRepository } from "../feedback.repository";

describe("FeedbackRepository", () => {
  const repo = new FeedbackRepository();

  it("create() returns null when db is null", async () => {
    const result = await repo.create({
      jobId: "job-1",
      projectId: "proj-1",
      rating: "positive",
      comment: "Great",
    } as any);
    expect(result).toBeNull();
  });

  it("findByJobId() returns null when db is null", async () => {
    const result = await repo.findByJobId("job-1");
    expect(result).toBeNull();
  });

  it("findByProjectId() returns empty array when db is null", async () => {
    const result = await repo.findByProjectId("proj-1");
    expect(result).toEqual([]);
  });

  it("getStats() returns zeroed stats when db is null", async () => {
    const stats = await repo.getStats();
    expect(stats).toEqual({
      total: 0,
      positive: 0,
      negative: 0,
      positiveRate: 0,
    });
  });
});
