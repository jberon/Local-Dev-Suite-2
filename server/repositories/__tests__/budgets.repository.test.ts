import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), db: vi.fn() },
}));

import { BudgetsRepository } from "../budgets.repository";

describe("BudgetsRepository", () => {
  const repo = new BudgetsRepository();

  it("findByProjectId() returns null when db is null", async () => {
    const result = await repo.findByProjectId("proj-1");
    expect(result).toBeNull();
  });

  it("upsert() returns null when db is null", async () => {
    const result = await repo.upsert("proj-1", { tokenLimit: 1000, costLimit: 10 });
    expect(result).toBeNull();
  });

  it("checkBudget() returns withinBudget=true when no budget found", async () => {
    const result = await repo.checkBudget("proj-1", { tokensUsed: 500, costUsed: 5 });
    expect(result).toEqual({
      withinBudget: true,
      tokenPercent: 0,
      costPercent: 0,
    });
  });

  it("checkBudget() computes percentages when budget exists", async () => {
    const repoWithBudget = new BudgetsRepository();
    vi.spyOn(repoWithBudget, "findByProjectId").mockResolvedValue({
      id: "b-1",
      projectId: "proj-1",
      tokenLimit: 1000,
      costLimit: 50,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const result = await repoWithBudget.checkBudget("proj-1", { tokensUsed: 500, costUsed: 25 });
    expect(result.withinBudget).toBe(true);
    expect(result.tokenPercent).toBe(50);
    expect(result.costPercent).toBe(50);
  });

  it("checkBudget() returns withinBudget=false when usage exceeds limits", async () => {
    const repoOverBudget = new BudgetsRepository();
    vi.spyOn(repoOverBudget, "findByProjectId").mockResolvedValue({
      id: "b-2",
      projectId: "proj-2",
      tokenLimit: 100,
      costLimit: 10,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const result = await repoOverBudget.checkBudget("proj-2", { tokensUsed: 150, costUsed: 12 });
    expect(result.withinBudget).toBe(false);
    expect(result.tokenPercent).toBe(100);
    expect(result.costPercent).toBe(100);
  });
});
