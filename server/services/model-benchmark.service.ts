import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface BenchmarkTask {
  id: string;
  name: string;
  category: "basic" | "intermediate" | "advanced";
  prompt: string;
  expectedFeatures: string[];
  maxScore: number;
  timeoutMs: number;
}

interface TaskResult {
  taskId: string;
  taskName: string;
  category: string;
  score: number;
  maxScore: number;
  syntaxValid: boolean;
  featuresMatched: string[];
  featuresMissed: string[];
  generationTimeMs: number;
  codeLength: number;
  errors: string[];
}

interface BenchmarkReport {
  modelName: string;
  timestamp: number;
  overallScore: number;
  maxPossibleScore: number;
  percentage: number;
  grade: string;
  categoryScores: Record<string, { score: number; max: number; percentage: number }>;
  taskResults: TaskResult[];
  recommendations: string[];
  suggestedSettings: {
    temperature: number;
    maxTokens: number;
    useMultiPass: boolean;
    useBestOfN: boolean;
  };
  durationMs: number;
}

const BENCHMARK_TASKS: BenchmarkTask[] = [
  {
    id: "basic-1",
    name: "Simple Counter",
    category: "basic",
    prompt: "Create a simple counter component with increment and decrement buttons and a display showing the current count.",
    expectedFeatures: ["useState", "button", "onClick", "increment", "decrement"],
    maxScore: 10,
    timeoutMs: 30000,
  },
  {
    id: "basic-2",
    name: "Static Card",
    category: "basic",
    prompt: "Create a profile card component showing a user name, email, and avatar placeholder with Tailwind CSS styling.",
    expectedFeatures: ["className", "text-", "rounded", "shadow", "flex"],
    maxScore: 10,
    timeoutMs: 30000,
  },
  {
    id: "basic-3",
    name: "Toggle Switch",
    category: "basic",
    prompt: "Create a toggle switch component that changes between on and off states with visual feedback.",
    expectedFeatures: ["useState", "onClick", "toggle", "bg-", "transition"],
    maxScore: 10,
    timeoutMs: 30000,
  },
  {
    id: "intermediate-1",
    name: "Todo List",
    category: "intermediate",
    prompt: "Create a todo list component with add, complete, and delete functionality. Include an input field and a list of items.",
    expectedFeatures: ["useState", "input", "onChange", "filter", "map", "onClick", "delete"],
    maxScore: 15,
    timeoutMs: 45000,
  },
  {
    id: "intermediate-2",
    name: "Search Filter",
    category: "intermediate",
    prompt: "Create a searchable list component with a search input that filters items in real-time. Include at least 5 sample items.",
    expectedFeatures: ["useState", "input", "onChange", "filter", "toLowerCase", "includes", "map"],
    maxScore: 15,
    timeoutMs: 45000,
  },
  {
    id: "intermediate-3",
    name: "Form with Validation",
    category: "intermediate",
    prompt: "Create a contact form with name, email, and message fields. Add client-side validation (required fields, email format) and show error messages.",
    expectedFeatures: ["useState", "form", "onSubmit", "input", "validation", "error", "email"],
    maxScore: 15,
    timeoutMs: 45000,
  },
  {
    id: "intermediate-4",
    name: "Tabs Component",
    category: "intermediate",
    prompt: "Create a tabs component with 3 tabs, each showing different content. Highlight the active tab and show its content below.",
    expectedFeatures: ["useState", "onClick", "active", "tab", "content", "map"],
    maxScore: 15,
    timeoutMs: 45000,
  },
  {
    id: "advanced-1",
    name: "Data Table",
    category: "advanced",
    prompt: "Create a data table component with sortable columns, pagination (5 items per page), and at least 15 rows of sample data.",
    expectedFeatures: ["useState", "sort", "page", "slice", "table", "th", "td", "map", "pagination"],
    maxScore: 20,
    timeoutMs: 60000,
  },
  {
    id: "advanced-2",
    name: "Shopping Cart",
    category: "advanced",
    prompt: "Create a simple shopping cart with a product list (at least 4 products with name, price, image placeholder), add to cart, quantity adjustment, and total calculation.",
    expectedFeatures: ["useState", "cart", "price", "quantity", "total", "add", "remove", "map"],
    maxScore: 20,
    timeoutMs: 60000,
  },
  {
    id: "advanced-3",
    name: "Multi-step Wizard",
    category: "advanced",
    prompt: "Create a multi-step form wizard with 3 steps (Personal Info, Preferences, Confirmation), progress indicator, next/back navigation, and a summary on the final step.",
    expectedFeatures: ["useState", "step", "next", "back", "progress", "form", "input", "summary"],
    maxScore: 20,
    timeoutMs: 60000,
  },
];

class ModelBenchmarkService extends BaseService {
  private static instance: ModelBenchmarkService | undefined;
  private reports: Map<string, BenchmarkReport> = new Map();

  private constructor() {
    super("ModelBenchmarkService");
  }

  static getInstance(): ModelBenchmarkService {
    if (!ModelBenchmarkService.instance) {
      ModelBenchmarkService.instance = new ModelBenchmarkService();
    }
    return ModelBenchmarkService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Model benchmark service initialized", { taskCount: BENCHMARK_TASKS.length });
  }

  protected async doShutdown(): Promise<void> {
    this.reports.clear();
  }

  getTasks(): BenchmarkTask[] {
    return BENCHMARK_TASKS;
  }

  getTaskById(id: string): BenchmarkTask | undefined {
    return BENCHMARK_TASKS.find(t => t.id === id);
  }

  scoreTaskResult(taskId: string, generatedCode: string, generationTimeMs: number): TaskResult {
    const task = BENCHMARK_TASKS.find(t => t.id === taskId);
    if (!task) {
      return {
        taskId,
        taskName: "Unknown",
        category: "basic",
        score: 0,
        maxScore: 0,
        syntaxValid: false,
        featuresMatched: [],
        featuresMissed: [],
        generationTimeMs,
        codeLength: generatedCode.length,
        errors: ["Task not found"],
      };
    }

    const codeLower = generatedCode.toLowerCase();
    const featuresMatched: string[] = [];
    const featuresMissed: string[] = [];

    for (const feature of task.expectedFeatures) {
      if (codeLower.includes(feature.toLowerCase())) {
        featuresMatched.push(feature);
      } else {
        featuresMissed.push(feature);
      }
    }

    const syntaxValid = this.checkBasicSyntax(generatedCode);
    const errors: string[] = [];

    if (!syntaxValid) errors.push("Code has syntax issues");
    if (generatedCode.length < 50) errors.push("Code is too short");
    if (!generatedCode.includes("return")) errors.push("No return statement found");

    const featureRatio = task.expectedFeatures.length > 0
      ? featuresMatched.length / task.expectedFeatures.length
      : 0;

    let score = 0;
    score += featureRatio * (task.maxScore * 0.5);
    if (syntaxValid) score += task.maxScore * 0.2;
    if (generatedCode.includes("<") && generatedCode.includes(">")) score += task.maxScore * 0.15;
    if (generatedCode.length >= 200) score += task.maxScore * 0.1;
    if (errors.length === 0) score += task.maxScore * 0.05;

    return {
      taskId: task.id,
      taskName: task.name,
      category: task.category,
      score: Math.round(score * 10) / 10,
      maxScore: task.maxScore,
      syntaxValid,
      featuresMatched,
      featuresMissed,
      generationTimeMs,
      codeLength: generatedCode.length,
      errors,
    };
  }

  generateReport(modelName: string, taskResults: TaskResult[]): BenchmarkReport {
    const totalScore = taskResults.reduce((sum, r) => sum + r.score, 0);
    const maxScore = taskResults.reduce((sum, r) => sum + r.maxScore, 0);
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    const durationMs = taskResults.reduce((sum, r) => sum + r.generationTimeMs, 0);

    const categoryScores: Record<string, { score: number; max: number; percentage: number }> = {};
    for (const result of taskResults) {
      if (!categoryScores[result.category]) {
        categoryScores[result.category] = { score: 0, max: 0, percentage: 0 };
      }
      categoryScores[result.category].score += result.score;
      categoryScores[result.category].max += result.maxScore;
    }
    for (const cat of Object.values(categoryScores)) {
      cat.percentage = cat.max > 0 ? Math.round((cat.score / cat.max) * 100) : 0;
    }

    const grade = this.calculateGrade(percentage);
    const recommendations = this.generateRecommendations(percentage, categoryScores, taskResults);
    const suggestedSettings = this.suggestSettings(percentage, categoryScores);

    const report: BenchmarkReport = {
      modelName,
      timestamp: Date.now(),
      overallScore: Math.round(totalScore * 10) / 10,
      maxPossibleScore: maxScore,
      percentage,
      grade,
      categoryScores,
      taskResults,
      recommendations,
      suggestedSettings,
      durationMs,
    };

    this.reports.set(modelName, report);
    this.log("Benchmark report generated", { modelName, percentage, grade });

    return report;
  }

  getReport(modelName: string): BenchmarkReport | undefined {
    return this.reports.get(modelName);
  }

  getAllReports(): BenchmarkReport[] {
    return Array.from(this.reports.values());
  }

  private checkBasicSyntax(code: string): boolean {
    let braceCount = 0;
    let parenCount = 0;
    for (const char of code) {
      if (char === "{") braceCount++;
      if (char === "}") braceCount--;
      if (char === "(") parenCount++;
      if (char === ")") parenCount--;
      if (braceCount < 0 || parenCount < 0) return false;
    }
    return braceCount === 0 && parenCount === 0;
  }

  private calculateGrade(percentage: number): string {
    if (percentage >= 90) return "A+";
    if (percentage >= 85) return "A";
    if (percentage >= 80) return "A-";
    if (percentage >= 75) return "B+";
    if (percentage >= 70) return "B";
    if (percentage >= 65) return "B-";
    if (percentage >= 60) return "C+";
    if (percentage >= 55) return "C";
    if (percentage >= 50) return "C-";
    if (percentage >= 40) return "D";
    return "F";
  }

  private generateRecommendations(
    percentage: number,
    categoryScores: Record<string, { score: number; max: number; percentage: number }>,
    taskResults: TaskResult[]
  ): string[] {
    const recs: string[] = [];

    if (percentage < 40) {
      recs.push("Consider upgrading to a larger model (13B+ parameters) for code generation tasks");
      recs.push("Enable Best-of-N generation (3-5 candidates) to improve output quality");
      recs.push("Use template-first generation to provide structural guidance");
    } else if (percentage < 60) {
      recs.push("Enable multi-pass generation for complex tasks");
      recs.push("Consider Best-of-N generation (3 candidates) for intermediate and advanced tasks");
      recs.push("Models like DeepSeek-Coder-V2 or Qwen2.5-Coder typically score 15-20 points higher");
    } else if (percentage < 75) {
      recs.push("Good performance. Enable multi-pass for advanced tasks only");
      recs.push("Consider Best-of-N for complex prompts to push quality higher");
    } else {
      recs.push("Excellent performance. Standard generation should work well for most tasks");
    }

    const basicScore = categoryScores["basic"]?.percentage || 0;
    const advancedScore = categoryScores["advanced"]?.percentage || 0;

    if (basicScore < 60) {
      recs.push("Basic tasks underperforming - try lowering temperature to 0.1-0.2 for simple tasks");
    }
    if (advancedScore < 50 && basicScore > 70) {
      recs.push("Strong at basics but struggles with complexity - enable prompt decomposition for complex tasks");
    }

    const slowTasks = taskResults.filter(r => r.generationTimeMs > 30000);
    if (slowTasks.length > 3) {
      recs.push("Generation is slow - consider reducing max_tokens or using a quantized model for faster inference");
    }

    return recs;
  }

  private suggestSettings(
    percentage: number,
    categoryScores: Record<string, { score: number; max: number; percentage: number }>
  ): BenchmarkReport["suggestedSettings"] {
    if (percentage >= 75) {
      return { temperature: 0.3, maxTokens: 4096, useMultiPass: false, useBestOfN: false };
    }
    if (percentage >= 60) {
      return { temperature: 0.25, maxTokens: 6144, useMultiPass: true, useBestOfN: false };
    }
    if (percentage >= 40) {
      return { temperature: 0.2, maxTokens: 8192, useMultiPass: true, useBestOfN: true };
    }
    return { temperature: 0.15, maxTokens: 8192, useMultiPass: true, useBestOfN: true };
  }
}

export const modelBenchmarkService = lazyService(() => ModelBenchmarkService.getInstance());
export type { BenchmarkTask, TaskResult, BenchmarkReport };
