import { getErrorMessage } from "../../lib/errors";
import { BaseService } from "../../lib/base-service";
import type { AgentJob } from "@shared/agent-types";
import { webhookDeliveryService } from "../webhook-delivery.service";

interface WebhookRegistration {
  id: string;
  url: string;
  events: Array<"completed" | "failed" | "cancelled">;
  projectId?: string;
  createdAt: number;
  secret?: string;
}

export class WebhookService extends BaseService {
  private registrations: WebhookRegistration[] = [];

  constructor() {
    super("WebhookService");
  }

  destroy(): void {
    this.registrations = [];
  }

  register(url: string, events: WebhookRegistration["events"], projectId?: string): WebhookRegistration {
    const reg: WebhookRegistration = {
      id: `wh_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      url,
      events,
      projectId,
      createdAt: Date.now(),
    };
    this.registrations.push(reg);
    this.log("Webhook registered", { id: reg.id, url, events });
    return reg;
  }

  unregister(id: string): boolean {
    const idx = this.registrations.findIndex(r => r.id === id);
    if (idx >= 0) {
      this.registrations.splice(idx, 1);
      return true;
    }
    return false;
  }

  getAll(): WebhookRegistration[] {
    return [...this.registrations];
  }

  async fire(eventType: "completed" | "failed" | "cancelled", job: AgentJob): Promise<void> {
    const matching = this.registrations.filter(r => {
      if (!r.events.includes(eventType)) return false;
      if (r.projectId && r.projectId !== job.projectId) return false;
      return true;
    });

    for (const reg of matching) {
      const payload = {
        event: eventType,
        job: {
          id: job.id,
          projectId: job.projectId,
          projectName: job.projectName,
          status: job.status,
          tokensUsed: job.tokensUsed,
          error: job.error,
          completedAt: job.completedAt,
        },
        timestamp: Date.now(),
      };

      webhookDeliveryService
        .deliver(reg.url, payload, { maxRetries: 5, jobId: job.id })
        .catch((err) => {
          this.logWarn("Webhook delivery persistence failed", {
            webhookId: reg.id,
            event: eventType,
            jobId: job.id,
            error: getErrorMessage(err),
          });
        });
    }
  }
}

export const webhookService = new WebhookService();
