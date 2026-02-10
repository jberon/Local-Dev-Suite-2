# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. It aims to accelerate web development through rapid prototyping and full-stack application generation, simplifying workflows into an intuitive chat-based interface. Users can preview, modify, and download applications. The platform emphasizes privacy and control by running locally, aspiring to be a comprehensive, production-grade tool for efficient web application development and deployment.

## Recent Changes (Feb 2026)
- **Orchestrator consolidation:** Created `BaseOrchestrator<TEvent>` base class; `AIOrchestrator` and `ProductionOrchestrator` now extend it
- **Autofix consolidation:** Merged `auto-fix-loop.service.ts` and `closed-loop-autofix.service.ts` into `unified-autofix.service.ts`
- **Context service consolidation:** Created `ContextManager` facade providing unified API delegating to 6 underlying context services
- **God component splitting:** All 20 frontend components that exceeded 500 lines split into focused sub-components with extracted hooks
- **Test suite expansion:** 392 test files with 4,562+ tests achieving 100% file coverage — server (224 files, 3,701 tests) and client (168 files, 861+ tests)
- **Database migrations:** Proper Drizzle migration infrastructure in place (initial migration generated)
- **Async route safety:** All 21 async Express route handlers wrapped in `asyncHandler()` across 6 route files
- **Rate limiting:** Endpoint-specific rate limiters — `dreamTeamRateLimit` (10 req/min) and `discussionRateLimit` (15 req/min) — on top of global 300/min API limiter
- **Per-user SSE limits:** SSEConnectionManager tracks connections per IP with MAX_SSE_PER_USER=10 (total pool: 100)
- **TypeScript strict mode:** All errors fixed — zero errors with `tsc --noEmit`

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

### Frontend (`client/`)
- **Framework:** React 18 + TypeScript + Vite 7
- **Styling:** Tailwind CSS 3 + Shadcn UI
- **State Management:** TanStack Query v5 for server state
- **Routing:** wouter
- **Editor:** Monaco Editor for code editing
- **Bundling:** esbuild-wasm for in-browser project bundling

**Pages** (`client/src/pages/`, 6 files):
`home.tsx` (main chat interface), `preview.tsx` (live preview), `agents.tsx` (Agent Control Center), `analytics.tsx` (metrics dashboards), `settings.tsx` (unified settings), `not-found.tsx` (404)

**Hooks** (`client/src/hooks/`, 15 files):
`use-auto-heal`, `use-bundler`, `use-env-detection`, `use-generation-orchestrator`, `use-generation`, `use-home-handlers`, `use-llm-connection`, `use-plan-actions`, `use-plan-build`, `use-project-mutations`, `use-session-persistence`, `use-sse-generation-handlers`, `use-sse-stream`, `use-swipe`, `use-toast`

**Client Libraries** (`client/src/lib/`, 7 files):
`analytics`, `bundler`, `errors`, `logger`, `queryClient`, `request-classifier`, `utils`

**Contexts** (`client/src/contexts/`, 3 files):
`experience-level-context`, `generation-context`, `home-panels-context`

**Component Directories** (`client/src/components/`, 17 subdirectories):
- `agents/` (18 files) — Agent Control Center: cards, tabs, history, metrics, model pool
- `analytics/` (6 files) — Dashboard: stats, explorer, insights, NL query
- `chat/` (2 files) — Chat message list and input
- `database/` (6 files) — Database management panel and query interface
- `documentation/` (3 files) — Auto-generated documentation viewer
- `git-publishing/` (3 files) — Git provider selector, repo management, publishing
- `home/` (9 files) — Desktop layout: chat panel, content panel, settings dialog, side panels
- `intelligence/` (1 file) — Intelligence dashboard cards
- `launch/` (2 files) — Launch readiness checklist
- `mobile/` (3 files) — Mobile-responsive chat, preview, and tools views
- `parallel/` (5 files) — Parallel execution: slots, models, config, pipeline, pool stats
- `preview/` (8 files) — Live preview: iframe, console, file tabs, responsive controls
- `projects/` (1 file) — Project cards and management views
- `publishing/` (4 files) — Docker, package, and deployment tabs
- `settings/` (7 files) — Connection, models, preferences, cloud LLM configuration
- `sidebar/` (3 files) — App sidebar: footer actions, settings dialog
- `wizard/` (6 files) — Generation wizard: template selector, configure, review steps

### Backend (`server/`)
- **Framework:** Express.js 5 on Node.js
- **Database:** PostgreSQL via Drizzle ORM
- **LLM Integration:** OpenAI SDK (connects to LM Studio, OpenAI, Groq, Together AI)
- **Streaming:** Server-Sent Events (SSE) for real-time generation responses
- **Concurrency:** Worker Threads for CPU-intensive tasks

**Route Files** (`server/routes/`, 19 top-level + 19 optimization sub-routes):

Top-level routes: `agent-queue` (multi-agent queue), `analytics` (metrics), `budget` (token/cost controls), `database` (DB management), `discussion` (discussion mode, rate limited 15/min), `dream-team` (multi-agent parallel, rate limited 10/min), `files` (file explorer), `git-publishing` (version control), `health` (health checks), `intelligence` (smart context/routing), `llm` (core LLM interaction), `local-build` (project building with SSE), `optimization` (delegates to sub-routes), `package` (dependency management), `parallel` (parallel pipeline), `projects` (CRUD), `runtime` (execution/feedback), `templates` (gallery), `versions` (API versioning)

Optimization sub-routes (`server/routes/optimization/`, 19 files): `alerts`, `analysis`, `autonomy`, `build-mode`, `code-quality`, `context`, `deployment`, `design-mode`, `documentation`, `image-import`, `intelligence`, `model-router`, `performance`, `reasoning`, `security`, `static-deploy`, `templates`, `validation`, `visual-editor`

**Services** (`server/services/`, 113 top-level files + 4 subdirectories):

Services follow the `BaseService` pattern with service registry for lifecycle management and health monitoring.

Key categories:
- **Generation:** `generation`, `chat-generation`, `parallel-generation`, `speculative-generation`, `speculative-decoding`
- **Orchestration:** `orchestrator`, `v2-orchestrator`, `production-orchestrator`, `parallel-pipeline-orchestrator`
- **Code Quality:** `quality-scorecard`, `code-quality-pipeline`, `unified-autofix`, `live-syntax-validator`, `code-deduplication`, `code-style-enforcer`
- **Context Management:** `context-manager` (facade), `smart-context`, `semantic-context`, `context-budget`, `context-pruning`, `two-pass-context`, `auto-context-injection`
- **Model Management:** `model-router`, `model-pool-manager`, `model-provider`, `performance-model-routing`, `quantization-detector`, `local-model-optimizer`, `hardware-optimizer`
- **Project:** `project-memory`, `project-state`, `project-template`, `local-project-builder`, `template-gallery`
- **Intelligence:** `prompt-chunking`, `prompt-decomposer`, `output-parser`, `adaptive-temperature`, `conversation-memory`, `conversation-compressor`, `smart-retry`, `feedback-loop`, `budget-control`, `extended-thinking`, `multi-step-reasoning`
- **Learning:** `error-learning`, `error-prevention`, `predictive-error-prevention`, `feedback-learning`, `outcome-learning`, `user-preference-learning`, `cross-project-knowledge`, `knowledge-sharing`, `style-memory`
- **Agents:** `dream-team`, `task-decomposition`, `refactoring-agent`, `uiux-agent`, `parallel-agent-queue`
- **Monitoring:** `health-alerts`, `performance-profiler`, `heap-monitor`, `runtime-feedback`, `runtime-execution`
- **Build & Deploy:** `build-mode`, `sequential-build`, `deployment`, `git-publishing`, `web-search`

Service subdirectories:
- `agent-queue/` (16 files) — Event bus, specialization, circuit breaker, cost tracking, dead letter queue, execution engine, feedback, idempotency, job persistence, webhook
- `code-quality/` (6 files) — Multi-pass pipeline: completeness, import, LLM cleanup, React JSX, structural passes
- `intelligence/` (1 file) — Intelligence service index
- `orchestrator/` (7 files) — Base orchestrator, enhanced ops, JSON parser, model instructions, prompts, types, validation

**Infrastructure** (`server/lib/`, 21 files):
`async-handler` (safe async routes), `base-service` (abstract base class), `circuit-breaker` (external call resilience), `constants`, `correlation-id` (request tracking), `correlation-logger`, `errors` (custom error classes), `graceful-shutdown`, `lazy-service` (lazy init wrapper), `llm-connection-pool`, `llm-response-schemas`, `llm-schemas`, `logger` (structured logging), `m4-pro-config` (hardware optimization), `metrics`, `rate-limiter`, `request-deduplicator`, `service-registry`, `sse` (SSE manager, 10/IP, 100 total), `token-estimator`, `validation`

**Data Model** (`shared/schema/`, 5 files):
Drizzle ORM schema split into domain modules: `index.ts` (re-exports), `core.ts` (users, sessions), `projects.ts` (projects, files, versions), `agents.ts` (agent jobs, events, queues), `generation.ts` (generations, feedback, templates)

**Database Migrations** (`migrations/`):
- Initial migration: `0000_hesitant_sasquatch.sql`
- Generate new: `npx drizzle-kit generate`
- Apply: `npx drizzle-kit migrate`

### System Architecture Patterns
- **AI-Powered Generation:** Plan/Build Modes, Autonomy Levels, Discussion Mode, Design Mode, Visual Editor
- **Intelligent Model Management:** Smart Model Auto-Selection, Performance-Based Routing, Parallel Execution, Feedback-based weight adjustments
- **Multi-Agent Architecture:** Task decomposition, project memory, code execution, auto-fixing, refactoring
- **Code Quality:** Self-Testing Loop, Quality Scorecard, Multi-Pass Pipeline, Worker Thread Offloading
- **Budget Controls:** Per-project token/cost limits (80% warning, 95% critical, 100% exceeded)
- **Operational Resilience:** Circuit breaker, graceful shutdown, enhanced health checks, webhook retry with exponential backoff, rate limiting, per-user SSE limits

### Testing Infrastructure
- **Framework:** Vitest (server and client)
- **Server config:** `vitest.config.ts` — Node environment, 224 test files, 3,701 tests
- **Client config:** `vitest.client.config.ts` — jsdom environment, 168 test files, 861+ tests
- **Client test setup:** `client/src/test-setup.ts` — DOM API mocks (ResizeObserver, IntersectionObserver, matchMedia, canvas, scrollTo)
- **Total:** 392 test files, 4,562+ passing tests, 100% file coverage
- **Run server tests:** `npx vitest run`
- **Run client tests:** `npx vitest run --config vitest.client.config.ts`

## Known Technical Debt
None — all previously identified items have been resolved.

### Resolved Technical Debt
- **TypeScript errors:** All 52+ backend and 203 client test file errors fixed (zero errors with `tsc --noEmit`)
- **Unmounted routes:** All 19 optimization route files registered in `optimization/index.ts`
- **Service duplication:** 3 autofix services consolidated to 1; 6 context services to 1 facade; orchestrators share BaseOrchestrator
- **God components:** All 20 components over 500 lines split into focused sub-components
- **Test coverage:** 392 test files, 4,562+ tests, 100% file coverage
- **Database migrations:** Proper Drizzle migration infrastructure with initial migration

## External Dependencies

### Runtime Dependencies
- **LM Studio** — Local LLM inference server
- **PostgreSQL** — Primary database (Neon-backed on Replit)
- **OpenAI SDK** (`openai`) — LM Studio and cloud LLM providers
- **React 18 / Vite 7 / TypeScript 5.6** — Frontend stack
- **Tailwind CSS 3 / Shadcn UI** — Styling and components
- **Monaco Editor** (`@monaco-editor/react`) — Code editor
- **TanStack Query v5** — Server state management
- **Express.js 5** — Backend framework
- **Drizzle ORM** (`drizzle-orm` + `drizzle-zod`) — Type-safe database ORM
- **esbuild-wasm** — In-browser bundling
- **wouter** — Frontend routing
- **Zod** — Runtime schema validation
- **react-hook-form** + `@hookform/resolvers` — Form management
- **lucide-react** — Icons
- **recharts** — Analytics charting
- **archiver** / **jszip** — ZIP archive creation and handling
- **framer-motion** — Animations
- **react-resizable-panels** — Resizable layouts
- **uuid** — UUID generation
- **date-fns** — Date utilities
- **p-limit** / **p-retry** — Concurrency control and retry logic

### Dev Dependencies
- **Vitest** — Test framework (server + client)
- **jsdom** — Browser environment for client tests
- **@testing-library/react** + **jest-dom** + **user-event** — React testing utilities
- **Drizzle Kit** — Database migration tooling
- **tsx** — TypeScript execution
- **Tailwind CSS plugins** — `@tailwindcss/typography`, `tailwindcss-animate`
