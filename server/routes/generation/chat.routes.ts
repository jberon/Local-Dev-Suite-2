import { Router } from "express";
import {
  z,
  asyncHandler,
  llmSettingsSchema,
  chatRequestSchema,
} from "./index";
import { chatRateLimit } from "../../middleware/rate-limiter";
import { chatGenerationService, SSEWriter } from "../../services/chat-generation.service";
import { logger } from "../../lib/logger";
import { getErrorMessage } from "../../lib/errors";

const refineRequestSchema = z.object({
  refinement: z.string().min(1),
  settings: llmSettingsSchema,
});

function createSSEWriter(res: any, req: any): SSEWriter {
  let isClientConnected = true;
  req.on("close", () => {
    isClientConnected = false;
  });

  return {
    write(data: Record<string, any>): void {
      if (isClientConnected) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    },
    isConnected(): boolean {
      return isClientConnected;
    },
  };
}

function setupSSEHeaders(res: any): void {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
}

export function registerChatRoutes(router: Router): void {
  router.post("/:id/chat", chatRateLimit, asyncHandler(async (req, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid chat request", details: parsed.error.errors });
    }

    const { content, settings } = parsed.data;
    const projectId = String(req.params.id);

    setupSSEHeaders(res);
    const sse = createSSEWriter(res, req);

    try {
      await chatGenerationService.handleChat(projectId, content, settings, sse);
    } catch (error: unknown) {
      logger.error("Chat error", {}, error instanceof Error ? error : new Error(String(error)));
      sse.write({ type: "error", error: getErrorMessage(error) });
    }

    res.end();
  }));

  router.post("/:id/refine", chatRateLimit, asyncHandler(async (req, res) => {
    const parsed = refineRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { refinement, settings } = parsed.data;
    const projectId = String(req.params.id);

    setupSSEHeaders(res);
    const sse = createSSEWriter(res, req);

    try {
      await chatGenerationService.handleRefine(projectId, refinement, settings, sse);
    } catch (error: unknown) {
      logger.error("Refinement error", {}, error instanceof Error ? error : new Error(String(error)));
      sse.write({ type: "error", error: getErrorMessage(error) });
    }

    res.end();
  }));
}
