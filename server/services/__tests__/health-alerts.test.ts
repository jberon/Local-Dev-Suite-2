import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../model-provider.service", () => ({
  modelProviderService: {
    getResourceStatus: vi.fn(() => ({
      queuedRequests: 0,
      estimatedWaitMs: 0,
    })),
    getMemoryPressure: vi.fn(() => ({ usage: 0.3 })),
    getCacheStats: vi.fn(() => ({ hitRate: 0.5, size: 10 })),
  },
}));
vi.mock("../resilience.service", () => ({
  resilienceService: {
    getStats: vi.fn(() => ({
      circuitBreakers: {},
    })),
  },
}));

import { HealthAlertsService } from "../health-alerts.service";
import { modelProviderService } from "../model-provider.service";

describe("HealthAlertsService", () => {
  let service: HealthAlertsService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    (HealthAlertsService as any).instance = undefined;
    service = HealthAlertsService.getInstance();
  });

  afterEach(() => {
    service.destroy();
    vi.useRealTimers();
  });

  it("should return singleton instance", () => {
    const instance2 = HealthAlertsService.getInstance();
    expect(instance2).toBe(service);
  });

  it("should create an alert", () => {
    const alert = service.createAlert("generation_error", "warning", "Test error");

    expect(alert).toBeDefined();
    expect(alert.type).toBe("generation_error");
    expect(alert.severity).toBe("warning");
    expect(alert.message).toBe("Test error");
    expect(alert.acknowledged).toBe(false);
    expect(alert.id).toContain("alert-");
  });

  it("should deduplicate identical alerts within 30s", () => {
    const alert1 = service.createAlert("generation_error", "warning", "Same error");
    const alert2 = service.createAlert("generation_error", "warning", "Same error");

    expect(alert1.id).toBe(alert2.id);
  });

  it("should not deduplicate alerts with different types", () => {
    const alert1 = service.createAlert("generation_error", "warning", "Error 1");
    const alert2 = service.createAlert("validation_failure", "warning", "Error 2");

    expect(alert1.id).not.toBe(alert2.id);
  });

  it("should acknowledge an alert by id", () => {
    const alert = service.createAlert("cache_cleared", "info", "Cache cleared");

    const result = service.acknowledgeAlert(alert.id);

    expect(result).toBe(true);
    const alerts = service.getAlerts({ acknowledged: true });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].id).toBe(alert.id);
  });

  it("should return false for unknown alert id", () => {
    const result = service.acknowledgeAlert("nonexistent");
    expect(result).toBe(false);
  });

  it("should acknowledge all alerts", () => {
    service.createAlert("generation_error", "warning", "Error 1");
    vi.advanceTimersByTime(31000);
    service.createAlert("validation_failure", "info", "Validation");

    service.acknowledgeAllAlerts();

    const unacked = service.getAlerts({ acknowledged: false });
    expect(unacked).toHaveLength(0);
  });

  it("should filter alerts by severity", () => {
    service.createAlert("generation_error", "warning", "Warning");
    vi.advanceTimersByTime(31000);
    service.createAlert("high_memory_pressure", "critical", "Critical");

    const warnings = service.getAlerts({ severity: "warning" });
    expect(warnings).toHaveLength(1);
    expect(warnings[0].severity).toBe("warning");

    const criticals = service.getAlerts({ severity: "critical" });
    expect(criticals).toHaveLength(1);
  });

  it("should limit returned alerts", () => {
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(31000);
      service.createAlert("generation_error", "warning", `Error ${i}`);
    }

    const limited = service.getAlerts({ limit: 2 });
    expect(limited).toHaveLength(2);
  });

  it("should count unacknowledged alerts", () => {
    service.createAlert("generation_error", "warning", "Error 1");
    vi.advanceTimersByTime(31000);
    service.createAlert("validation_failure", "info", "Validation");

    expect(service.getUnacknowledgedCount()).toBe(2);

    const alerts = service.getAlerts();
    service.acknowledgeAlert(alerts[0].id);
    expect(service.getUnacknowledgedCount()).toBe(1);
  });

  it("should trim alerts to maxAlerts", () => {
    for (let i = 0; i < 110; i++) {
      vi.advanceTimersByTime(31000);
      service.createAlert("generation_error", "warning", `Error ${i}`);
    }

    const all = service.getAlerts();
    expect(all.length).toBeLessThanOrEqual(100);
  });

  it("should notify hot swap", () => {
    service.notifyHotSwap("model-a", "model-b", "Performance");

    const alerts = service.getAlerts({ severity: "info" });
    const swapAlert = alerts.find(a => a.type === "model_hot_swap");
    expect(swapAlert).toBeDefined();
    expect(swapAlert!.message).toContain("model-a");
    expect(swapAlert!.message).toContain("model-b");
  });

  it("should notify generation error", () => {
    service.notifyGenerationError("timeout", { requestId: "r1" });

    const alerts = service.getAlerts({ severity: "warning" });
    const errorAlert = alerts.find(a => a.type === "generation_error");
    expect(errorAlert).toBeDefined();
    expect(errorAlert!.details).toEqual({ requestId: "r1" });
  });

  it("should notify validation failure", () => {
    service.notifyValidationFailure(3, 5);

    const alerts = service.getAlerts();
    const validationAlert = alerts.find(a => a.type === "validation_failure");
    expect(validationAlert).toBeDefined();
    expect(validationAlert!.message).toContain("3 errors");
  });

  it("should return healthy status when everything is normal", () => {
    const status = service.getHealthStatus();

    expect(status).toBeDefined();
    expect(status.overall).toBe("healthy");
    expect(status.components.llm).toBe("healthy");
    expect(status.components.memory).toBe("healthy");
    expect(status.components.queue).toBe("healthy");
    expect(status.lastUpdated).toBeGreaterThan(0);
  });

  it("should emit alert event on create", () => {
    const listener = vi.fn();
    service.on("alert", listener);

    service.createAlert("cache_cleared", "info", "Test");

    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ type: "cache_cleared" }));

    service.off("alert", listener);
  });

  it("should stop monitoring on destroy", () => {
    service.destroy();
    expect(() => service.getAlerts()).not.toThrow();
  });

  it("should detect critical memory in health check", () => {
    vi.mocked(modelProviderService.getMemoryPressure).mockReturnValue({ usage: 0.95 } as any);

    vi.advanceTimersByTime(6000);

    const alerts = service.getAlerts({ severity: "critical" });
    expect(alerts.some(a => a.type === "high_memory_pressure")).toBe(true);
  });

  it("should detect queue backlog in health check", () => {
    vi.mocked(modelProviderService.getResourceStatus).mockReturnValue({
      queuedRequests: 12,
      estimatedWaitMs: 5000,
    } as any);

    vi.advanceTimersByTime(6000);

    const alerts = service.getAlerts({ severity: "critical" });
    expect(alerts.some(a => a.type === "queue_backlog")).toBe(true);
  });

  it("should store alert details", () => {
    const details = { key: "value", count: 42 };
    const alert = service.createAlert("system_health", "info", "System check", details);

    expect(alert.details).toEqual(details);
  });
});
