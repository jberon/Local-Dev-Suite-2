# LocalForge - AI App Builder

## Overview
LocalForge is a privacy-first, AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs). Its core purpose is to accelerate web development through rapid prototyping and full-stack application generation with an intuitive chat-based interface. The platform prioritizes complete data ownership, offline capability, model flexibility, and local-first operation, offering a privacy-focused alternative to cloud-based solutions. It aims to provide an autonomous AI development experience, from ideation and business strategy to code generation and deployment.

## User Preferences
- Uses dark mode by default
- **Apple-like Design Language:** Clean, minimal, spacious UI with system font stack (-apple-system, BlinkMacSystemFont, SF Pro, system-ui), warm neutrals, frosted glass surfaces (backdrop-blur-lg on overlays/banners, backdrop-blur on headers), generous whitespace, rounded-2xl cards, rounded-xl dropdowns/overlays/panels, rounded-lg buttons/inputs, subtle shadows, smooth 200ms transitions. Text sizing standard: text-sm (14px) for secondary text, text-xs (12px) for tertiary metadata/badges — no text-[10px] in primary user-facing surfaces.
- **Decluttered Navigation:** Activity bar shows only 5 essential items (Files, Components, Versions, Errors, Share) with a "More tools" toggle for advanced features; header shows project selector, settings, overflow "..." menu, and deploy button
- LM Studio endpoint configurable via unified Settings page (`/settings`)
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Team/Tools) for ideation on-the-go. Mobile Tools panel includes Knowledge Base and Business Hub navigation when a project is active. Mobile home screen has Quick Access cards for Research (KB) and Strategy (Business Hub) when projects exist.
- Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage
  - Beginner: Simplified UI, basic settings tabs (Connection, Interface)
  - Intermediate: Adds Models, Hardware, Cloud tabs
  - Advanced: Full access including Privacy tab with air-gap mode and data locality dashboard

## System Architecture

### Technical Stack
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI, TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm`, Framer Motion
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads

### Key Features and Design Patterns
- **AI-Powered Code Generation:** Features Plan & Build Modes, Discussion Mode, Design Mode, Visual Editing, Component-Level Decomposition, and Multi-File Project Architecture with intelligent model management and an 8-feature quality enhancement system. Includes an Auto-Test-and-Fix loop, Code Quality Pipeline, Generation Retry with Smart Feedback, and Cross-Project Component Memory for intelligent recommendations.
- **Continuous Work Mode (Autopilot):** Utilizes an autonomous AI team for continuous development cycles.
- **Multi-Target Native Export:** Generates scaffolding for Capacitor (iOS/Android), Electron (macOS/Windows/Linux), and PWA.
- **One-Click Cloud Deployment:** Deploy projects to Netlify (static/frontend) or Railway (full-stack) directly from the Deploy tab. Provider abstraction with common deploy/getStatus/teardown interface. Deploy settings (provider, token) configured in the Deploy tab settings panel. Deploy history tracked in `deployments` pgTable with status, URL, provider, timestamps. Self-hosted publish upgraded with improved multi-file bundling (smart import stripping, CDN detection, file ordering). API: `/api/deploy/providers`, `/api/deploy/:projectId/deploy`, `/api/deploy/:projectId/deployments`. Files: `server/services/deploy-provider.service.ts`, `server/routes/deploy.ts`, `client/src/components/publishing/deploy-tab.tsx`.
- **Business Hub:** An autonomous AI business team with defined personas and a 6-phase loop (research, strategy, marketing, growth, finance, review) using real market data integration and web search across all data-relevant phases with phase-specific queries. Deliverables include source attribution (web-researched vs AI-only badges) and clickable source references. Competitor analysis uses structured templates with real competitor names, pricing, and market sizing (TAM/SAM/SOM). **Deliverable Export:** PDF/Markdown export for individual deliverables via dropdown menu, plus Strategy Pack bundler (PDF/Markdown/ZIP) that combines all deliverables with TOC organized by phase. All export is server-side via pdfkit (offline, no external APIs). API: `GET /api/projects/:id/business-hub/deliverables/:delivId/export?format=pdf|md` and `GET /api/projects/:id/business-hub/export?format=pdf|md|zip`. **Goal Tracking:** Goals/KPI dashboard with progress bar, status cycling (not_started/in_progress/complete), priority levels (low/medium/high), notes, and bulk-extract from deliverables. Goals are injected into all AI executive phase prompts as context. DB: `business_hub_goals` pgTable. API: `GET/POST/PATCH/DELETE` at `/api/projects/:id/business-hub/goals`, plus `/goals/bulk` and `/goals/extract`. UI: Goals tab in Business Hub page via `GoalTracker` component.
- **Knowledge Base:** A per-project online research engine with LLM-powered topic suggestion, web search, TF-IDF indexing for semantic retrieval, and automatic injection into code generation prompts. It supports manual entry, SSE streaming for progress, and robust API routes for management.
- **Privacy & Ownership:** Features like PrivacyBadge, DataLocalityDashboard, and Air-Gap Mode ensure user data control and local-first operation.
- **Platform Self-Edit System:** Allows modifying LocalForge's source code via natural language with safety guardrails.
- **Background Task Planner:** Kanban board (Draft/Planned/Building/Done columns) where AI autonomously drafts detailed build instructions for queued tasks while actively building the current one. `TaskPlannerService` uses LLM to generate step-by-step instructions with file targets and validation criteria. DB: `project_tasks` pgTable. API: `GET/POST/PATCH/DELETE` at `/api/projects/:id/tasks`, `POST .../tasks/:taskId/plan` to trigger AI planning, `GET .../tasks/stream` for SSE. UI: `TaskBoardPanel` in activity bar (ClipboardList icon), task cards with AI instructions viewer, "Queue Task" button in chat input during active generation. Files: `server/services/task-planner.service.ts`, `server/routes/task-planner.ts`, `client/src/components/task-board-panel.tsx`.
- **Auto Component Selection:** During code generation, `componentTemplateRegistryService.suggestTemplatesForPrompt()` automatically matches relevant component patterns from the 32-template registry and injects them into the LLM system prompt as architectural guidance. No manual component browsing required — the platform decides. The Component Library browser modal was removed from the primary home screen flow (PromptComposer), and the "Components" activity bar entry was moved from essential items to "More tools" for power users. SSE event `auto_components_selected` emits during generation. The `component-library-panel.tsx` workspace panel is preserved for advanced users.
- **Live Dev Server Preview:** After code generation, the system automatically writes files, runs `npm install`, and starts a Vite dev server, providing a real running app preview with hot-update support and a build status bar. It can fall back to an `esbuild-wasm` in-browser preview.
- **Developer Experience:** Includes Live Preview, Version History, Project Snapshots (automatic checkpoint timeline), Component Library (advanced), Share/Export, Error Recovery, Guided Prompt Enhancer, Command Palette, and multi-agent collaboration (Dream Team).
- **Project Snapshots & Rollback:** Automatic snapshots saved as lightweight diffs after every file mutation (generation, patch, autofix, manual edit). `SnapshotService` listens to event bus for `generation:completed` and `autofix:completed` events. File route edits (create/edit/delete) also trigger snapshots. Timeline UI in preview toolbar (`GitBranch` icon) shows all snapshots with expandable diffs and restore capability. Restoring creates a new "Restored" snapshot entry so no state is lost. DB: `project_snapshots` pgTable with projectId, snapshotNumber, label, trigger, fileDiff (JSON of added/modified/deleted files). API: `GET/POST/DELETE` at `/api/projects/:id/snapshots`, `POST .../snapshots/:snapshotId/restore`. Files: `server/services/snapshot.service.ts`, `server/routes/snapshots.ts`, `client/src/components/snapshot-timeline.tsx`.
- **Multi-File Project Architecture:** Supports `[FILE: path]` and `// FILE: path` formats for complex projects, with unified parsing, refinement merging, and auto-detection of generated files.
- **Pre-flight Validation:** `PreflightValidatorService` uses `esbuild` virtual-file bundling + `new Function()` render check to catch syntax/runtime errors before preview. Integrated into both chat generation and Dream Team pipelines. Emits `preflight_check` SSE events (running/passed/failed/fixed/skipped). Errors feed into the auto-fix loop when LLM settings are available. Non-blocking — failures are reported but don't prevent project save.
- **Smarter Incremental Code Updates:** `ChangeScopeAnalyzerService` analyzes user prompts against existing code to determine change scope (targeted-patch / section-rewrite / full-regeneration). Features a micro-edit fast-path (`isMicroEdit`) that instantly routes simple cosmetic changes (color, size, spacing, text, visibility, alignment, typo fixes) to `targeted-patch` without full analysis, with a `hasMajorChangeIntent` guard to prevent misrouting mixed-intent prompts. Multi-file aware — scans all files for best-matching sections even in micro mode. Section-rewrite threshold at 50%. When scope is narrow, `DiffGenerationService.buildTargetedPatchPrompt()` sends only affected code sections to the LLM, and `applyTargetedPatch()` applies surgical changes. Two-phase flow: patches are previewed via `TargetedPatchPreview` component before persisting. Accept/reject via `/api/projects/:id/patch/accept` and `/patch/reject` endpoints. SSE events: `scope_analysis`, `targeted_patch`. Falls back to full regeneration for broad changes.
- **Cross-Project Component Memory:** `ComponentMemoryService` tracks successful component patterns across projects with success scoring (keptCount/modifiedCount). Keyword-based recommendation engine suggests relevant components from other projects during code generation. Components are auto-tracked after successful generation and injected into system prompts with sanitized code snippets. Star/pin functionality for favorite components. UI: "Recommended" section in Component Library panel with success score badges. API routes at `/api/component-memory` for CRUD, recommendations, starring, tracking, and outcome recording.
- **Persistent Fix History:** Autofix history entries and learned error patterns are persisted to PostgreSQL (`autofix_history` and `learned_error_patterns` pgTables). `UnifiedAutoFixService` writes fix results to DB on every autofix completion (both static and runtime) and reads from DB for history queries. `ErrorLearningService` loads learned patterns from DB on startup and persists new/updated patterns automatically. Hourly retention cleanup removes entries older than 30 days. API: `GET /api/autofix/history?limit=N&projectId=X`, `GET /api/autofix/stats`. Migration: `0004_gigantic_mercury.sql`.
- **Generation Retry with Smart Feedback:** `GenerationRetryService` classifies generation failures (syntax-error, runtime-crash, truncated-output, quality-too-low, empty-output) and selects parameter adjustments. Up to 2 automatic retries before falling back to the fix loop. First retry: lower temperature + add error context. Second retry: switch to higher-capability model tier if available. Integrated into `AIOrchestrator.buildWithSmartRetry()` which wraps build+validate. SSE event `generation_retry` emitted with attempt/failureType/adjustment details. Frontend shows "Retrying with adjusted settings..." indicator. Retry outcomes logged to `GenerationMetricsService` with strategy tags (e.g., `retry-1-syntax-error`). `AdaptiveTemperatureService` records retry outcomes for future temperature optimization.
- **Consolidated Prompt Templates:** All system prompts are centrally managed in dedicated modules (e.g., `server/prompts/generation.ts`) for better organization and reusability.
- **LLM Response Validation:** Employs Zod schemas for robust validation and typing of all LLM JSON responses (e.g., `server/lib/llm-response-schemas.ts`).
- **Smart Error Boundaries:** `EnhancedErrorBoundary` auto-retries transient errors, shows context-specific suggestions via `classifyError` (10 error categories including auth/403/429/OOM/context-length/model-not-found/500, with `settingsPath` field for direct navigation), and offers navigation to relevant settings. `ErrorBoundary` and `PreviewErrorBoundary` also show classified suggestions.
- **Performance Profiles:** 3 hardware profiles (Efficiency/Balanced/Performance) in `server/lib/m4-pro-config.ts`. Persisted in localStorage, selectable in Hardware tab (`/settings`). API: `GET /api/llm/performance-profiles`, `POST /api/llm/performance-profiles/apply`.
- **E2E Testing Pipeline:** Automated Playwright-based E2E testing with test generation, execution, failure screenshots, and a test-fix loop.
- **Architectural Patterns:** Employs `BaseService` singletons, `lazyService()` proxies, SSE connection management, `CorrelationLogger` for tracing, and progressive disclosure for UI complexity.
- **Design System Tokens:** Standardized radii (`rounded-2xl`, `rounded-xl`, `rounded-lg`), glass utilities (`.glass`, `.glass-subtle`, `.glass-strong`), layered shadows, and consistent `transition-all duration-200` for animations, adhering to the Apple-like design language.

## External Dependencies

### Core
- **LM Studio:** Local LLM inference server.
- **PostgreSQL:** Primary database.
- **OpenAI SDK (v6):** For LLM connections (LM Studio, OpenAI, Groq, Together AI).

### Frontend
- **React 18 + TypeScript:** UI framework.
- **Vite 7:** Build tool.
- **Tailwind CSS 3:** Styling.
- **Shadcn UI / Radix Primitives:** Component library.
- **TanStack Query v5:** Server state management.
- **wouter:** Client-side routing.
- **Monaco Editor:** Code editor.
- **esbuild-wasm:** In-browser bundler.
- **Framer Motion:** Animations.
- **lucide-react:** Icons.

### Backend
- **Express.js 5:** HTTP server.
- **Drizzle ORM + drizzle-zod:** Database ORM and schema validation.
- **Zod:** Runtime schema validation.
- **pdfkit:** Server-side PDF generation.
- **archiver / jszip:** ZIP archive handling.
- **p-limit / p-retry:** Concurrency and retry logic.
- **uuid:** Unique ID generation.
- **express-session + connect-pg-simple:** Session management.
- **passport:** Authentication.
- **pg:** PostgreSQL client.
- **playwright:** Headless browser automation for E2E testing.