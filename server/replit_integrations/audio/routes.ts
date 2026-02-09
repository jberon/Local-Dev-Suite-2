import { getErrorMessage } from "../../lib/errors";
import express, { type Express, type Request, type Response } from "express";
import { chatStorage } from "../chat/storage";
import { openai, speechToText, ensureCompatibleFormat } from "./client";
import { logger } from "../../lib/logger";
import { createSSEConnection } from "../../lib/sse";

interface AudioDelta {
  audio?: { data?: string; transcript?: string; id?: string };
  content?: string;
  role?: string;
}

const audioBodyParser = express.json({ limit: "50mb" });

export function registerAudioRoutes(app: Express): void {
  app.get("/api/conversations", async (req: Request, res: Response) => {
    try {
      const conversations = await chatStorage.getAllConversations();
      res.json(conversations);
    } catch (error) {
      logger.error("Error fetching conversations", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id));
      const conversation = await chatStorage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const messages = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages });
    } catch (error) {
      logger.error("Error fetching conversation", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    try {
      const { title } = req.body;
      const conversation = await chatStorage.createConversation(title || "New Chat");
      res.status(201).json(conversation);
    } catch (error) {
      logger.error("Error creating conversation", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id));
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting conversation", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", audioBodyParser, async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(String(req.params.id));
      const { audio, voice = "alloy" } = req.body;

      if (!audio) {
        return res.status(400).json({ error: "Audio data (base64) is required" });
      }

      const rawBuffer = Buffer.from(audio, "base64");
      const { buffer: audioBuffer, format: inputFormat } = await ensureCompatibleFormat(rawBuffer);

      const userTranscript = await speechToText(audioBuffer, inputFormat);

      await chatStorage.createMessage(conversationId, "user", userTranscript);

      const existingMessages = await chatStorage.getMessagesByConversation(conversationId);
      const chatHistory = existingMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      const sse = createSSEConnection(req, res, "audio-voice-stream");
      const abortController = new AbortController();

      sse.onClose(() => {
        abortController.abort();
      });

      sse.sendData({ type: "user_transcript", data: userTranscript });

      const stream = await openai.chat.completions.create({
        model: "gpt-audio",
        modalities: ["text", "audio"],
        audio: { voice, format: "pcm16" },
        messages: chatHistory,
        stream: true,
      }, { signal: abortController.signal });

      let assistantTranscript = "";

      for await (const chunk of stream) {
        if (!sse.isConnected()) break;
        const delta = chunk.choices?.[0]?.delta as AudioDelta;
        if (!delta) continue;

        if (delta?.audio?.transcript) {
          assistantTranscript += delta.audio.transcript;
          sse.sendData({ type: "transcript", data: delta.audio.transcript });
        }

        if (delta?.audio?.data) {
          sse.sendData({ type: "audio", data: delta.audio.data });
        }
      }

      await chatStorage.createMessage(conversationId, "assistant", assistantTranscript);

      sse.sendData({ type: "done", transcript: assistantTranscript });
      sse.close();
    } catch (error) {
      logger.error("Error processing voice message", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to process voice message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to process voice message" });
      }
    }
  });
}
