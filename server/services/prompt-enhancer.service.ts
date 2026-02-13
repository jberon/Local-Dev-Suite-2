import { BaseService, ManagedMap } from "../lib/base-service";
import { storage } from "../storage";
import { feedbackLearningService } from "./feedback-learning.service";
import { smartContextService } from "./smart-context.service";
import { projectStateService } from "./project-state.service";
import { logger } from "../lib/logger";
import { lazyService } from "../lib/lazy-service";

export interface PromptEnhancement {
  enhancedSystemPrompt: string;
  projectContext: string;
  techStack: string[];
  patterns: string[];
  guardrails: string[];
  memoryContext: string;
  tokenEstimate: number;
}

interface DetectedTechStack {
  framework: string;
  styling: string[];
  stateManagement: string[];
  routing: string[];
  dataFetching: string[];
  ui: string[];
  other: string[];
}

class PromptEnhancerService extends BaseService {
  private static instance: PromptEnhancerService;
  private cache: ManagedMap<string, PromptEnhancement>;

  private constructor() {
    super("PromptEnhancerService");
    this.cache = this.createManagedMap<string, PromptEnhancement>({ maxSize: 100, strategy: "lru" });
  }

  static getInstance(): PromptEnhancerService {
    if (!PromptEnhancerService.instance) {
      PromptEnhancerService.instance = new PromptEnhancerService();
    }
    return PromptEnhancerService.instance;
  }

  async enhance(
    projectId: string,
    userPrompt: string,
    baseSystemPrompt: string
  ): Promise<PromptEnhancement> {
    try {
      const cacheKey = `${projectId}:${userPrompt.slice(0, 100)}`;
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return { ...cached, enhancedSystemPrompt: baseSystemPrompt + cached.enhancedSystemPrompt.slice(baseSystemPrompt.length) };
      }

      const project = await storage.getProject(projectId);

      const techStack = this.detectTechStack(project?.generatedCode);
      const codePatterns = this.extractCodePatterns(project?.generatedCode);
      const memoryContext = this.buildMemoryContext(projectId);
      const learnedPatterns = this.getLearnedGuardrails(projectId);
      const stateContext = this.buildStateContext(projectId);
      const projectContext = this.buildProjectContext(project, techStack, codePatterns);

      const guardrails = [...learnedPatterns];
      const patterns = codePatterns;

      const contextSections: string[] = [baseSystemPrompt];

      if (projectContext) {
        contextSections.push(`\n## PROJECT CONTEXT\n${projectContext}`);
      }

      if (techStack.framework || techStack.styling.length > 0) {
        const techSummary = this.formatTechStack(techStack);
        contextSections.push(`\n## DETECTED TECH STACK\n${techSummary}\nMaintain consistency with the existing technology choices.`);
      }

      if (patterns.length > 0) {
        contextSections.push(`\n## CODE PATTERNS IN USE\nFollow these existing patterns for consistency:\n${patterns.map(p => `- ${p}`).join('\n')}`);
      }

      if (memoryContext) {
        contextSections.push(`\n## CONVERSATION MEMORY\n${memoryContext}`);
      }

      if (guardrails.length > 0) {
        contextSections.push(`\n## QUALITY GUARDRAILS\nBased on past reviews and feedback, ensure:\n${guardrails.map(g => `- ${g}`).join('\n')}`);
      }

      if (stateContext) {
        contextSections.push(`\n## PROJECT STATE\n${stateContext}`);
      }

      const enhancedSystemPrompt = contextSections.join('\n');

      const tokenEstimate = Math.ceil(enhancedSystemPrompt.length / 4);

      this.log("Prompt enhanced", {
        projectId,
        techStackDetected: techStack.framework || "none",
        patternsFound: patterns.length,
        guardrailsApplied: guardrails.length,
        hasMemory: !!memoryContext,
        tokenEstimate
      });

      const result: PromptEnhancement = {
        enhancedSystemPrompt,
        projectContext: projectContext || "",
        techStack: [techStack.framework, ...techStack.styling, ...techStack.stateManagement, ...techStack.ui].filter(Boolean),
        patterns,
        guardrails,
        memoryContext: memoryContext || "",
        tokenEstimate
      };

      this.cache.set(cacheKey, result);
      return result;
    } catch (err: unknown) {
      this.logError("Enhancement failed, returning base prompt", { projectId, error: err instanceof Error ? err.message : String(err) });
      return {
        enhancedSystemPrompt: baseSystemPrompt,
        projectContext: "",
        techStack: [],
        patterns: [],
        guardrails: [],
        memoryContext: "",
        tokenEstimate: Math.ceil(baseSystemPrompt.length / 4)
      };
    }
  }

  private detectTechStack(code?: string): DetectedTechStack {
    const stack: DetectedTechStack = {
      framework: "",
      styling: [],
      stateManagement: [],
      routing: [],
      dataFetching: [],
      ui: [],
      other: []
    };

    if (!code) return stack;

    if (code.includes("import React") || code.includes("from 'react'") || code.includes('from "react"') || code.includes("useState") || code.includes("useEffect")) {
      stack.framework = "React";
    }
    if (code.includes("from 'vue'") || code.includes('from "vue"')) {
      stack.framework = "Vue";
    }
    if (code.includes("from 'svelte'") || code.includes('from "svelte"')) {
      stack.framework = "Svelte";
    }

    if (code.includes("tailwind") || code.includes("className=\"") && code.match(/className="[^"]*\b(flex|grid|bg-|text-|p-|m-)\b/)) {
      stack.styling.push("Tailwind CSS");
    }
    if (code.includes("styled-components") || code.includes("styled.")) {
      stack.styling.push("Styled Components");
    }
    if (code.includes("css-modules") || code.match(/import\s+\w+\s+from\s+['"][^'"]+\.module\.css['"]/)) {
      stack.styling.push("CSS Modules");
    }
    if (code.includes("@emotion") || code.includes("css`")) {
      stack.styling.push("Emotion");
    }

    if (code.includes("zustand") || code.includes("create(") && code.includes("set(")) {
      stack.stateManagement.push("Zustand");
    }
    if (code.includes("redux") || code.includes("useDispatch") || code.includes("useSelector")) {
      stack.stateManagement.push("Redux");
    }
    if (code.includes("@tanstack/react-query") || code.includes("useQuery") || code.includes("useMutation")) {
      stack.stateManagement.push("TanStack Query");
    }
    if (code.includes("useContext") || code.includes("createContext")) {
      stack.stateManagement.push("React Context");
    }

    if (code.includes("react-router") || code.includes("BrowserRouter") || code.includes("useNavigate")) {
      stack.routing.push("React Router");
    }
    if (code.includes("wouter") || code.includes("useLocation") || code.includes("useRoute")) {
      stack.routing.push("Wouter");
    }

    if (code.includes("axios")) {
      stack.dataFetching.push("Axios");
    }
    if (code.includes("fetch(") || code.includes("fetch(`")) {
      stack.dataFetching.push("Fetch API");
    }
    if (code.includes("swr") || code.includes("useSWR")) {
      stack.dataFetching.push("SWR");
    }

    if (code.includes("@shadcn") || code.includes("shadcn") || code.includes("@/components/ui/")) {
      stack.ui.push("Shadcn UI");
    }
    if (code.includes("@mui") || code.includes("@material-ui")) {
      stack.ui.push("Material UI");
    }
    if (code.includes("@chakra-ui") || code.includes("ChakraProvider")) {
      stack.ui.push("Chakra UI");
    }
    if (code.includes("lucide-react") || code.includes("from 'lucide-react'")) {
      stack.ui.push("Lucide Icons");
    }
    if (code.includes("framer-motion") || code.includes("motion.")) {
      stack.ui.push("Framer Motion");
    }

    if (code.includes("zod") || code.includes("z.object") || code.includes("z.string")) {
      stack.other.push("Zod validation");
    }
    if (code.includes("react-hook-form") || code.includes("useForm")) {
      stack.other.push("React Hook Form");
    }

    return stack;
  }

  private extractCodePatterns(code?: string): string[] {
    if (!code || code.length < 100) return [];

    const patterns: string[] = [];

    if (code.match(/export\s+(?:default\s+)?function\s+\w+/g)) {
      patterns.push("Uses function component declarations (not arrow functions)");
    } else if (code.match(/(?:export\s+)?const\s+\w+\s*[=:]\s*(?:\([^)]*\)|[^=])\s*=>/g)) {
      patterns.push("Uses arrow function components");
    }

    if (code.includes("interface ") || code.includes("type ")) {
      patterns.push("Uses TypeScript interfaces/types for props and data");
    }

    if (code.includes("try {") && code.includes("catch")) {
      patterns.push("Uses try-catch error handling");
    }
    if (code.includes("ErrorBoundary") || code.includes("error-boundary")) {
      patterns.push("Uses Error Boundaries");
    }

    if (code.includes("isLoading") || code.includes("loading") || code.includes("Skeleton") || code.includes("Spinner")) {
      patterns.push("Implements loading states");
    }

    if (code.match(/\b(sm:|md:|lg:|xl:|2xl:)/)) {
      patterns.push("Uses responsive breakpoints");
    }

    if (code.includes("dark:") || code.includes("darkMode") || code.includes("theme")) {
      patterns.push("Supports dark mode");
    }

    const hookMatches = code.match(/function\s+use[A-Z]\w+/g);
    if (hookMatches && hookMatches.length > 0) {
      patterns.push(`Uses custom hooks (${hookMatches.slice(0, 3).map(h => h.replace("function ", "")).join(", ")})`);
    }

    if (code.match(/const\s+\[(\w+),\s*set\1\]/g)) {
      patterns.push("Uses useState with conventional setter naming");
    }

    return patterns;
  }

  private buildMemoryContext(projectId: string): string {
    const memory = smartContextService.getProjectMemory(projectId);
    if (!memory) return "";

    const parts: string[] = [];

    if (memory.keyDecisions.length > 0) {
      parts.push(`Key decisions made:\n${memory.keyDecisions.slice(-5).map(d => `- ${d}`).join('\n')}`);
    }

    if (Object.keys(memory.userPreferences).length > 0) {
      const prefs = Object.entries(memory.userPreferences).slice(0, 5);
      parts.push(`User preferences:\n${prefs.map(([k, v]) => `- ${k}: ${v}`).join('\n')}`);
    }

    if (memory.errorsEncountered.length > 0) {
      parts.push(`Previous errors to avoid:\n${memory.errorsEncountered.slice(-3).map(e => `- ${e}`).join('\n')}`);
    }

    if (memory.successfulPatterns.length > 0) {
      parts.push(`Successful patterns:\n${memory.successfulPatterns.slice(-3).map(p => `- ${p}`).join('\n')}`);
    }

    return parts.join('\n\n');
  }

  private getLearnedGuardrails(projectId: string): string[] {
    const guardrails: string[] = [];

    const patterns = feedbackLearningService.getProjectPatterns(projectId);
    const highConfidence = patterns.filter(p => p.confidence >= 0.5);

    for (const pattern of highConfidence.slice(0, 5)) {
      if (pattern.replacement) {
        guardrails.push(`${pattern.pattern}: use ${pattern.replacement}`);
      } else {
        guardrails.push(pattern.pattern.replace(/_/g, ' '));
      }
    }

    return guardrails;
  }

  private buildStateContext(projectId: string): string {
    const state = projectStateService.getState(projectId);
    if (!state) return "";

    const parts: string[] = [];

    const builtFeatures = state.features.filter(f => f.status === "built" || f.status === "modified");
    if (builtFeatures.length > 0) {
      parts.push(`Features already built: ${builtFeatures.map(f => f.name).join(', ')}`);
    }

    if (!state.health.renders) {
      parts.push(`WARNING: Current code has rendering issues: ${state.health.errors.join(', ')}`);
    }

    if (state.totalGenerations > 0 || state.totalRefinements > 0) {
      parts.push(`Project history: ${state.totalGenerations} generation(s), ${state.totalRefinements} refinement(s)`);
    }

    return parts.join('\n');
  }

  private buildProjectContext(project: any, techStack: DetectedTechStack, patterns: string[]): string {
    if (!project) return "";

    const parts: string[] = [];

    if (project.name) {
      parts.push(`Project: ${project.name}`);
    }
    if (project.description) {
      parts.push(`Description: ${project.description}`);
    }

    if (project.generatedCode) {
      const lineCount = project.generatedCode.split('\n').length;
      parts.push(`Current codebase: ${lineCount} lines`);
    }

    if (project.generatedFiles && Array.isArray(project.generatedFiles) && project.generatedFiles.length > 0) {
      parts.push(`File structure: ${project.generatedFiles.map((f: any) => f.path || f.filename).join(', ')}`);
    }

    if (project.dataModel?.entities?.length > 0) {
      parts.push(`Data model: ${project.dataModel.entities.map((e: any) => e.name).join(', ')}`);
    }

    return parts.join('\n');
  }

  private formatTechStack(stack: DetectedTechStack): string {
    const parts: string[] = [];
    if (stack.framework) parts.push(`Framework: ${stack.framework}`);
    if (stack.styling.length > 0) parts.push(`Styling: ${stack.styling.join(', ')}`);
    if (stack.stateManagement.length > 0) parts.push(`State: ${stack.stateManagement.join(', ')}`);
    if (stack.routing.length > 0) parts.push(`Routing: ${stack.routing.join(', ')}`);
    if (stack.dataFetching.length > 0) parts.push(`Data: ${stack.dataFetching.join(', ')}`);
    if (stack.ui.length > 0) parts.push(`UI: ${stack.ui.join(', ')}`);
    if (stack.other.length > 0) parts.push(`Other: ${stack.other.join(', ')}`);
    return parts.join('\n');
  }

  destroy(): void {
    this.cache.clear();
    this.log("PromptEnhancerService shut down");
  }
}

export const promptEnhancerService = lazyService(() => PromptEnhancerService.getInstance());
