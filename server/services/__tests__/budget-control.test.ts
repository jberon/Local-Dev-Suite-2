import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { BudgetControlService } from "../budget-control.service";

describe("BudgetControlService", () => {
  let service: BudgetControlService;

  beforeEach(() => {
    service = new BudgetControlService();
  });

  it("should return withinBudget=true when no limits are set (db is null)", async () => {
    const status = await service.checkBudget("project-1");
    expect(status.withinBudget).toBe(true);
    expect(status.warningLevel).toBe("none");
    expect(status.tokensUsed).toBe(0);
    expect(status.costUsed).toBe(0);
    expect(status.tokenLimit).toBeNull();
    expect(status.costLimit).toBeNull();
  });

  it("should return correct warning levels based on usage percentage", async () => {
    const svc = new BudgetControlService();

    vi.spyOn(svc, "getLimits").mockResolvedValue({
      id: "b1",
      projectId: "p1",
      tokenLimit: 1000,
      costLimit: 10,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    vi.spyOn(svc, "getUsage").mockResolvedValue({ tokensUsed: 500, costUsed: 5 });
    let status = await svc.checkBudget("p1");
    expect(status.warningLevel).toBe("none");
    expect(status.withinBudget).toBe(true);

    vi.spyOn(svc, "getUsage").mockResolvedValue({ tokensUsed: 850, costUsed: 1 });
    status = await svc.checkBudget("p1");
    expect(status.warningLevel).toBe("warning");
    expect(status.withinBudget).toBe(true);

    vi.spyOn(svc, "getUsage").mockResolvedValue({ tokensUsed: 960, costUsed: 1 });
    status = await svc.checkBudget("p1");
    expect(status.warningLevel).toBe("critical");
    expect(status.withinBudget).toBe(true);

    vi.spyOn(svc, "getUsage").mockResolvedValue({ tokensUsed: 1000, costUsed: 1 });
    status = await svc.checkBudget("p1");
    expect(status.warningLevel).toBe("exceeded");
    expect(status.withinBudget).toBe(false);
  });

  it("should compute token and cost percentages correctly", async () => {
    const svc = new BudgetControlService();

    vi.spyOn(svc, "getLimits").mockResolvedValue({
      id: "b1",
      projectId: "p1",
      tokenLimit: 200,
      costLimit: 50,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    vi.spyOn(svc, "getUsage").mockResolvedValue({ tokensUsed: 100, costUsed: 25 });

    const status = await svc.checkBudget("p1");
    expect(status.tokenPercent).toBe(50);
    expect(status.costPercent).toBe(50);
  });

  it("should return 0 usage when db is null", async () => {
    const usage = await service.getUsage("project-1");
    expect(usage.tokensUsed).toBe(0);
    expect(usage.costUsed).toBe(0);
  });

  it("should be a no-op for setLimits when db is null", async () => {
    await expect(service.setLimits("p1", 1000, 10)).resolves.toBeUndefined();
  });
});
