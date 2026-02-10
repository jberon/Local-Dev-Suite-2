import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/health-alerts.service", () => ({
  healthAlertsService: {
    getHealthStatus: vi.fn(),
    getAlerts: vi.fn(),
    acknowledgeAlert: vi.fn(),
    acknowledgeAllAlerts: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../lib/sse", () => ({
  createSSEConnection: vi.fn(() => ({
    send: vi.fn(),
    onClose: vi.fn(),
  })),
}));

import { healthAlertsService } from "../../services/health-alerts.service";
import { registerAlertsRoutes } from "../optimization/alerts.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerAlertsRoutes(router);
  app.use(router);
  return app;
}

describe("alerts routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /alerts", () => {
    it("should return alerts list", async () => {
      const mockAlerts = [{ id: "1", message: "test alert", severity: "warning" }];
      vi.mocked(healthAlertsService.getAlerts).mockReturnValue(mockAlerts as any);

      const res = await request(app).get("/alerts");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockAlerts);
    });

    it("should pass query filters to service", async () => {
      vi.mocked(healthAlertsService.getAlerts).mockReturnValue([]);

      await request(app).get("/alerts?severity=critical&acknowledged=true&limit=5");
      expect(healthAlertsService.getAlerts).toHaveBeenCalledWith({
        severity: "critical",
        acknowledged: true,
        limit: 5,
      });
    });

    it("should handle acknowledged=false filter", async () => {
      vi.mocked(healthAlertsService.getAlerts).mockReturnValue([]);

      await request(app).get("/alerts?acknowledged=false");
      expect(healthAlertsService.getAlerts).toHaveBeenCalledWith({
        severity: undefined,
        acknowledged: false,
        limit: undefined,
      });
    });
  });

  describe("POST /alerts/:id/acknowledge", () => {
    it("should acknowledge an alert", async () => {
      vi.mocked(healthAlertsService.acknowledgeAlert).mockReturnValue(true);

      const res = await request(app).post("/alerts/alert-1/acknowledge");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect(healthAlertsService.acknowledgeAlert).toHaveBeenCalledWith("alert-1");
    });

    it("should return false when alert not found", async () => {
      vi.mocked(healthAlertsService.acknowledgeAlert).mockReturnValue(false);

      const res = await request(app).post("/alerts/nonexistent/acknowledge");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: false });
    });
  });

  describe("POST /alerts/acknowledge-all", () => {
    it("should acknowledge all alerts", async () => {
      vi.mocked(healthAlertsService.acknowledgeAllAlerts).mockReturnValue(undefined as any);

      const res = await request(app).post("/alerts/acknowledge-all");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });
});
