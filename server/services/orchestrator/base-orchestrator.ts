import { LLM_DEFAULTS, generateCompletion } from "../../llm-client";
import { LLM } from "../../lib/constants";
import { getOptimalTemperature } from "@shared/schema";
import { logger } from "../../lib/logger";
import type { LLMSettings } from "./types";

export interface LLMConfig {
  endpoint: string;
  model: string;
  temperature: number;
}

export abstract class BaseOrchestrator<TEvent> {
  protected settings: LLMSettings;
  protected aborted = false;
  protected onEvent: (event: TEvent) => void;

  constructor(settings: LLMSettings, onEvent: (event: TEvent) => void) {
    this.settings = settings;
    this.onEvent = onEvent;
  }

  abort(): void {
    this.aborted = true;
  }

  protected emit(event: TEvent): void {
    this.onEvent(event);
  }

  protected getPlannerConfig(): LLMConfig {
    if (this.settings.useDualModels) {
      const model = this.settings.plannerModel || this.settings.model || "";
      const optimalTemp = getOptimalTemperature(model, "planner");
      return {
        endpoint: this.settings.endpoint || LLM.DEFAULT_ENDPOINT,
        model,
        temperature: this.settings.plannerTemperature ?? optimalTemp,
      };
    }
    return {
      endpoint: this.settings.endpoint || LLM.DEFAULT_ENDPOINT,
      model: this.settings.model || "",
      temperature: LLM_DEFAULTS.temperature.planner,
    };
  }

  protected getBuilderConfig(): LLMConfig {
    if (this.settings.useDualModels) {
      const model = this.settings.builderModel || this.settings.model || "";
      const optimalTemp = getOptimalTemperature(model, "builder");
      return {
        endpoint: this.settings.endpoint || LLM.DEFAULT_ENDPOINT,
        model,
        temperature: this.settings.builderTemperature ?? optimalTemp,
      };
    }
    return {
      endpoint: this.settings.endpoint || LLM.DEFAULT_ENDPOINT,
      model: this.settings.model || "",
      temperature: LLM_DEFAULTS.temperature.builder,
    };
  }

  protected async createLLMCompletion(
    config: LLMConfig,
    systemPrompt: string,
    userPrompt: string,
    maxTokens: number
  ): Promise<string> {
    return generateCompletion(config, systemPrompt, userPrompt, maxTokens);
  }

  protected log(message: string, meta?: Record<string, unknown>): void {
    logger.info(message, { service: this.constructor.name, ...meta });
  }

  protected logWarn(message: string, meta?: Record<string, unknown>): void {
    logger.warn(message, { service: this.constructor.name, ...meta });
  }

  protected logError(message: string, meta?: Record<string, unknown>): void {
    logger.error(message, { service: this.constructor.name, ...meta });
  }
}
