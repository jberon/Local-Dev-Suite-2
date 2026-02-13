import OpenAI from "openai";
import {
  isReplitIntegrationAvailable,
  getCloudSettings,
  isCloudProviderActive,
  getActiveLLMClient,
} from "../llm-client";

export interface ReviewClientResult {
  client: OpenAI;
  provider: string;
  model: string;
}

export function getReviewClient(): ReviewClientResult | null {
  if (isReplitIntegrationAvailable()) {
    const client = new OpenAI({
      apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY!,
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL!,
      timeout: 120000,
    });
    return { client, provider: "replit", model: "gpt-4o-mini" };
  }

  if (isCloudProviderActive()) {
    const settings = getCloudSettings();
    const { client } = getActiveLLMClient();
    return { client, provider: settings.provider, model: settings.model || "unknown" };
  }

  return null;
}
