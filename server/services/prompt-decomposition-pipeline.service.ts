import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import { validateCodeSyntax } from "../routes/generation/shared";
import { lazyService } from "../lib/lazy-service";

export interface DecomposedStep {
  id: string;
  phase: "layout" | "navigation" | "pages" | "components" | "data" | "styling" | "integration";
  title: string;
  prompt: string;
  dependsOn: string[];
  validationCriteria: string[];
  status: "pending" | "in_progress" | "completed" | "failed";
  generatedCode?: string;
  errors?: string[];
}

export interface DecompositionPlan {
  id: string;
  originalPrompt: string;
  complexity: "simple" | "moderate" | "complex";
  steps: DecomposedStep[];
  currentStepIndex: number;
  estimatedSteps: number;
}

export interface DecompositionResult {
  plan: DecompositionPlan;
  isSimple: boolean;
}

const LAYOUT_KEYWORDS = ["layout", "sidebar", "header", "footer", "navigation", "nav", "menu"];
const DATA_KEYWORDS = ["database", "api", "crud", "data", "fetch", "store", "state", "list", "table"];
const AUTH_KEYWORDS = ["login", "auth", "signup", "register", "user", "account"];
const MULTI_PAGE_KEYWORDS = ["pages", "routes", "dashboard", "settings", "profile"];
const STYLING_KEYWORDS = ["dark mode", "theme", "responsive", "mobile", "animation"];

function hasKeywords(prompt: string, keywords: string[]): boolean {
  const lower = prompt.toLowerCase();
  return keywords.some(kw => lower.includes(kw));
}

function countKeywordMatches(prompt: string, keywords: string[]): number {
  const lower = prompt.toLowerCase();
  return keywords.filter(kw => lower.includes(kw)).length;
}

class PromptDecompositionPipelineService extends BaseService {
  private static instance: PromptDecompositionPipelineService;
  private plans: Map<string, DecompositionPlan> = new Map();

  private constructor() {
    super("PromptDecompositionPipelineService");
  }

  static getInstance(): PromptDecompositionPipelineService {
    if (!PromptDecompositionPipelineService.instance) {
      PromptDecompositionPipelineService.instance = new PromptDecompositionPipelineService();
    }
    return PromptDecompositionPipelineService.instance;
  }

  decomposePrompt(prompt: string): DecompositionResult {
    const { complexity } = this.getComplexityScore(prompt);
    const planId = `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    let steps: DecomposedStep[];

    if (complexity === "simple") {
      steps = this.buildSimpleSteps(prompt);
    } else if (complexity === "moderate") {
      steps = this.buildModerateSteps(prompt);
    } else {
      steps = this.buildComplexSteps(prompt);
    }

    const plan: DecompositionPlan = {
      id: planId,
      originalPrompt: prompt,
      complexity,
      steps,
      currentStepIndex: 0,
      estimatedSteps: steps.length,
    };

    this.plans.set(planId, plan);

    this.log("Prompt decomposed", {
      planId,
      complexity,
      stepCount: steps.length,
    });

    return {
      plan,
      isSimple: complexity === "simple",
    };
  }

  buildStepPrompt(step: DecomposedStep, previousCode: string, originalPrompt: string): string {
    let prompt = `You are building part of an application. The user's original request:\n"${originalPrompt}"\n\n`;

    if (previousCode) {
      prompt += `Here is the code generated from previous steps. Build on top of this:\n\`\`\`\n${previousCode}\n\`\`\`\n\n`;
    }

    prompt += `YOUR TASK (${step.phase} phase): ${step.title}\n`;
    prompt += `${step.prompt}\n\n`;

    if (step.validationCriteria.length > 0) {
      prompt += `Your output MUST satisfy these criteria:\n`;
      for (const criterion of step.validationCriteria) {
        prompt += `- ${criterion}\n`;
      }
    }

    prompt += `\nIMPORTANT: Output ONLY valid code. Preserve all existing functionality from previous steps.`;

    return prompt;
  }

  validateStep(step: DecomposedStep, code: string): { passed: boolean; errors: string[] } {
    const syntaxResult = validateCodeSyntax(code);
    const errors: string[] = [...syntaxResult.errors];

    const lower = code.toLowerCase();

    if (step.phase === "layout") {
      if (!/<div/i.test(code)) {
        errors.push("Layout step must include a container div element");
      }
    }

    if (step.phase === "navigation") {
      const hasNav = /<nav/i.test(code) || /navigation/i.test(code) || /menu/i.test(code) || /link/i.test(code) || /route/i.test(code);
      if (!hasNav) {
        errors.push("Navigation step must include navigation elements (nav, links, or routes)");
      }
    }

    if (step.phase === "components") {
      const hasComponent = /function\s+[A-Z]/i.test(code) || /const\s+[A-Z]\w+\s*=/i.test(code);
      if (!hasComponent) {
        errors.push("Components step must define at least one component");
      }
    }

    if (step.phase === "data") {
      const hasState = /useState|useReducer|useContext|state|store|fetch|api/i.test(code);
      if (!hasState) {
        errors.push("Data step must include state management or data fetching logic");
      }
    }

    if (step.phase === "pages") {
      const hasComponent = /function\s+[A-Z]/i.test(code) || /const\s+[A-Z]\w+\s*=/i.test(code);
      if (!hasComponent) {
        errors.push("Pages step must define at least one page component");
      }
    }

    return {
      passed: errors.length === 0,
      errors,
    };
  }

  mergeStepOutputs(steps: DecomposedStep[]): string {
    const completedSteps = steps.filter(s => s.status === "completed" && s.generatedCode);

    if (completedSteps.length === 0) return "";
    if (completedSteps.length === 1) return completedSteps[0].generatedCode || "";

    const componentDefinitions: string[] = [];
    const imports = new Set<string>();

    for (const step of completedSteps) {
      const code = step.generatedCode || "";
      const importMatches = code.match(/^import\s+.*$/gm) || [];
      for (const imp of importMatches) {
        imports.add(imp);
      }

      const codeWithoutImports = code.replace(/^import\s+.*$/gm, "").trim();
      const codeWithoutRender = codeWithoutImports
        .replace(/const\s+root\s*=\s*ReactDOM\.createRoot.*$/gm, "")
        .replace(/root\.render\(.*\);?$/gm, "")
        .replace(/ReactDOM\.render\(.*\);?$/gm, "")
        .trim();

      if (codeWithoutRender) {
        componentDefinitions.push(codeWithoutRender);
      }
    }

    let merged = "";

    if (imports.size > 0) {
      merged += Array.from(imports).join("\n") + "\n\n";
    }

    merged += componentDefinitions.join("\n\n");

    if (!merged.includes("function App()") && !merged.includes("const App =")) {
      merged += `\n\nfunction App() {\n  return (\n    <div>\n      {/* Merged components */}\n    </div>\n  );\n}\n`;
    }

    if (!merged.includes("createRoot") && !merged.includes("ReactDOM.render")) {
      merged += `\nconst root = ReactDOM.createRoot(document.getElementById('root'));\nroot.render(<App />);\n`;
    }

    return merged;
  }

  getComplexityScore(prompt: string): { score: number; complexity: "simple" | "moderate" | "complex"; factors: string[] } {
    const factors: string[] = [];
    let score = 0;

    const wordCount = prompt.split(/\s+/).filter(w => w.length > 0).length;
    if (wordCount < 15) {
      score += 10;
      factors.push(`Short prompt (${wordCount} words)`);
    } else if (wordCount < 40) {
      score += 30;
      factors.push(`Medium prompt (${wordCount} words)`);
    } else {
      score += 50;
      factors.push(`Long prompt (${wordCount} words)`);
    }

    const layoutCount = countKeywordMatches(prompt, LAYOUT_KEYWORDS);
    if (layoutCount > 0) {
      score += layoutCount * 5;
      factors.push(`Layout features (${layoutCount} keywords)`);
    }

    const dataCount = countKeywordMatches(prompt, DATA_KEYWORDS);
    if (dataCount > 0) {
      score += dataCount * 5;
      factors.push(`Data/API features (${dataCount} keywords)`);
    }

    const authCount = countKeywordMatches(prompt, AUTH_KEYWORDS);
    if (authCount > 0) {
      score += authCount * 8;
      factors.push(`Auth features (${authCount} keywords)`);
    }

    const pageCount = countKeywordMatches(prompt, MULTI_PAGE_KEYWORDS);
    if (pageCount > 0) {
      score += pageCount * 6;
      factors.push(`Multi-page features (${pageCount} keywords)`);
    }

    const styleCount = countKeywordMatches(prompt, STYLING_KEYWORDS);
    if (styleCount > 0) {
      score += styleCount * 3;
      factors.push(`Styling features (${styleCount} keywords)`);
    }

    score = Math.min(100, score);

    let complexity: "simple" | "moderate" | "complex";
    if (score < 25) {
      complexity = "simple";
    } else if (score < 55) {
      complexity = "moderate";
    } else {
      complexity = "complex";
    }

    return { score, complexity, factors };
  }

  getPlan(planId: string): DecompositionPlan | undefined {
    return this.plans.get(planId);
  }

  private buildSimpleSteps(prompt: string): DecomposedStep[] {
    return [
      {
        id: "step_1",
        phase: "components",
        title: "Build complete feature",
        prompt: `Build the following as a single, complete implementation: ${prompt}`,
        dependsOn: [],
        validationCriteria: [
          "Code must be syntactically valid",
          "Must include at least one component or function",
        ],
        status: "pending",
      },
    ];
  }

  private buildModerateSteps(prompt: string): DecomposedStep[] {
    return [
      {
        id: "step_1",
        phase: "layout",
        title: "App shell and navigation structure",
        prompt: `Create the app shell and navigation structure for: ${prompt}. Include a main layout container with header, content area, and any sidebar or footer as needed. Focus only on the structural layout.`,
        dependsOn: [],
        validationCriteria: [
          "Must include a container div element",
          "Must define a layout structure with header/content areas",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_2",
        phase: "components",
        title: "Individual UI components",
        prompt: `Create the individual UI components needed for: ${prompt}. Build each component as a separate function. These components will be placed inside the layout from the previous step.`,
        dependsOn: ["step_1"],
        validationCriteria: [
          "Must define at least one component",
          "Components must be reusable and self-contained",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_3",
        phase: "data",
        title: "State management and data wiring",
        prompt: `Wire up state management and data handling for: ${prompt}. Add useState, useEffect, or other state management to connect the UI components to data. Handle user interactions and data flow.`,
        dependsOn: ["step_1", "step_2"],
        validationCriteria: [
          "Must include state management (useState, useReducer, etc.)",
          "Must wire data to existing components",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
    ];
  }

  private buildComplexSteps(prompt: string): DecomposedStep[] {
    return [
      {
        id: "step_1",
        phase: "layout",
        title: "Responsive app shell with navigation",
        prompt: `Create a responsive app shell for: ${prompt}. Include a main layout with header, sidebar (if applicable), content area, and footer. Use flexbox or grid for responsive design. Focus only on the structural skeleton.`,
        dependsOn: [],
        validationCriteria: [
          "Must include a container div element",
          "Must have a responsive layout structure",
          "Must include header and content areas",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_2",
        phase: "navigation",
        title: "Routing and menu items",
        prompt: `Add routing and navigation to the app shell for: ${prompt}. Create navigation links, route definitions, and menu structure. Ensure navigation between different sections of the app.`,
        dependsOn: ["step_1"],
        validationCriteria: [
          "Must include navigation elements (nav, links, or routes)",
          "Must define route paths for different pages",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_3",
        phase: "pages",
        title: "Individual page components",
        prompt: `Create the individual page components for: ${prompt}. Each page should be a separate component that will be rendered by the routing system. Include page-specific layout and placeholder content.`,
        dependsOn: ["step_1", "step_2"],
        validationCriteria: [
          "Must define at least one page component",
          "Each page must be a complete, renderable component",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_4",
        phase: "components",
        title: "Shared UI components",
        prompt: `Create shared, reusable UI components for: ${prompt}. Build components like buttons, cards, forms, modals, and other UI elements that are used across multiple pages.`,
        dependsOn: ["step_1"],
        validationCriteria: [
          "Must define at least one reusable component",
          "Components must be self-contained with their own props",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_5",
        phase: "data",
        title: "State management and API integration",
        prompt: `Add state management and data integration for: ${prompt}. Wire up useState, useEffect, context, or other state patterns. Connect components to data sources, handle API calls, and manage application state.`,
        dependsOn: ["step_3", "step_4"],
        validationCriteria: [
          "Must include state management hooks or patterns",
          "Must handle data flow between components",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
      {
        id: "step_6",
        phase: "styling",
        title: "Theme and responsive styling",
        prompt: `Add final styling, theming, and responsive tweaks for: ${prompt}. Apply consistent colors, typography, spacing, hover states, and ensure the app looks polished on different screen sizes.`,
        dependsOn: ["step_1", "step_2", "step_3", "step_4", "step_5"],
        validationCriteria: [
          "Must include styling (CSS classes, inline styles, or styled-components)",
          "Code must be syntactically valid",
        ],
        status: "pending",
      },
    ];
  }

  destroy(): void {
    this.plans.clear();
    this.log("PromptDecompositionPipelineService destroyed");
  }
}

export const promptDecompositionPipelineService = lazyService(() => PromptDecompositionPipelineService.getInstance());
