# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development by providing rapid prototyping and full-stack application generation. The platform simplifies complex web development workflows into an intuitive chat-based interface, enabling users to preview, modify, and download applications. It focuses on privacy and control by running locally, primarily on Mac machines with LM Studio. The project's ambition is to provide a comprehensive, production-grade tool for developers to build and deploy web applications efficiently.

## Recent Changes (Feb 2026)
- **Orchestrator consolidation:** Created `BaseOrchestrator<TEvent>` base class extracting shared functionality; `AIOrchestrator` and `ProductionOrchestrator` now extend it
- **Autofix consolidation:** Merged `auto-fix-loop.service.ts` (runtime strategy) and `closed-loop-autofix.service.ts` (static strategy) into `unified-autofix.service.ts`; deleted old files
- **Context service consolidation:** Created `ContextManager` facade providing unified API (buildContext, allocateBudget, pruneContext) delegating to 6 underlying context services
- **God component splitting:** All 20 frontend components that exceeded 500 lines have been split into focused sub-components with extracted hooks; no component exceeds 500 lines
- **Test suite expansion:** From ~12% coverage (31 test files) to 392 test files with 4,562+ tests achieving 100% file coverage across server (224 files, 3,701 tests) and client (168 files, 861+ tests)
- **Database migrations:** Proper Drizzle migration infrastructure in place (initial migration generated, `npx drizzle-kit generate/migrate` available)
- **Async route safety:** All 21 async Express route handlers wrapped in `asyncHandler()` across 6 route files
- **Rate limiting:** Endpoint-specific rate limiters — `dreamTeamRateLimit` (10 req/min) and `discussionRateLimit` (15 req/min) — on top of global 300/min API limiter
- **Per-user SSE limits:** SSEConnectionManager tracks connections per IP with MAX_SSE_PER_USER=10 (total pool: 100)

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via unified Settings page (`/settings`)
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go
- Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage

## Project Architecture

### Frontend (client/)
- **Framework:** React + TypeScript + Vite
- **Styling:** Tailwind CSS + Shadcn UI
- **State:** TanStack Query v5 for server state
- **Routing:** wouter
- **Editor:** Monaco Editor for code editing
- **Bundling:** esbuild-wasm for in-browser project bundling

**Pages** (`client/src/pages/`):
- `home.tsx` — Main chat interface with project management
- `preview.tsx` — Live preview of generated applications
- `agents.tsx` — Agent Control Center dashboard
- `analytics.tsx` — Success metrics and resource dashboards
- `settings.tsx` — Unified settings (LM Studio, cloud providers, preferences)
- `not-found.tsx` — 404 page

### Backend (server/)
- **Framework:** Express.js on Node
- **Database:** PostgreSQL via Drizzle ORM
- **LLM Integration:** OpenAI SDK (connects to LM Studio, OpenAI, Groq, Together AI)
- **Streaming:** Server-Sent Events (SSE) for real-time generation responses
- **Concurrency:** Worker Threads for CPU-intensive tasks

**Route files** (`server/routes/`, 19 files):
- `agent-queue.ts` — Multi-agent queue management and batch operations
- `analytics.ts` — Success metrics and resource dashboard data
- `budget.ts` — Per-project token/cost budget controls
- `database.ts` — Database management endpoints
- `discussion.ts` — Discussion mode chat (rate limited: 15/min)
- `dream-team.ts` — Multi-agent parallel execution (rate limited: 10/min)
- `files.ts` — File explorer and management
- `git-publishing.ts` — Version control and publishing
- `health.ts` — Health checks and service status
- `intelligence.ts` — Smart context, model routing, prompt enhancement
- `llm.ts` — Core LLM interaction (models, chat, completions)
- `local-build.ts` — Local project building with SSE streaming
- `optimization.ts` — Performance optimization endpoints
- `package.ts` — Package/dependency management
- `parallel.ts` — Parallel generation pipeline
- `projects.ts` — Project CRUD and management
- `runtime.ts` — Runtime execution and feedback
- `templates.ts` — Project templates and gallery
- `versions.ts` — API versioning

**Services** (`server/services/`, 114 files):
Services follow the BaseService pattern where possible, registering with the service registry for lifecycle management and health monitoring.

Key service categories:
- **Generation:** `generation`, `chat-generation`, `parallel-generation`, `speculative-generation`
- **Orchestration:** `orchestrator`, `v2-orchestrator`, `production-orchestrator`, `parallel-pipeline-orchestrator`
- **Code Quality:** `quality-scorecard`, `code-quality-pipeline`, `unified-autofix`
- **Context Management:** `context-manager` (facade), `smart-context`, `semantic-context`, `context-budget`, `context-pruning`, `two-pass-context`, `auto-context-injection`
- **Model Management:** `model-router`, `model-pool-manager`, `model-provider`, `performance-model-routing`
- **Project:** `project-memory`, `project-state`, `project-template`, `local-project-builder`
- **Intelligence:** `prompt-chunking`, `output-parser`, `adaptive-temperature`, `conversation-memory`, `smart-retry`, `feedback-loop`, `budget-control`
- **Monitoring:** `health-alerts`, `performance-profiler`, `heap-monitor`, `runtime-feedback`

**Infrastructure** (`server/lib/`, 21 files):
- `async-handler.ts` — Wraps async route handlers for safe error propagation
- `base-service.ts` — Abstract base class for services (lifecycle, logging, registry, ManagedMap)
- `circuit-breaker.ts` — Unified circuit breaker for external calls
- `graceful-shutdown.ts` — Clean shutdown with service cleanup
- `llm-connection-pool.ts` — Connection pooling for LLM requests
- `rate-limiter.ts` — Configurable rate limiting middleware
- `service-registry.ts` — Service lifecycle registry with health tracking
- `sse.ts` — SSE connection manager with per-user limits (10/IP, 100 total)
- `logger.ts` — Structured logging

**Data Model** (`shared/schema/`):
Drizzle ORM schema split into domain modules: `core`, `projects`, `agents`, `generation`.

### System Architecture Patterns
- **AI-Powered Generation:** Plan/Build Modes, Autonomy Levels, Discussion Mode, Design Mode, Visual Editor
- **Intelligent Model Management:** Smart Model Auto-Selection, Performance-Based Routing, Parallel Execution, Feedback-based weight adjustments
- **Multi-Agent Architecture:** Task decomposition, project memory, code execution, auto-fixing, refactoring
- **Code Quality:** Self-Testing Loop, Quality Scorecard, Multi-Pass Pipeline, Worker Thread Offloading
- **Budget Controls:** Per-project token/cost limits (80% warning, 95% critical, 100% exceeded)
- **Operational Resilience:** Circuit breaker, graceful shutdown, enhanced health checks, webhook retry with exponential backoff, rate limiting, per-user SSE limits

## Known Technical Debt
None — all previously identified items have been resolved.

### Resolved Technical Debt
- **TypeScript errors:** All 52 TypeScript strict-mode errors fixed across 16 files (zero errors with `tsc --noEmit`)
- **Unmounted routes:** All 13 unmounted optimization route files now registered in `optimization/index.ts`
- **Service duplication:** Consolidated 3 autofix services → 1 unified service; 6 context services → 1 facade; orchestrators share BaseOrchestrator base class
- **God components:** All 20 components that exceeded 500 lines have been split; max component is now ~500 lines
- **Test coverage:** From ~12% (31 test files) to 392 test files with 4,562+ passing tests (100% file coverage)
- **Database migrations:** Proper Drizzle migration infrastructure with initial migration generated

## External Dependencies
- **LM Studio**: Local LLM inference
- **PostgreSQL**: Primary database (Neon-backed on Replit)
- **OpenAI SDK**: For LM Studio and cloud LLM providers
- **React / Vite / TypeScript**: Frontend stack
- **Tailwind CSS / Shadcn UI**: Styling and components
- **Monaco Editor**: Code editor
- **TanStack Query v5**: Server state management
- **Express.js**: Backend framework
- **Drizzle ORM**: Database ORM
- **esbuild-wasm**: In-browser bundling
- **wouter**: Frontend routing
- **Zod / drizzle-zod**: Schema validation
- **react-hook-form**: Form management
- **lucide-react**: Icons
- **archiver**: ZIP archive creation
- **vitest**: Test framework
