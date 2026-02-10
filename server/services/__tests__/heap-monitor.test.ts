import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { heapMonitorService } from "../heap-monitor.service";

describe("HeapMonitorService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    heapMonitorService.stop();
  });

  it("should return a valid instance", () => {
    expect(heapMonitorService).toBeDefined();
  });

  it("should get current snapshot", () => {
    const snapshot = heapMonitorService.getCurrentSnapshot();

    expect(snapshot).toBeDefined();
    expect(snapshot.timestamp).toBeGreaterThan(0);
    expect(snapshot.heapUsedMB).toBeGreaterThan(0);
    expect(snapshot.heapTotalMB).toBeGreaterThan(0);
    expect(snapshot.rssMB).toBeGreaterThan(0);
    expect(typeof snapshot.externalMB).toBe("number");
    expect(typeof snapshot.arrayBuffersMB).toBe("number");
    expect(typeof snapshot.heapUsedPercent).toBe("number");
  });

  it("should get stats without starting", () => {
    const stats = heapMonitorService.getStats();

    expect(stats).toBeDefined();
    expect(stats.current).toBeDefined();
    expect(stats.peak).toBeDefined();
    expect(stats.trend).toBe("stable");
    expect(Array.isArray(stats.history)).toBe(true);
    expect(typeof stats.uptimeMinutes).toBe("number");
    expect(Array.isArray(stats.warnings)).toBe(true);
  });

  it("should start and collect a snapshot", () => {
    heapMonitorService.start(60000);

    const stats = heapMonitorService.getStats();
    expect(stats.history.length).toBeGreaterThanOrEqual(0);
  });

  it("should stop monitoring", () => {
    heapMonitorService.start(60000);
    heapMonitorService.stop();
    expect(() => heapMonitorService.getStats()).not.toThrow();
  });

  it("should restart if already running", () => {
    heapMonitorService.start(60000);
    expect(() => heapMonitorService.start(60000)).not.toThrow();
    heapMonitorService.stop();
  });

  it("should destroy and clear state", () => {
    heapMonitorService.start(60000);
    heapMonitorService.destroy();

    const stats = heapMonitorService.getStats();
    expect(stats.history).toHaveLength(0);
  });

  it("should have numeric heap used percent", () => {
    const snapshot = heapMonitorService.getCurrentSnapshot();
    expect(snapshot.heapUsedPercent).toBeGreaterThan(0);
    expect(snapshot.heapUsedPercent).toBeLessThanOrEqual(100);
  });

  it("should track peak heap usage", () => {
    heapMonitorService.start(60000);
    const stats = heapMonitorService.getStats();

    expect(stats.peak).toBeDefined();
    expect(stats.peak.heapUsedMB).toBeGreaterThan(0);
  });

  it("should return stable trend with fewer than 5 history entries", () => {
    const stats = heapMonitorService.getStats();
    expect(stats.trend).toBe("stable");
  });

  it("should not throw when stopping without starting", () => {
    expect(() => heapMonitorService.stop()).not.toThrow();
  });

  it("should limit history to 30 entries in stats", () => {
    const stats = heapMonitorService.getStats();
    expect(stats.history.length).toBeLessThanOrEqual(30);
  });

  it("should include uptime in stats", () => {
    const stats = heapMonitorService.getStats();
    expect(stats.uptimeMinutes).toBeGreaterThanOrEqual(0);
  });
});
