import { db } from "../db";
import { webhookDeliveries } from "@shared/schema";
import { eq, and, lte, lt } from "drizzle-orm";
import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";

const BACKOFF_INTERVALS_MS = [
  60_000,
  300_000,
  900_000,
  3_600_000,
  14_400_000,
];

const MAX_RETRIES_DEFAULT = 5;
const DELIVERY_TIMEOUT_MS = 10_000;

export class WebhookDeliveryService extends BaseService {
  private retryTimer: ReturnType<typeof setInterval> | null = null;

  constructor() { super("WebhookDeliveryService"); }

  destroy(): void {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }

  async deliver(
    url: string,
    payload: any,
    options?: { maxRetries?: number; jobId?: string },
  ): Promise<void> {
    if (!db) {
      logger.warn("WebhookDeliveryService: no database connection, skipping delivery", { url });
      return;
    }

    const maxRetries = options?.maxRetries ?? MAX_RETRIES_DEFAULT;
    const jobId = options?.jobId ?? `job_${Date.now()}`;
    const deliveryId = `whd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    await db.insert(webhookDeliveries).values({
      id: deliveryId,
      jobId,
      url,
      payload,
      status: "pending",
      attempts: 0,
      maxAttempts: maxRetries,
      createdAt: Date.now(),
    });

    await this.attemptDelivery(deliveryId, url, payload);
  }

  private async attemptDelivery(
    deliveryId: string,
    url: string,
    payload: any,
  ): Promise<boolean> {
    if (!db) return false;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
      });

      if (response.ok) {
        await db
          .update(webhookDeliveries)
          .set({
            status: "delivered",
            attempts: 1,
            lastAttemptAt: Date.now(),
          })
          .where(eq(webhookDeliveries.id, deliveryId));

        logger.info("Webhook delivered successfully", { deliveryId, url });
        return true;
      }

      const errorText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}: ${errorText.slice(0, 200)}`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logger.warn("Webhook delivery attempt failed", { deliveryId, url, error: errorMessage });

      const [existing] = await db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.id, deliveryId))
        .limit(1);

      if (!existing) return false;

      const newAttempts = existing.attempts + 1;
      const isExhausted = newAttempts >= existing.maxAttempts;

      await db
        .update(webhookDeliveries)
        .set({
          status: isExhausted ? "exhausted" : "failed",
          attempts: newAttempts,
          lastAttemptAt: Date.now(),
          lastError: errorMessage,
        })
        .where(eq(webhookDeliveries.id, deliveryId));

      if (isExhausted) {
        logger.error("Webhook delivery exhausted all retries", {
          deliveryId,
          url,
          attempts: newAttempts,
        });
      }

      return false;
    }
  }

  async processRetries(): Promise<void> {
    if (!db) return;

    try {
      const now = Date.now();
      const failedDeliveries = await db
        .select()
        .from(webhookDeliveries)
        .where(
          and(
            eq(webhookDeliveries.status, "failed"),
          ),
        );

      let processed = 0;
      for (const delivery of failedDeliveries) {
        if (delivery.attempts >= delivery.maxAttempts) continue;

        const backoffIndex = Math.min(delivery.attempts - 1, BACKOFF_INTERVALS_MS.length - 1);
        const backoffMs = BACKOFF_INTERVALS_MS[Math.max(0, backoffIndex)];
        const nextRetryAt = (delivery.lastAttemptAt ?? delivery.createdAt) + backoffMs;

        if (now < nextRetryAt) continue;

        logger.info("Retrying webhook delivery", {
          deliveryId: delivery.id,
          url: delivery.url,
          attempt: delivery.attempts + 1,
          maxAttempts: delivery.maxAttempts,
        });

        await this.attemptDelivery(delivery.id, delivery.url, delivery.payload);
        processed++;
      }

      if (processed > 0) {
        logger.info("Webhook retry cycle complete", { processed });
      }
    } catch (err) {
      logger.error("Error processing webhook retries", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  startRetryLoop(intervalMs: number = 30_000): void {
    if (this.retryTimer) return;

    this.retryTimer = setInterval(() => {
      this.processRetries().catch((err) => {
        logger.error("Webhook retry loop error", {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }, intervalMs);

    logger.info("Webhook delivery retry loop started", { intervalMs });
  }

  stopRetryLoop(): void {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
      logger.info("Webhook delivery retry loop stopped");
    }
  }
}

export const webhookDeliveryService = new WebhookDeliveryService();
