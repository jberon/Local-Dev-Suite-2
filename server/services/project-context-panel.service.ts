import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface ProjectUnderstanding {
  projectId: string;
  components: string[];
  features: string[];
  colorScheme: string;
  layout: string;
  stateManagement: string[];
  interactiveElements: string[];
  dataModels: string[];
  tokensUsed: number;
  maxTokens: number;
  lastUpdated: number;
}

interface ContextBudget {
  totalTokens: number;
  systemPromptTokens: number;
  conversationTokens: number;
  ragTokens: number;
  codeContextTokens: number;
  remainingTokens: number;
  percentUsed: number;
}

class ProjectContextPanelService extends BaseService {
  private static instance: ProjectContextPanelService | undefined;
  private contexts: Map<string, ProjectUnderstanding> = new Map();

  private constructor() {
    super("ProjectContextPanelService");
  }

  static getInstance(): ProjectContextPanelService {
    if (!ProjectContextPanelService.instance) {
      ProjectContextPanelService.instance = new ProjectContextPanelService();
    }
    return ProjectContextPanelService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Project context panel service initialized");
  }

  protected async doShutdown(): Promise<void> {
    this.contexts.clear();
  }

  analyzeProject(projectId: string, code: string, messages: Array<{ role: string; content: string }>, maxTokens: number = 8192): ProjectUnderstanding {
    const components = this.extractComponents(code);
    const features = this.extractFeatures(code);
    const colorScheme = this.detectColorScheme(code);
    const layout = this.detectLayout(code);
    const stateManagement = this.extractStateManagement(code);
    const interactiveElements = this.extractInteractiveElements(code);
    const dataModels = this.extractDataModels(code);

    const codeTokens = Math.ceil(code.length / 4);
    const messageTokens = messages.reduce((sum, m) => sum + Math.ceil(m.content.length / 4), 0);
    const tokensUsed = codeTokens + messageTokens;

    const understanding: ProjectUnderstanding = {
      projectId,
      components,
      features,
      colorScheme,
      layout,
      stateManagement,
      interactiveElements,
      dataModels,
      tokensUsed,
      maxTokens,
      lastUpdated: Date.now(),
    };

    this.contexts.set(projectId, understanding);
    return understanding;
  }

  getContext(projectId: string): ProjectUnderstanding | undefined {
    return this.contexts.get(projectId);
  }

  calculateContextBudget(
    systemPrompt: string,
    conversationHistory: string,
    ragContext: string,
    codeContext: string,
    maxTokens: number = 8192
  ): ContextBudget {
    const systemTokens = Math.ceil(systemPrompt.length / 4);
    const convTokens = Math.ceil(conversationHistory.length / 4);
    const ragTokens = Math.ceil(ragContext.length / 4);
    const codeTokens = Math.ceil(codeContext.length / 4);
    const total = systemTokens + convTokens + ragTokens + codeTokens;

    return {
      totalTokens: maxTokens,
      systemPromptTokens: systemTokens,
      conversationTokens: convTokens,
      ragTokens,
      codeContextTokens: codeTokens,
      remainingTokens: Math.max(0, maxTokens - total),
      percentUsed: Math.min(100, Math.round((total / maxTokens) * 100)),
    };
  }

  generateContextSummary(projectId: string): string {
    const ctx = this.contexts.get(projectId);
    if (!ctx) return "No project context available.";

    const parts: string[] = [];

    if (ctx.components.length > 0) {
      parts.push(`Components: ${ctx.components.join(", ")}`);
    }
    if (ctx.features.length > 0) {
      parts.push(`Features: ${ctx.features.join(", ")}`);
    }
    if (ctx.colorScheme) {
      parts.push(`Color scheme: ${ctx.colorScheme}`);
    }
    if (ctx.layout) {
      parts.push(`Layout: ${ctx.layout}`);
    }
    if (ctx.stateManagement.length > 0) {
      parts.push(`State: ${ctx.stateManagement.join(", ")}`);
    }
    if (ctx.interactiveElements.length > 0) {
      parts.push(`Interactive elements: ${ctx.interactiveElements.join(", ")}`);
    }
    if (ctx.dataModels.length > 0) {
      parts.push(`Data models: ${ctx.dataModels.join(", ")}`);
    }

    return parts.join("\n");
  }

  private extractComponents(code: string): string[] {
    const components: string[] = [];
    const funcMatch = code.match(/function\s+([A-Z]\w+)\s*\(/g);
    const constMatch = code.match(/const\s+([A-Z]\w+)\s*=\s*(?:\(\)|function|\([\w,\s{}]*\)\s*=>)/g);

    if (funcMatch) {
      for (const m of funcMatch) {
        const name = m.match(/function\s+(\w+)/)?.[1];
        if (name) components.push(name);
      }
    }
    if (constMatch) {
      for (const m of constMatch) {
        const name = m.match(/const\s+(\w+)/)?.[1];
        if (name) components.push(name);
      }
    }

    return [...new Set(components)];
  }

  private extractFeatures(code: string): string[] {
    const features: string[] = [];
    const lower = code.toLowerCase();

    const featureMap: Record<string, string> = {
      "usestate": "State management",
      "useeffect": "Side effects",
      "localstorage": "Local persistence",
      "fetch(": "API integration",
      "form": "Form handling",
      "modal": "Modal/dialog",
      "dark": "Dark mode",
      "search": "Search",
      "filter": "Filtering",
      "sort": "Sorting",
      "pagination": "Pagination",
      "drag": "Drag & drop",
      "chart": "Charts/graphs",
      "table": "Data table",
      "toast": "Notifications",
      "animation": "Animations",
      "responsive": "Responsive design",
    };

    for (const [keyword, feature] of Object.entries(featureMap)) {
      if (lower.includes(keyword)) features.push(feature);
    }

    return [...new Set(features)];
  }

  private detectColorScheme(code: string): string {
    if (code.includes("dark:")) return "Dark/Light mode";
    if (/bg-blue|text-blue|border-blue/.test(code)) return "Blue-based";
    if (/bg-green|text-green|border-green/.test(code)) return "Green-based";
    if (/bg-purple|text-purple|border-purple/.test(code)) return "Purple-based";
    if (/bg-gray|text-gray|border-gray/.test(code)) return "Neutral/Gray";
    if (/bg-red|text-red|border-red/.test(code)) return "Red-based";
    return "Default";
  }

  private detectLayout(code: string): string {
    if (code.includes("grid-cols")) return "Grid layout";
    if (code.includes("flex-col") && code.includes("flex-row")) return "Flex mixed layout";
    if (code.includes("sidebar") || code.includes("Sidebar")) return "Sidebar layout";
    if (code.includes("flex")) return "Flex layout";
    return "Standard";
  }

  private extractStateManagement(code: string): string[] {
    const state: string[] = [];
    const stateMatches = code.match(/\[(\w+),\s*set\w+\]\s*=\s*(?:React\.)?useState/g);
    if (stateMatches) {
      for (const m of stateMatches) {
        const name = m.match(/\[(\w+)/)?.[1];
        if (name) state.push(name);
      }
    }
    return state;
  }

  private extractInteractiveElements(code: string): string[] {
    const elements: string[] = [];
    if (code.includes("<button") || code.includes("<Button")) elements.push("Buttons");
    if (code.includes("<input") || code.includes("<Input")) elements.push("Inputs");
    if (code.includes("<select") || code.includes("<Select")) elements.push("Selects");
    if (code.includes("<textarea") || code.includes("<Textarea")) elements.push("Textareas");
    if (code.includes("checkbox") || code.includes("Checkbox")) elements.push("Checkboxes");
    if (code.includes("<a ") || code.includes("href=")) elements.push("Links");
    return elements;
  }

  private extractDataModels(code: string): string[] {
    const models: string[] = [];
    const interfaceMatch = code.match(/(?:interface|type)\s+(\w+)\s*[={]/g);
    if (interfaceMatch) {
      for (const m of interfaceMatch) {
        const name = m.match(/(?:interface|type)\s+(\w+)/)?.[1];
        if (name && !name.startsWith("React") && !["Props", "State", "Event", "FC"].includes(name)) {
          models.push(name);
        }
      }
    }
    return models;
  }
}

export const projectContextPanelService = lazyService(() => ProjectContextPanelService.getInstance());
export type { ProjectUnderstanding, ContextBudget };
