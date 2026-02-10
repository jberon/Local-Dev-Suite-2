import { Card } from "@/components/ui/card";
import {
  Sparkles,
  Zap,
  Layers,
  Cpu,
  Shield,
  Wand2,
  CheckCircle2,
  Brain,
  GitBranch,
  Gauge,
  Eye,
  TestTube,
  Paintbrush,
  Upload,
  Globe,
  Lock,
  Code,
  FileCode,
  Boxes,
} from "lucide-react";
import { FeatureItem } from "./shared-components";

export function GuideTab() {
  return (
    <div className="space-y-6">
      <Card className="overflow-visible">
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-welcome">Welcome to LocalForge</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Build production-quality web applications with AI running entirely on your Mac. No cloud required, no API costs, no data leaving your machine.
          </p>
          <div className="space-y-2">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <span className="text-sm text-muted-foreground">Uses your local LLM via LM Studio - complete privacy</span>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <span className="text-sm text-muted-foreground">Generates complete multi-file React + TypeScript applications</span>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <span className="text-sm text-muted-foreground">Live preview, in-browser bundling, and one-click deployment</span>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <span className="text-sm text-muted-foreground">Cloud LLM fallback (OpenAI, Groq, Together AI) when you need extra power</span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-getting-started">Getting Started</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Get up and running in under 5 minutes. LocalForge generates full-stack web applications from natural language descriptions.
          </p>
          <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
            <li>Download and install <a href="https://lmstudio.ai" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" data-testid="link-lmstudio">LM Studio</a> (free for Mac, Windows, Linux)</li>
            <li>Load a coding model (recommended: Qwen 2.5 Coder 14B or Qwen3 Coder 30B)</li>
            <li>Start the local server in LM Studio's Developer tab</li>
            <li>Open Settings in LocalForge and enter your server URL (usually http://localhost:1234/v1)</li>
            <li>Describe your app idea and click Start</li>
          </ol>
          <div className="p-3 rounded-md bg-primary/5 border border-primary/10">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Quick start:</span> Don't have LM Studio? Enable Test Mode in Settings to try LocalForge instantly with the built-in Replit AI integration.
            </p>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-plan-build">Plan & Build Modes</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Two approaches for every project. Choose the workflow that fits your needs:
          </p>
          <div className="space-y-2">
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Plan Mode</p>
              <p className="text-xs text-muted-foreground mt-1">
                The AI creates a structured task list with architecture decisions before writing any code. Review, modify, or approve the plan. Best for complex applications where you want control over the direction.
              </p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Build Mode - Fast</p>
              <p className="text-xs text-muted-foreground mt-1">
                Jump straight into code generation. Optimized for quick edits, bug fixes, and small features (10-60 seconds). Uses targeted prompts for surgical changes.
              </p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Build Mode - Full</p>
              <p className="text-xs text-muted-foreground mt-1">
                Comprehensive generation with multi-file output, TypeScript, testing, and quality analysis (5-15 minutes). Best for new projects or major feature additions.
              </p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Discussion Mode</p>
              <p className="text-xs text-muted-foreground mt-1">
                Brainstorm ideas, explore architectures, and discuss approaches without generating any code. Perfect for the planning phase.
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-dual-model">AI Dream Team (Dual Model)</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Configure two specialized LLMs that work together - a reasoning model for planning and a coding model for implementation. This division of labor produces significantly better results than a single model.
          </p>
          <div className="space-y-2">
            <div className="p-3 rounded-md bg-violet-500/5 border border-violet-500/20">
              <p className="text-sm font-medium text-foreground">Planner (Reasoning)</p>
              <p className="text-xs text-muted-foreground mt-1">
                Recommended: Ministral 3 14B Reasoning. Handles task decomposition, architecture decisions, dependency analysis, and project planning.
              </p>
            </div>
            <div className="p-3 rounded-md bg-blue-500/5 border border-blue-500/20">
              <p className="text-sm font-medium text-foreground">Builder (Coding)</p>
              <p className="text-xs text-muted-foreground mt-1">
                Recommended: Qwen3 Coder 30B or Qwen2.5 Coder 14B. Generates production-ready code with TypeScript, React, automated tests, and quality analysis.
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-cloud-providers">Cloud LLM Providers</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            When local models aren't enough, seamlessly fall back to cloud providers. The Smart Model Router automatically selects the best option based on task complexity and model performance history.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-3 rounded-md bg-muted/30 text-center">
              <p className="text-sm font-medium text-foreground">OpenAI</p>
              <p className="text-xs text-muted-foreground mt-1">GPT-4o, GPT-4 Turbo</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30 text-center">
              <p className="text-sm font-medium text-foreground">Groq</p>
              <p className="text-xs text-muted-foreground mt-1">Llama 3, Mixtral</p>
            </div>
            <div className="p-3 rounded-md bg-muted/30 text-center">
              <p className="text-sm font-medium text-foreground">Together AI</p>
              <p className="text-xs text-muted-foreground mt-1">CodeLlama, Qwen</p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-auto-fix">Closed-Loop Auto-Fix</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            A three-stage system that ensures generated code works correctly, even with smaller local models:
          </p>
          <div className="space-y-2">
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Stage 1: Prevention</p>
              <p className="text-xs text-muted-foreground mt-1">
                Scans prompts against 15+ risk patterns (auth flows, state management, API calls) and injects preventive scaffolding before generation.
              </p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Stage 2: Multi-Pass Quality Pipeline</p>
              <p className="text-xs text-muted-foreground mt-1">
                5 deterministic analysis passes (structural, React/JSX, imports, completeness, cleanup) that fix common errors without LLM calls.
              </p>
            </div>
            <div className="p-3 rounded-md bg-muted/30">
              <p className="text-sm font-medium text-foreground">Stage 3: Self-Healing</p>
              <p className="text-xs text-muted-foreground mt-1">
                Captures runtime errors from the preview iframe and triggers LLM-powered auto-fix with targeted prompts, learning from each attempt.
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-visible">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-foreground" />
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-docs-features">Key Features</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FeatureItem icon={Paintbrush} title="Design Mode" description="Generate wireframes and mockups with 5 design styles and 10 style keywords before writing code" />
            <FeatureItem icon={Eye} title="Visual Editor" description="Click-to-edit UI manipulation within the live preview - modify elements visually" />
            <FeatureItem icon={TestTube} title="Self-Testing Loop" description="Generates and runs test suites in the preview iframe with real-time progress and fix suggestions" />
            <FeatureItem icon={GitBranch} title="Version Control" description="Auto-save checkpoints with full history, diff view, and one-click rollback" />
            <FeatureItem icon={Code} title="Live Preview" description="In-browser bundling with esbuild-wasm, hot refresh, and real-time error capture" />
            <FeatureItem icon={Upload} title="Image Import" description="Upload screenshots or designs - AI analyzes them and generates matching code" />
            <FeatureItem icon={Globe} title="Export & Deploy" description="Download ZIP or generate deployment configs for Vercel, Netlify, Railway, Docker" />
            <FeatureItem icon={Lock} title="Auth & Database Templates" description="5 authentication + 5 database templates with production-quality code" />
            <FeatureItem icon={Gauge} title="AI Independence" description="Four-tier control (Low to Max) over AI intervention depth" />
            <FeatureItem icon={Brain} title="Extended Thinking" description="Deep reasoning mode for complex architecture decisions" />
            <FeatureItem icon={FileCode} title="Code Scaffolds" description="25+ production-ready patterns (hooks, API routes, forms) auto-injected into prompts" />
            <FeatureItem icon={Boxes} title="Smart Templates" description="12+ app templates with search, filter, and optimized prompt builders" />
          </div>
        </div>
      </Card>
    </div>
  );
}
