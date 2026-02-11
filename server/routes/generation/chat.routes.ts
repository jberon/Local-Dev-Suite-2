import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { llmSettingsSchema } from "@shared/schema";
import { chatRequestSchema } from "./shared";
import { chatRateLimit } from "../../middleware/rate-limiter";
import { chatGenerationService, SSEWriter } from "../../services/chat-generation.service";
import { logger } from "../../lib/logger";
import { getErrorMessage } from "../../lib/errors";
import { createSSEConnection } from "../../lib/sse";

const refineRequestSchema = z.object({
  refinement: z.string().min(1),
  settings: llmSettingsSchema,
});

export function registerChatRoutes(router: Router): void {
  router.post("/:id/chat", chatRateLimit, asyncHandler(async (req, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid chat request", details: parsed.error.errors });
    }

    const { content, settings } = parsed.data;
    const projectId = String(req.params.id);

    const sse = createSSEConnection(req, res, "chat");
    const abortController = new AbortController();

    sse.onClose(() => {
      abortController.abort();
    });

    const writer: SSEWriter = {
      write(data: Record<string, any>): void { sse.sendData(data); },
      isConnected(): boolean { return sse.isConnected(); },
      signal: abortController.signal,
    };

    try {
      await chatGenerationService.handleChat(projectId, content, settings, writer);
    } catch (error: unknown) {
      logger.error("Chat error", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      writer.write({ type: "error", error: getErrorMessage(error) });
    }

    sse.close();
  }));

  router.post("/:id/refine", chatRateLimit, asyncHandler(async (req, res) => {
    const parsed = refineRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { refinement, settings } = parsed.data;
    const projectId = String(req.params.id);

    const sse = createSSEConnection(req, res, "refine");
    const abortController = new AbortController();

    sse.onClose(() => {
      abortController.abort();
    });

    const writer: SSEWriter = {
      write(data: Record<string, any>): void { sse.sendData(data); },
      isConnected(): boolean { return sse.isConnected(); },
      signal: abortController.signal,
    };

    try {
      await chatGenerationService.handleRefine(projectId, refinement, settings, writer);
    } catch (error: unknown) {
      logger.error("Refinement error", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      writer.write({ type: "error", error: getErrorMessage(error) });
    }

    sse.close();
  }));
}
