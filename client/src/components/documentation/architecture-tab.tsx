import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Brain,
  Shield,
  Workflow,
  Boxes,
  Cpu,
  Target,
  TrendingUp,
  Gauge,
  Microscope,
  Database,
  Cog,
  Network,
  Code,
} from "lucide-react";
import { ArchSection, SubSystem } from "./shared-components";

export function ArchitectureTab() {
  return (
    <div className="space-y-6">
      <Card className="overflow-visible">
        <div className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Network className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-arch-overview">Platform Overview</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            LocalForge is a systems-architecture-first AI code generator. Rather than relying on frontier-class models, it compensates for smaller local LLMs through intelligent closed-loop systems: error prevention, automated quality analysis, dependency-aware context management, and outcome-driven learning. The result is production-quality code from 7B-30B parameter models running on consumer hardware.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="text-center p-3 rounded-md bg-muted/30">
              <div className="text-xl font-bold text-foreground" data-testid="stat-backend-services">110+</div>
              <div className="text-xs text-muted-foreground">Backend Services</div>
            </div>
            <div className="text-center p-3 rounded-md bg-muted/30">
              <div className="text-xl font-bold text-foreground" data-testid="stat-api-endpoints">200+</div>
              <div className="text-xs text-muted-foreground">API Endpoints</div>
            </div>
            <div className="text-center p-3 rounded-md bg-muted/30">
              <div className="text-xl font-bold text-foreground" data-testid="stat-intelligence-services">6</div>
              <div className="text-xs text-muted-foreground">Intelligence Services</div>
            </div>
            <div className="text-center p-3 rounded-md bg-muted/30">
              <div className="text-xl font-bold text-foreground" data-testid="stat-quality-passes">5</div>
              <div className="text-xs text-muted-foreground">Quality Passes</div>
            </div>
          </div>
        </div>
      </Card>

      <ArchSection
        icon={Brain}
        title="Intelligence Engine v2"
        description="Six interconnected services that learn from every generation to continuously improve code quality. Each service uses weighted exponential decay scoring for temporal relevance."
        testId="section-arch-intelligence"
      >
        <SubSystem title="Learning & Optimization" items={[
          { name: "OutcomeLearningService", detail: "Tracks generation outcomes (quality scores, test results, user acceptance) per model/taskType with weighted decay. Continuously recalculates model performance for optimal routing." },
          { name: "AdaptiveDecompositionService", detail: "Learns which prompt decomposition strategies (step count, granularity, merge/split thresholds) work best per model. Model-size aware: 3B/7B models get finer-grained chunking." },
          { name: "CrossProjectKnowledgeService", detail: "Extracts reusable patterns (hooks, API routes, components, auth flows) from successful generations (quality > 60). Searchable library auto-injects relevant patterns into future prompts." },
        ]} />
        <SubSystem title="Risk Prevention & Context" items={[
          { name: "PredictiveErrorPreventionService", detail: "Scans prompts before generation against 15+ risk patterns (complex-state, async-fetch, auth-flow, websocket, file-upload). Injects preventive scaffolding for high-risk prompts. Learns new patterns from outcomes." },
          { name: "SemanticContextService", detail: "Builds embedding indices over project files. Tries LM Studio embeddings first, falls back to TF-IDF (256-dim word-hash vectors). Retrieves most relevant code chunks by cosine similarity for generation context." },
          { name: "SpeculativeGenerationService", detail: "Generates 2-5 candidate solutions in parallel with diversity modes (temperature/model/prompt variation). Evaluates each with syntax, type, import, and completeness checks. Auto-selects best." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Shield}
        title="Code Quality Pipeline"
        description="A deterministic multi-pass analysis system that fixes common errors without LLM calls, producing a quality score. Extracted into 5 focused analysis modules for maintainability."
        testId="section-arch-quality"
      >
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-xs font-medium text-foreground">Pass 1: Structural Analysis</p>
              <p className="text-xs text-muted-foreground mt-1">Validates code structure, bracket matching, function signatures, and module boundaries</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-xs font-medium text-foreground">Pass 2: React/JSX Validation</p>
              <p className="text-xs text-muted-foreground mt-1">Checks component structure, hook rules, JSX syntax, prop types, and rendering patterns</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-xs font-medium text-foreground">Pass 3: Import Resolution</p>
              <p className="text-xs text-muted-foreground mt-1">Validates import/export relationships, detects circular dependencies, resolves module paths</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-xs font-medium text-foreground">Pass 4: Completeness Check</p>
              <p className="text-xs text-muted-foreground mt-1">Identifies incomplete implementations, missing error handling, unfinished TODO markers</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30 sm:col-span-2">
              <p className="text-xs font-medium text-foreground">Pass 5: LLM Cleanup</p>
              <p className="text-xs text-muted-foreground mt-1">Removes LLM artifacts (markdown fences, commentary, duplicate declarations) that local models sometimes inject</p>
            </div>
          </div>
        </div>
        <SubSystem title="Supporting Systems" items={[
          { name: "LiveSyntaxValidator", detail: "Real-time validation during streaming generation - catches errors as code is being produced" },
          { name: "CodeStyleEnforcer", detail: "Consistent formatting, naming conventions, and style compliance across generated files" },
          { name: "CodeDeduplication", detail: "Detects and removes duplicate code blocks that local models tend to generate" },
          { name: "ImportOptimizer", detail: "Resolves, deduplicates, and optimizes import statements across multi-file output" },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Workflow}
        title="Closed-Loop Autonomous Systems"
        description="Multiple observation-action loops that detect, diagnose, and fix issues without human intervention. This is how LocalForge compensates for smaller model limitations."
        testId="section-arch-closed-loop"
      >
        <SubSystem title="Error Recovery" items={[
          { name: "ClosedLoopAutoFixService", detail: "Captures preview iframe errors, analyzes root cause, generates targeted fix prompts. Pre-refinement and post-refinement health checks auto-trigger healing before bugs compound." },
          { name: "AutoFixLoopService", detail: "Iterative fix cycles with escalating strategies. Tracks fix attempts to avoid infinite loops. Falls back to broader rewrite after 3 targeted attempts fail." },
          { name: "ErrorLearningService", detail: "Records error patterns and successful fixes. Builds a database of known issues and proven solutions for faster future resolution." },
          { name: "ErrorPreventionService", detail: "Proactively injects error-prevention instructions into generation prompts based on learned patterns from past failures." },
        ]} />
        <SubSystem title="Feedback & Validation" items={[
          { name: "RuntimeFeedbackService", detail: "Collects runtime signals (console errors, network failures, render crashes) from the preview iframe and feeds them back into the generation loop." },
          { name: "SelfTestingService", detail: "Generates comprehensive test suites, executes them via postMessage injection into the preview iframe, and provides real-time pass/fail progress." },
          { name: "SelfValidationService", detail: "Post-generation validation that checks code against the original requirements, flagging missing features or incorrect implementations." },
          { name: "FeedbackLoopService", detail: "Orchestrates the full observation-action cycle: generate, validate, capture errors, fix, re-validate until the code meets quality thresholds." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Boxes}
        title="Multi-Agent Architecture"
        description="Specialized agents that decompose complex tasks and coordinate across planning, coding, reviewing, and fixing phases."
        testId="section-arch-agents"
      >
        <SubSystem title="AI Coordination" items={[
          { name: "AI Coordinator", detail: "Central coordinator that routes requests through the generation pipeline. Manages mode selection (plan/build/discussion/design), prompt enhancement, and output parsing." },
          { name: "V2 AI Coordinator", detail: "Enhanced coordination with feature manifests, sequential build pipelines, quality gates, and autonomous pipeline execution." },
          { name: "Production AI Coordinator", detail: "Production-grade coordination with security headers, rate limiting, Zod validation, and error boundaries." },
          { name: "DreamTeamService", detail: "Coordinates dual-model workflows: planner generates architecture/tasks, builder implements code, with automated handoff and context passing." },
        ]} />
        <SubSystem title="Task Management" items={[
          { name: "TaskDecompositionService", detail: "Breaks complex prompts into sequential sub-tasks with dependency ordering. Each task includes success criteria and quality gates." },
          { name: "SequentialBuildService", detail: "Executes build pipeline steps in order with quality validation between each step. Supports autonomous end-to-end execution." },
          { name: "PromptDecomposerService", detail: "Analyzes prompt complexity and decomposes requests for smaller models. Context window optimization merges small steps, splits oversized ones." },
          { name: "MultiStepReasoningService", detail: "Chain-of-thought reasoning for complex architectural decisions. Breaks down problems into reasoning steps before generating solutions." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Cpu}
        title="Parallel Execution Engine"
        description="Discovers and manages multiple local LLM instances for concurrent generation, with intelligent work distribution and role-based model assignment."
        testId="section-arch-parallel"
      >
        <SubSystem title="Available Models Management" items={[
          { name: "ModelPoolManager", detail: "Discovers loaded models from LM Studio, manages concurrent model slots with checkout/return semantics. Supports role assignments: planner, builder, reviewer, any." },
          { name: "Parallel Pipeline Coordinator", detail: "Runs pipeline steps concurrently across multiple model instances. Features lookahead planning, concurrent quality analysis, and parallel file generation." },
          { name: "ParallelGenerationService", detail: "Distributes generation tasks across available model instances with load balancing. Collects and merges results with conflict resolution." },
          { name: "SpeculativeDecodingService", detail: "Uses smaller models for initial draft generation with larger models for verification, reducing overall inference time." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Target}
        title="Context Management"
        description="Intelligent context selection and optimization to maximize the value of limited context windows in local models."
        testId="section-arch-context"
      >
        <SubSystem title="Context Pipeline" items={[
          { name: "DependencyGraphService", detail: "Analyzes import/export relationships across all project files. Selects the most relevant files for refinement context based on dependency chains." },
          { name: "TwoPassContextService", detail: "First pass: identifies relevant file sections. Second pass: generates focused summaries. Reduces token usage by up to 70% while preserving critical context." },
          { name: "SmartContextService", detail: "Dynamically adjusts context inclusion based on task type, model capacity, and file relevance scoring." },
          { name: "ContextBudgetService", detail: "Allocates usage allowances across system prompt, context files, conversation history, and generation space. Ensures prompts fit within model limits." },
          { name: "ContextPruningService", detail: "Removes irrelevant context when approaching token limits. Prioritizes recently modified files, imported dependencies, and user-referenced code." },
          { name: "ConversationCompressor", detail: "Summarizes long conversation histories to preserve critical decisions while freeing credits for code context." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={TrendingUp}
        title="Smart Model Routing"
        description="A 3-tier routing system that selects the optimal model for each task based on complexity, performance history, and availability."
        testId="section-arch-routing"
      >
        <SubSystem title="Routing Stack" items={[
          { name: "ModelRouterService", detail: "3-tier routing: Tier 1 (simple edits) uses fastest available model, Tier 2 (standard features) uses primary coding model, Tier 3 (complex architecture) uses reasoning model. Upgrades tier when success rate drops below 50%." },
          { name: "ModelProviderService", detail: "Unified interface for local (LM Studio) and cloud (OpenAI, Groq, Together AI) model providers. Handles connection pooling, timeout management, and failover." },
          { name: "AdaptiveTemperatureService", detail: "Adjusts temperature based on task type: low for code generation (0.1-0.3), medium for planning (0.4-0.6), higher for creative tasks (0.7-0.9)." },
          { name: "SmartRetryService", detail: "Retries failed generations with adjusted parameters: increased temperature, different prompt structure, or fallback to cloud model." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Gauge}
        title="Local LLM Optimization"
        description="Hardware-aware optimizations that maximize inference performance on consumer Mac hardware (M1-M4, 16GB+)."
        testId="section-arch-optimization"
      >
        <SubSystem title="Performance Systems" items={[
          { name: "HardwareOptimizer", detail: "Auto-detects CPU cores, memory, and Apple Silicon generation. Configures batch sizes, thread counts, and context lengths for optimal speed." },
          { name: "KVCacheService", detail: "Manages key-value cache for faster subsequent completions within the same context window." },
          { name: "QuantizationDetector", detail: "Identifies model quantization level and adjusts generation parameters (temperature, top-p, repetition penalty) accordingly." },
          { name: "StreamingBudgetService", detail: "Monitors token generation rate and adjusts streaming parameters to prevent timeout on slower hardware." },
          { name: "HeapMonitorService", detail: "Periodic memory sampling with trend detection, peak tracking, and automatic warnings when approaching system limits." },
          { name: "LLMCacheService", detail: "Bounded LRU cache (10 entries) for LLM client connections with automatic eviction and connection pool cleanup on shutdown." },
        ]} />
        <SubSystem title="Connection Resilience" items={[
          { name: "ResilienceService", detail: "Auto-protection for LLM connections. Activates after consecutive failures, periodically tests recovery, auto-resumes when service is back." },
          { name: "Request Abort Controller", detail: "Timeout-based auto-abort (configurable, default 300s) prevents stuck requests from consuming resources indefinitely." },
          { name: "Graceful Shutdown", detail: "Cleans up LLM connection pool, destroys active streams, and tracks unhandled rejections with auto-shutdown after 10 failures in 60 seconds." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Microscope}
        title="Iterative Refinement Engine"
        description="Surgical code refinement that modifies only what's needed, with full dependency awareness and multi-file support."
        testId="section-arch-refinement"
      >
        <SubSystem title="Refinement Pipeline" items={[
          { name: "IterativeRefinementService", detail: "Regex-based intent classification generates surgical prompts. Detects whether the user wants to add, modify, fix, or restructure code and tailors the generation approach." },
          { name: "Multi-file Refinement", detail: "Parses LLM output for per-file changes using '// FILE:' / '// END FILE' markers. Updates all affected files simultaneously during refinement." },
          { name: "HealthCheckBeforeRefinement", detail: "Validates code integrity before making changes to prevent compounding bugs on already-broken code." },
          { name: "ProactiveRefactoringService", detail: "Identifies code smells and suggests refactoring opportunities during refinement, improving code quality over time." },
          { name: "RefactoringAgentService", detail: "Autonomous refactoring agent that can restructure, split, or merge files based on complexity and dependency analysis." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Database}
        title="Project Intelligence"
        description="Cross-session memory and state tracking that makes every generation smarter based on project history."
        testId="section-arch-project-intel"
      >
        <SubSystem title="State & Memory" items={[
          { name: "ProjectStateService", detail: "Tracks features, changes, health status, generation/refinement history per project across sessions. Provides context for intelligent refinement." },
          { name: "ProjectMemoryService", detail: "Persistent memory of architectural decisions, file structure, tech choices, and user preferences. Automatically injected into generation context." },
          { name: "ConversationMemoryService", detail: "Maintains conversation context with important decision points highlighted. Compresses old messages while preserving critical context." },
          { name: "FeatureManifest", detail: "Structured JSON feature lists with acceptance criteria generated from user prompts. Tracks feature completion status across generations." },
          { name: "StyleMemoryService", detail: "Remembers design choices (colors, fonts, component preferences) to maintain visual consistency across refinements." },
          { name: "UserPreferenceLearningService", detail: "Learns coding style preferences from user edits and feedback. Adjusts generation to match preferred patterns." },
        ]} />
      </ArchSection>

      <ArchSection
        icon={Cog}
        title="Production Infrastructure"
        description="Enterprise-grade infrastructure for security, deployment, analytics, and lifecycle management."
        testId="section-arch-infrastructure"
      >
        <SubSystem title="Security & Quality" items={[
          { name: "SecurityScanningService", detail: "Scans generated code for vulnerabilities: XSS vectors, SQL injection, hardcoded secrets, insecure dependencies." },
          { name: "APIContractValidationService", detail: "Validates API routes against schemas. Ensures request/response contracts are consistent across frontend and backend." },
          { name: "EnvDetectionService", detail: "Scans generated code for API keys and secrets. Provides setup instructions and warns about hardcoded credentials." },
          { name: "AccessibilityCheckerService", detail: "Validates generated UI code for WCAG compliance: alt text, ARIA labels, color contrast, keyboard navigation." },
        ]} />
        <SubSystem title="Deployment & Lifecycle" items={[
          { name: "DeployPackageService", detail: "Generates platform-specific deployment configurations for Vercel, Netlify, Docker, Railway, and static HTML bundles." },
          { name: "HooksService", detail: "User-configurable lifecycle automation with events (pre-generate, post-generate, on-error) and actions (health-check, auto-fix, custom scripts)." },
          { name: "GenerationCheckpointService", detail: "Auto-saves checkpoints during generation. Enables rollback to any previous state with full code and metadata history." },
          { name: "AutoDocumentationService", detail: "Generates README.md, API documentation, and component documentation from generated code structure." },
        ]} />
      </ArchSection>

      <Card className="overflow-visible" data-testid="section-arch-tech-stack">
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Code className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground">Tech Stack</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">Frontend</h3>
              <div className="flex flex-wrap gap-1.5">
                {["React 18", "TypeScript", "Vite", "Tailwind CSS", "Shadcn UI", "Monaco Editor", "TanStack Query", "esbuild-wasm", "Wouter"].map(t => (
                  <Badge key={t} variant="secondary">{t}</Badge>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">Backend</h3>
              <div className="flex flex-wrap gap-1.5">
                {["Node.js", "Express.js", "PostgreSQL", "Drizzle ORM", "OpenAI SDK", "Real-time Updates", "Zod Validation"].map(t => (
                  <Badge key={t} variant="secondary">{t}</Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
