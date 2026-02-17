# LocalForge - AI App Builder

## Overview
LocalForge is a privacy-first, AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. It aims to accelerate web development through rapid prototyping and full-stack application generation with an intuitive chat-based interface. The platform emphasizes complete data ownership, offline capability, model flexibility, and local-first operation, differentiating it from cloud-based alternatives by focusing on privacy and local execution.

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via unified Settings page (`/settings`)
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go
- Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage
  - Beginner: Simplified UI, basic settings tabs (Connection, Interface)
  - Intermediate: Adds Models, Hardware, Cloud tabs
  - Advanced: Full access including Privacy tab with air-gap mode and data locality dashboard

## System Architecture

### Technical Stack
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI, TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm` bundler
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads
- **API Design:** RESTful with async handlers, rate limiting, SSE connection management, TypeScript strict mode

### Key Features and Design Patterns
- **AI-Powered Generation:** Supports plan and build modes, various autonomy levels, discussion mode, design mode, and visual editing.
- **Intelligent Model Management:** Features smart model auto-selection, performance-based routing, parallel execution, and feedback-based weight adjustments.
- **Multi-Agent Architecture:** Utilizes agents for task decomposition, project memory, code execution, auto-fixing, and refactoring.
- **Code Quality:** Incorporates a self-testing loop, quality scorecard, multi-pass pipeline, and worker thread offloading.
- **8-feature Quality Enhancement System:** Includes an Anti-Pattern Library, Runtime Validation, Multi-Pass Generation (Plan→Code→Review→Fix), Error Pattern Learning, Smart Fallback (to cloud), Diff-Based Updates, Structured Code Generation (JSON schema enforcement), and Expanded Templates (32 pre-verified component templates).
- **RAG-Powered Code Generation:** Employs `CodeSnippetRAGService` with 50 curated React snippets and TF-IDF retrieval for few-shot prompt augmentation, integrated into the generation pipeline.
- **Template-First Generation:** Leverages a `ComponentTemplateRegistry` with 32 pre-verified React component templates, allowing assembly of templates into working applications and template suggestion based on prompts.
- **Auto-Test-and-Fix Loop:** Implements a generate→validate→fix pipeline (max 3 iterations) with SSE-streamed verification.
- **Component-Level Decomposition:** Breaks complex prompts into sequential sub-tasks (layout, navigation, pages, components, data, styling) to build focused prompts for each step.
- **Privacy & Ownership:** Includes a `PrivacyBadge`, `DataLocalityDashboard`, and an Air-Gap Mode to ensure data control and local operation.
- **Infrastructure & Operations:** Features budget controls, operational resilience (circuit breakers, enhanced health checks), hardware optimization (Apple Silicon config, memory pressure monitoring), AI Code Review, One-Click Publishing, and Export/Download functionality.
- **Architecture Patterns:** Employs consolidated services (`BaseOrchestrator`, `unified-autofix`), component modularity for frontend, and progressive disclosure for UI complexity based on user experience levels. All services follow a `BaseService` singleton pattern with `ManagedMap` for LRU-evicted in-memory caches.
- **13 Competitive Features (Feb 2026):** Best-of-N generation, Smart Model Routing, Execution Validation, Progressive App Types, Model Benchmarking, Guided Generation Wizard, Export Pipeline (Vite/Static/Docker), Documentation RAG (26 entries), WebContainer Sandbox, Community Templates, Project Context Panel, Visual Diff Viewer. All exposed via `/api/features/*` endpoints and integrated into chat-generation pipeline (smart routing, doc RAG, app type detection, project context).
- **6 World-Class Features (Feb 2026):** All accessible via ActivityBar buttons and integrated into the home page:
  1. **Live Preview Indicator** (`live-preview-indicator.tsx`): Real-time overlay during generation showing streaming progress, line count, bundle status with debounced 2-second updates. Rendered in `desktop-content-panel.tsx` as overlay above PreviewPanel during generation. Toggle via ActivityBar.
  2. **Version History** (`version-history-panel.tsx`, `version-compare-dialog.tsx`): Named version snapshots stored in localStorage (`localforge-project-versions-{id}`), side-by-side diff comparison, restore to any version via PATCH `/api/projects/:id`. Auto-saves on generation success (max 50 per project).
  3. **Component Library** (`component-library-panel.tsx`): Visual gallery extracting components from all projects using 5 regex patterns, categorized as page/component/hook/util, with code preview and use-in-prompt action.
  4. **Share / Export** (`share-project-dialog.tsx`): JSON export, URL-safe base64 share links, copy-to-clipboard support with file size warnings for payloads > 500KB.
  5. **Error Recovery** (`error-recovery-panel.tsx`): Auto-tracks generation errors from `lastError`, pattern-matching fix suggestions without LLM, one-click fix-via-chat integration, dismiss/clear controls. Deduplicates errors with same message within 30-second window.
  6. **Guided Prompt Enhancer** (`guided-prompt-enhancer.tsx`): Floating overlay analyzing prompts for 5 categories (layout, styling, data, interactivity, responsiveness), 6 template starters, prompt improvement suggestions. Enhanced prompt flows directly to chat input via `externalPrompt` prop chain.
- **Accessibility:** All Sheet panels and Dialog components include `SheetDescription`/`DialogDescription` (visually hidden via `sr-only`) for screen reader support. Custom overlays (e.g., Guided Prompt Enhancer) use `role="dialog"` with `aria-label` and `aria-describedby`.
- **Onboarding:** Onboarding wizard (`setup-wizard.tsx`) exists but is disabled by default (not rendered). Users go directly to the home page. A smart first-run banner (`first-run-banner.tsx`) shows context-aware guidance: "Ready to build" with "Try it now" CTA when AI is connected (test mode auto-enabled), or 3-step flow (Connect → Describe → Build) when disconnected. Dismissible via `StorageService`.

### Architecture Improvements (Feb 2026)
- **WorkspaceContext** (`client/src/contexts/workspace-context.tsx`): React context providing `useProjectWorkspace()` state to child components, eliminating prop drilling. Desktop view components (`ActivityBar`, `HomeHeader`, `SidePanels`, `DesktopContentPanel`) consume via `useWorkspace()` hook instead of individual props. Reduced `home.tsx` `w.` references from 264 to 163 (38% reduction). Remaining components (`HomeNoProject`, `MobileHomeLayout`, `DesktopChatPanel`) can be migrated incrementally.
- **home.tsx refactor:** All state management extracted into `useProjectWorkspace` hook (512 lines). `home.tsx` is now a pure layout component (~280 lines, further reduced from 353 via WorkspaceContext).
- **StorageService** (`client/src/lib/storage-service.ts`): Typed localStorage abstraction with `get/set/remove/has/clear` methods, availability checking, and key registry via `StorageSchema` type.
- **ActivityBar simplification:** Data-driven sections (Core/Tools/More) with section labels, experience-level gating. Replaces 18 individually-listed buttons with declarative item arrays.
- **Generation Metrics:** `generation_metrics` DB table tracking prompt length, model, strategy, duration, code lines, file count, success/failure, and error messages. Recorded on both success and failure paths in `chat-generation.service.ts`. API: `GET /api/generation-metrics`, `GET /api/generation-metrics/:projectId`.

### Smart Routing Pipeline (Feb 2026)
The generation pipeline in `chat-generation.service.ts` uses `SmartModelRoutingService` to actively drive strategy selection per request:

1. **Routing Decision** (`smartModelRoutingService.route(prompt, settings)`) is computed before decomposition. It produces a `RoutingDecision` with: `strategy`, `complexity`, `suggestedTemperature`, `suggestedMaxTokens`, `useMultiPass`, `useBestOfN`, `useDecomposition`.
2. **Temperature Override:** If routing suggests a different temperature, `builderConfig.temperature` is overridden.
3. **Max Tokens Adjustment:** If routing suggests higher `maxTokens` than `LLM_DEFAULTS.maxTokens.fullStack`, it is applied.
4. **Decomposition Gating:** `analyzeAndDecompose` receives `routingDecision.useDecomposition` — when `false`, complexity analysis is skipped entirely (early return). When `true` or `undefined` (routing failed), falls back to `complexityScore >= 8` threshold.
5. **Best-of-N Branch:** For complex prompts, `bestOfNGenerationService.generate()` produces multiple candidates at varied temperatures, scores them, and selects the best. Uses `effectiveUserPrompt` (decomposedPrompt if available) for consistency.
6. **Multi-Pass Branch:** For medium-complexity prompts, `multiPassGenerationService.generate()` runs plan→code→review→fix pipeline. Also uses `effectiveUserPrompt`.
7. **Standard Streaming:** For simple/quick prompts or when best-of-N and multi-pass are not indicated.
8. **Outcome Recording:** After generation, `smartModelRoutingService.recordOutcome()` feeds routing history for adaptive learning. History capped at 200 entries.
9. **Refinement Bypass:** Surgical edits (`suggestedApproach === 'surgical'`) skip both multi-pass and best-of-N.
10. **SSE Events:** `routing_decision` event sent to client with strategy, complexity, and feature flags. Completion status events sent after best-of-N and multi-pass branches.
11. **Fallback:** Both best-of-N and multi-pass fall back to standard streaming on failure.

### Platform Self-Edit System (Feb 2026)
The Platform Editor (`/platform-editor`) allows users to modify LocalForge's own source code using natural language, with safety guardrails:
- **Service:** `SelfEditService` (`server/services/self-edit.service.ts`) — manages file reading, snapshot creation/restoration, LLM-powered change proposal, and applying approved changes.
- **Routes:** `/api/self-edit/*` — endpoints for listing editable files, proposing changes, reviewing diffs, applying/discarding proposals, snapshot management, and boot testing.
- **Protected Core:** Critical files (llm-client, base-service, service-registry, vite config, package.json, self-edit service itself) are locked from modification.
- **Snapshot System:** Automatic file snapshots before every change, stored in `.self-edit-snapshots/` with 20-snapshot cap.
- **Boot Test Gate:** After applying changes, a health check verifies the app still responds on `/api/health`. Users can restore a snapshot if the boot test fails.
- **UI:** Chat-based interface with diff viewer, approve/reject buttons, and a snapshots sidebar for rollback.

### Logging Architecture
- `CorrelationLogger` (in `server/lib/correlation-logger.ts`) provides request-scoped logging with correlation IDs. Used by `GenerationService` for per-request tracing — this intentionally shadows the `BaseService` logger pattern.
- `BaseService` provides `this.log()`, `this.logError()`, `this.logWarn()` for service-level logging.
- Module-level `logger` (from `server/lib/logger.ts`) used in routes and the chat-generation service for general logging.

## External Dependencies

- **LM Studio:** Local LLM inference server
- **PostgreSQL:** Primary database
- **OpenAI SDK:** For LLM connections (LM Studio, OpenAI, Groq, Together AI)
- **TanStack Query v5:** Server state management
- **Monaco Editor:** In-browser code editor
- **esbuild-wasm:** In-browser JavaScript bundler
- **wouter:** Frontend router
- **Zod:** Runtime schema validation
- **react-hook-form:** Form management
- **lucide-react:** Icon library
- **recharts:** Charting
- **archiver / jszip:** ZIP archive handling
- **framer-motion:** Animations
- **react-resizable-panels:** Resizable UI layouts
- **uuid:** Unique ID generation
- **date-fns:** Date utilities
- **p-limit / p-retry:** Concurrency control and retry logic
