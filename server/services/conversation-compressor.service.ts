import { BaseService } from "../lib/base-service";

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

interface CompressorConfig {
  enabled: boolean;
  maxMessages: number;
  maxTokens: number;
  preserveRecentCount: number;
}

interface CompressionResult {
  originalMessages: number;
  compressedMessages: number;
  compressionRatio: number;
  preservedCriticalInfo: string[];
}

interface CompressedConversation {
  messages: Message[];
  summary: string;
  compressionResult: CompressionResult;
}

class ConversationCompressorService extends BaseService {
  private static instance: ConversationCompressorService;
  private config: CompressorConfig = {
    enabled: true,
    maxMessages: 50,
    maxTokens: 8192,
    preserveRecentCount: 5,
  };

  private constructor() {
    super("ConversationCompressorService");
  }

  static getInstance(): ConversationCompressorService {
    if (!ConversationCompressorService.instance) {
      ConversationCompressorService.instance = new ConversationCompressorService();
    }
    return ConversationCompressorService.instance;
  }

  destroy(): void {
    this.log("Shutting down ConversationCompressorService");
  }

  configure(partial: Partial<CompressorConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  shouldCompress(messages: Message[]): boolean {
    if (!this.config.enabled) return false;
    if (messages.length > this.config.maxMessages) return true;
    const totalTokens = messages.reduce((s, m) => s + this.estimateTokens(m.content), 0);
    return totalTokens > this.config.maxTokens;
  }

  compressConversation(messages: Message[]): CompressedConversation {
    if (!this.shouldCompress(messages)) {
      return {
        messages,
        summary: "",
        compressionResult: {
          originalMessages: messages.length,
          compressedMessages: messages.length,
          compressionRatio: 1.0,
          preservedCriticalInfo: [],
        },
      };
    }

    const recentCount = Math.min(this.config.preserveRecentCount, messages.length);
    const recentMessages = messages.slice(-recentCount);
    const olderMessages = messages.slice(0, -recentCount);

    const criticalInfo: string[] = [];
    const securityKeywords = ["secret", "key", "token", "api key", "secur", "password", "auth"];
    const dbKeywords = ["database", "schema", "migration", "table"];

    for (const msg of olderMessages) {
      const lower = msg.content.toLowerCase();
      if (securityKeywords.some((kw) => lower.includes(kw))) {
        criticalInfo.push(`Security: ${msg.content.slice(0, 100)}`);
      }
      if (dbKeywords.some((kw) => lower.includes(kw))) {
        criticalInfo.push(`Database: ${msg.content.slice(0, 100)}`);
      }
    }

    const keyPoints = olderMessages
      .filter((m) => m.role === "user")
      .map((m) => m.content.slice(0, 80))
      .slice(0, 5);

    const summaryText = [
      "## Previous Conversation Summary",
      "",
      "Key points discussed:",
      ...keyPoints.map((p) => `- ${p}`),
      ...(criticalInfo.length > 0
        ? ["", "Critical info:", ...criticalInfo.map((c) => `- ${c}`)]
        : []),
    ].join("\n");

    const summaryMessage: Message = {
      role: "system",
      content: summaryText,
    };

    const compressedMessages = [summaryMessage, ...recentMessages];

    return {
      messages: compressedMessages,
      summary: summaryText,
      compressionResult: {
        originalMessages: messages.length,
        compressedMessages: compressedMessages.length,
        compressionRatio: compressedMessages.length / messages.length,
        preservedCriticalInfo: criticalInfo,
      },
    };
  }

  compressIncrementally(previous: CompressedConversation, newMessages: Message[]): CompressedConversation {
    const allMessages = [...previous.messages, ...newMessages];
    return this.compressConversation(allMessages);
  }
}

export const conversationCompressorService = ConversationCompressorService.getInstance();
