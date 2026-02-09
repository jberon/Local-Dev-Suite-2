import { Router, Request, Response } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { healthAlertsService, type AlertSeverity } from "../../services/health-alerts.service";
import { createSSEConnection } from "../../lib/sse";

export function registerAlertsRoutes(router: Router): void {
  router.get("/alerts/stream", asyncHandler((req: Request, res: Response) => {
    const sse = createSSEConnection(req, res, "alerts-stream");

    const healthStatus = healthAlertsService.getHealthStatus();
    sse.send("health_status", healthStatus);

    const alertHandler = (alert: any) => {
      sse.send("alert", alert);
    };

    const healthHandler = (status: any) => {
      sse.send("health_update", status);
    };

    healthAlertsService.on("alert", alertHandler);
    healthAlertsService.on("health_update", healthHandler);

    sse.onClose(() => {
      healthAlertsService.off("alert", alertHandler);
      healthAlertsService.off("health_update", healthHandler);
    });
  }));

  router.get("/alerts", asyncHandler((req, res) => {
    const severity = req.query.severity as string | undefined;
    const acknowledged = req.query.acknowledged === "true" ? true : 
                         req.query.acknowledged === "false" ? false : undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;

    const alerts = healthAlertsService.getAlerts({ 
      severity: severity as AlertSeverity | undefined, 
      acknowledged, 
      limit 
    });
    res.json(alerts);
  }));

  router.post("/alerts/:id/acknowledge", asyncHandler((req, res) => {
    const id = req.params.id as string;
    const success = healthAlertsService.acknowledgeAlert(id);
    res.json({ success });
  }));

  router.post("/alerts/acknowledge-all", asyncHandler((_req, res) => {
    healthAlertsService.acknowledgeAllAlerts();
    res.json({ success: true });
  }));
}
