# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development by providing rapid prototyping and full-stack application generation. The platform simplifies complex web development workflows into an intuitive chat-based interface, enabling users to preview, modify, and download applications. It focuses on privacy and control by running locally, primarily on Mac machines with LM Studio. The project's ambition is to provide a comprehensive, production-grade tool for developers to build and deploy web applications efficiently.

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via unified Settings page (`/settings`)
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go
- Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage

## Recent Changes (Feb 2026 Refactoring)

### Architecture Improvements
- **Unified Circuit Breaker**: Consolidated 3 circuit breaker implementations into `server/services/unified-circuit-breaker.ts`
- **OrchestratorFacade**: Created `server/services/orchestrator-facade.ts` — routes requests to appropriate orchestrator (standard, v2-enhanced, production)
- **Schema Split**: `shared/schema.ts` split into `shared/schema/core.ts`, `projects.ts`, `agents.ts`, `generation.ts` with barrel re-export at `shared/schema/index.ts`
- **Business Logic Extraction**: chat.routes.ts (887→86 lines), runtime.ts (816→394 lines) — logic moved to `server/services/chat-generation.service.ts` and `server/services/runtime-execution.service.ts`
- **home.tsx Decomposition**: Extracted `client/src/hooks/use-generation-orchestrator.ts` hook (home.tsx 2776→1922 lines)
- **Worker Threads**: CPU-intensive code verification and bundle analysis offloaded to worker threads (`server/workers/`, `server/services/worker-pool.ts`)
- **Structured Logger**: All 100+ `console.log/error/warn` calls replaced with structured logger (`server/lib/logger.ts`)

### Data Persistence
- **PostgreSQL Tables Added**: `agent_feedback`, `agent_costs`, `dead_letter_entries`, `webhook_deliveries`, `project_budgets`
- **Webhook Delivery Service**: `server/services/webhook-delivery.service.ts` — persistent webhook delivery with exponential backoff retry queue (1min→4hr, 5 retries max)
- **Session Persistence**: `client/src/hooks/use-session-persistence.ts` — saves active project and mode to localStorage with debounced saves

### API & Security
- **API Versioning**: `/api/v1/agent-queue/*` (preferred) with backward-compatible `/api/agent-queue/*` (deprecated, includes `X-API-Deprecation` header)
- **Rate Limiting**: `server/middleware/rate-limiter.ts` — per-endpoint limits: generate (10/min), chat (20/min), enhance-prompt (15/min), agent-queue jobs (5/min), batch (2/min)
- **SSE Reconnection**: Automatic reconnection with state reconciliation and fallback polling

### UX Improvements
- **Progressive Disclosure**: `client/src/contexts/experience-level-context.tsx` — beginner/intermediate/advanced tiers gate UI visibility
- **Unified Onboarding**: Modal + banner share `localforge-onboarding-completed` key; skip shows banner as reminder
- **Privacy Indicator**: Header badge showing "Running Locally" (green), "Cloud Provider" (amber), or "Not Connected" (gray)
- **Unified Settings Page**: `/settings` with 5 tabs: Connection, Models, Cloud Providers, Interface, Privacy
- **Keyboard Shortcuts Dialog**: `Ctrl+/` or "?" button, shows available shortcuts
- **Visual Hierarchy**: Dominant "Generate" CTA, welcome message for new users, grouped sidebar toolbar
- **Plain Language**: Technical jargon replaced throughout (tokens→credits, circuit breaker→auto-protection, etc.)
- **Download Project**: `GET /api/projects/:id/download` — zip archive of generated files

### Intelligence Features
- **Quality Scorecard**: `server/services/quality-scorecard.service.ts` + `client/src/components/quality-scorecard.tsx` — compile check, render check, prompt-match score, letter grade (A-F)
- **Budget Controls**: `server/services/budget-control.service.ts` + `client/src/components/budget-controls.tsx` — per-project token/cost limits with 4-level warnings (none/warning/critical/exceeded). API: GET/PUT `/api/projects/:id/budget`
- **Feedback Loop**: `server/services/feedback-loop.service.ts` — analyzes thumbs-up/down data to adjust template and model routing weights. API: GET `/api/v1/agent-queue/feedback-weights`

### Code Quality & Architecture Audit (Feb 2026)
- **Service Consolidation**: Created 3 unified facade services (unified-autofix, context-management, semantic-context-unified), removed dead self-testing service, updated orchestrator facade to include parallel pipeline
- **Type Safety Hardening**: Fixed all 79 `catch(e: any)` blocks to `catch(e: unknown)` + eliminated 46 explicit `: any` annotations from critical paths via `server/lib/errors.ts` (getErrorMessage, toError, AppError hierarchy)
- **Storage Layer Unification**: Created 5 domain-specific repository modules (`server/repositories/`) for agent_feedback, agent_costs, dead_letter_entries, webhook_deliveries, project_budgets
- **Database Indexes**: Added 34 indexes across all schema files for frequently-queried columns (projectId, jobId, status, etc.)
- **Frontend Decomposition**: Two rounds of extraction — total reduction: home.tsx (2776→1077), preview-panel.tsx (1847→880), settings.tsx (931→281), analytics.tsx (1252→601). Extracted into `client/src/components/home/`, `preview/`, `settings/`, `analytics/`
- **Service Standardization**: Migrated 16 services to BaseService pattern with lifecycle hooks; all services use consistent naming conventions (kebab-case .service.ts)
- **Route Consolidation**: Merged intelligence-v2.ts into intelligence.ts, removed redundant generation.ts wrapper, organized routes by 8 domains — reduced from 45 to 43 route files
- **SSE Utility**: Created `server/lib/sse.ts` shared utility with `createSSEConnection()`, refactored all 11 SSE route implementations to use it
- **Token Estimation**: Created `server/lib/token-estimator.ts`, replaced 11 duplicate `estimateTokens()` implementations across services
- **Constants Centralization**: Created `server/lib/constants.ts` with TIMING and LIMITS objects, replaced magic numbers in 18+ files
- **Observability**: `server/lib/metrics.ts` — lightweight in-process metrics collector; `server/middleware/request-metrics.ts` — per-request latency/error tracking; `GET /api/health/metrics` endpoint
- **Deep Health Checks**: Enhanced `/api/health` with DB connectivity check (latency), LLM endpoint ping, cache stats. Added `/api/health/ready` (readiness probe) and `/api/health/live` (liveness probe)
- **Graceful Shutdown**: Consolidated duplicate SIGTERM/SIGINT handlers into single `server/lib/graceful-shutdown.ts` with `beforeShutdown` hook
- **In-Memory State Audit**: Documented 55+ state variables across 50+ services in `docs/in-memory-state-audit.md`

### Reliability & Memory Safety (Feb 2026)
- **ManagedMap Conversion**: Converted raw `Map` instances to bounded `ManagedMap` (LRU/FIFO eviction) in 8 high-risk services: code-scaffold-library, dependency-graph, feedback-loop, performance-model-routing, generation-tracker, parallel-pipeline, parallel-pipeline-orchestrator. Prevents unbounded in-memory growth.
- **Autofix Consolidation**: All 6 callers of `closedLoopAutoFixService` and `autoFixLoopService` now route through `unified-autofix.service.ts` facade. Sub-services are only imported by the unified facade and test files.
- **BaseService Migration**: `SchemaEvolutionService` migrated to extend `BaseService` with lifecycle hooks and structured logging. Per-request services (GenerationService, DreamTeamService) intentionally left as-is.
- **Silent Catch Blocks**: Fixed 17 empty catch blocks with structured logging via `getErrorMessage()`.
- **SSE Type Safety**: Replaced 3 `"[DONE]" as any` casts in dream-team.ts routes with typed `{ type: "done" }` objects.
- **Test-Mode Polling Dedup**: Consolidated duplicate test-mode polling — `useLLMConnection` hook is now single source of truth, reducing API calls from 4/min to 2/min per page.
- **logDebug Fix**: Replaced 3 `this.logDebug()` calls (non-existent on BaseService) with `this.log()` in parallel-pipeline, kv-cache, semantic-context services.

### Testing
- **Unit Tests**: 202 tests across 31 files — all passing (100% pass rate)
- **Test Files**: chat-generation, production-orchestrator, smart-context, code-runner, orchestrator, parallel-agent-queue, v2-orchestrator, model-router, budget-control, quality-scorecard, rate-limiter, feedback-loop, webhook-delivery, unified-autofix, context-management, orchestrator-facade, feedback-repository, budgets-repository, error-types, and more
- **Integration Tests**: 16 API endpoint tests (budget, quality, feedback-weights, API versioning, download) — all passing
- **E2E Tests**: Playwright tests for home page, settings page, API versioning with deprecation headers

## System Architecture
LocalForge features a chat-based interface with streaming responses, project management, live preview, and code validation. It employs AI-powered prompt enhancement and iterative refinement, routing requests to optimize LLM configurations. The system supports various modes like Plan/Build, Discussion, and Design, alongside autonomy levels for AI intervention.

**Core Features and Design Patterns:**
- **AI-Powered Generation:** Plan/Build Modes, Autonomy Levels, Discussion Mode, Design Mode, Visual Editor.
- **Intelligent Model Management:** Smart Model Auto-Selection with ModelRouterService, Performance-Based Model Routing, Parallel Model Execution via ModelPoolManager, Feedback-based weight adjustments.
- **Multi-Agent Architecture:** Multi-agent system for task decomposition, project memory, code execution, auto-fixing, and refactoring, supported by shared types and an Agent Control Center.
- **Code Quality & Production Readiness:** Self-Testing Loop, Quality Scorecard (compile/render/prompt-match), Production-Grade Output, Multi-Pass Code Quality Pipeline, Worker Thread Offloading.
- **Development Workflow Enhancements:** Project State Tracking, Sequential Build Pipeline, Context Reduction, Multi-file Refinement, Lifecycle Hooks, Version Control & Publishing, Image/Design Import, Templates, Prompt Decomposer.
- **API and Services:** Comprehensive Agent Queue API with 40+ REST endpoints, API versioning (v1), batch launch wizard, activity feed, agent history, budget controls.
- **Budget Controls:** Per-project token/cost limits with warning levels (80% warning, 95% critical, 100% exceeded). API: GET/PUT `/api/projects/:id/budget`. Schema: `projectBudgets` table in `shared/schema/generation.ts`. Service: `server/services/budget-control.service.ts`. UI: `client/src/components/budget-controls.tsx` integrated in AI Insights Panel's budget tab.
- **Monitoring and Analytics:** Success Metrics Dashboard, Resource Dashboard, Cost Transparency, Frontend Panels for real-time monitoring.
- **User Experience:** Responsive UI with Tailwind CSS and Shadcn UI, Monaco Editor, command palette, voice input, file explorer, unified onboarding, skeleton loading, accessibility features. Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage.
- **Operational Resilience:** PostgreSQL persistence for critical data, unified circuit breaker, graceful shutdown, enhanced health checks, webhook retry queue, rate limiting.

**Technical Implementations:**
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Shadcn UI, Monaco Editor, TanStack Query, wouter for routing.
- **Backend:** Express.js, OpenAI SDK, Server-Sent Events (SSE), PostgreSQL with Drizzle ORM, Worker Threads.
- **Data Model:** Drizzle ORM schema split into domain modules: `shared/schema/core.ts`, `projects.ts`, `agents.ts`, `generation.ts` with barrel re-export at `shared/schema/index.ts`.
- **In-Browser Bundling:** `esbuild-wasm` for client-side project bundling.
- **Intelligence Services:** PromptChunkingService, OutputParserService, AdaptiveTemperatureService, ConversationMemoryService, SmartRetryService, QualityScorecardService, FeedbackLoopService, BudgetControlService.

## External Dependencies
- **LM Studio**: Local LLM inference
- **PostgreSQL**: Primary database
- **OpenAI SDK**: For interacting with LM Studio and cloud LLM providers
- **React**: Frontend UI framework
- **Vite**: Frontend build tool
- **Tailwind CSS**: Utility-first CSS framework
- **Shadcn UI**: UI component library
- **Monaco Editor**: Code editor component
- **TanStack Query**: Data fetching and state management
- **Express.js**: Backend web application framework
- **Drizzle ORM**: TypeScript ORM for PostgreSQL
- **esbuild-wasm**: WebAssembly version of esbuild for in-browser bundling
- **wouter**: A tiny (~1KB) routing library for React
- **Zod**: TypeScript-first schema declaration and validation library
- **react-hook-form**: For building performant, flexible and extensible forms
- **lucide-react**: Icon library for React
- **archiver**: ZIP archive creation for project downloads
- **vitest**: Test framework for unit and integration tests
