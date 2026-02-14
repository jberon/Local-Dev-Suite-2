# LocalForge - AI App Builder

## Overview
LocalForge is a privacy-first AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. It accelerates web development through rapid prototyping and full-stack application generation with an intuitive chat-based interface. The platform differentiates from cloud-based builders (like Replit Agent) by emphasizing complete data ownership, offline capability, model flexibility, and local-first operation.

## Recent Changes
- **2026-02-14:** Added RAG-powered code generation system. Created `code-snippet-rag.service.ts` with 50 curated React snippets across 10 categories, TF-IDF retrieval (338-term vocabulary), and pipeline integration into `chat-generation.service.ts` and `plan-build.routes.ts`. Added `GET /api/code-snippets` endpoint. Updated documentation.
- **2026-02-13:** Implemented 5 strategic features: template-first generation, auto-test-and-fix loop, onboarding wizard, component-level prompt decomposition, and privacy/ownership positioning. Added `use-air-gap.ts` hook for air-gap mode enforcement. All features verified via end-to-end testing.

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

## Project Structure

### Frontend (`client/src/`)
- **Pages:** `home.tsx` (main workspace), `preview.tsx` (code preview & editor), `agents.tsx` (agent management), `analytics.tsx` (usage stats), `settings.tsx` (6 settings tabs), `not-found.tsx`
- **Components:**
  - `home/` - Home screen sub-components (sidebar, panels, chat)
  - `preview/` - Preview panel sub-components (toolbar, editor, bundler)
  - `settings/` - Tab components (connection, models, hardware, cloud, interface, privacy)
  - `template-selector.tsx` - Template-first project creation dialog
  - `setup-wizard.tsx` - 4-step onboarding for first-time users
  - `verify-progress.tsx` - Auto-verify progress indicator
  - `privacy-badge.tsx` - Privacy status indicator in header
  - `data-locality-dashboard.tsx` - 7-category data residency view
- **Hooks:** `use-air-gap.ts`, `use-llm-connection.ts`, `use-generation.ts`, `use-bundler.ts`, `use-theme.tsx`, `use-mobile.tsx`, `use-swipe.ts`, plus ~20 more
- **Contexts:** `experience-level-context.tsx` (progressive disclosure), `generation-context.tsx`, `home-panels-context.tsx`

### Backend (`server/`)
- **Routes:**
  - `routes/generation/` - Generation sub-routes: `chat.routes.ts`, `plan-build.routes.ts`, `template-compose.routes.ts`, `verify.routes.ts`, `decompose.routes.ts`, `team.routes.ts`
  - `routes/templates.ts` - Dedicated `GET /api/component-templates` endpoint
  - `routes/projects.ts` - CRUD for projects
  - `routes/review.ts` - AI code review
  - `routes/llm.ts` - LLM connection management and cloud settings
  - `routes/health.ts` - Health checks and system status
  - Plus: `analytics.ts`, `budget.ts`, `files.ts`, `package.ts`, `versions.ts`, `runtime.ts`, `optimization.ts`
- **Services (~90+):** All follow `BaseService` singleton pattern. Key services:
  - `code-snippet-rag.service.ts` - 50 curated React snippets with TF-IDF retrieval for few-shot prompt augmentation
  - `component-template-registry.service.ts` - 12 pre-verified React component templates
  - `generate-and-verify.service.ts` - Validate→fix→revalidate pipeline (max 3 iterations)
  - `prompt-decomposition-pipeline.service.ts` - Complexity analysis and sub-task generation
  - `chat-generation.service.ts` - Core chat-based code generation (RAG-augmented)
  - `model-provider.service.ts` - Multi-model management with role-based routing
  - `budget-control.service.ts` - Per-project token/cost limits
  - `resilience.service.ts` - Circuit breakers and fault tolerance
  - `unified-autofix.service.ts` - Facade for runtime + static autofix

### Shared (`shared/`)
- `schema.ts` - Drizzle ORM schema and Zod validation types

## System Architecture

### Technical Stack
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI, TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm` bundler
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads
- **API Design:** RESTful with async handlers (`asyncHandler()`), rate limiting (global + per-endpoint), SSE connection management, TypeScript strict mode

### Key API Routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/code-snippets` | Query RAG snippet library (optional `?q=` for search) |
| GET | `/api/component-templates` | List all 12 React component templates |
| POST | `/api/projects` | Create a new project |
| POST | `/api/projects/:id/template-compose` | Assemble templates into a working app |
| POST | `/api/projects/:id/template-suggest` | Auto-suggest templates for a prompt |
| POST | `/api/projects/:id/verify` | SSE-streamed verification with auto-fix |
| GET | `/api/projects/:id/verify-status` | Quick validation status check |
| POST | `/api/projects/:id/decompose` | Decompose prompt into sub-tasks |
| GET | `/api/projects/:id/decomposition` | Retrieve decomposition plan |
| POST | `/api/projects/:id/decompose/execute-step` | Build focused prompt for a step |
| POST | `/api/projects/:id/review` | AI code review via cloud LLM |
| POST | `/api/projects/:id/publish` | Bundle and publish as standalone HTML |
| GET | `/api/published/:id` | Serve published app |
| POST | `/api/projects/:id/package` | Create downloadable ZIP package |
| GET | `/api/llm/memory-pressure` | Memory pressure monitoring |
| GET | `/api/llm/cloud-settings` | Cloud provider configuration |

### Feature Specifications

#### Core Generation
- **AI-Powered Generation:** Plan and build modes, autonomy levels, discussion mode, design mode, visual editor for web application creation.
- **Intelligent Model Management:** Smart model auto-selection, performance-based routing, parallel execution, feedback-based weight adjustments.
- **Multi-Agent Architecture:** Agents for task decomposition, project memory, code execution, auto-fixing, and refactoring.
- **Code Quality:** Self-testing loop, quality scorecard, multi-pass pipeline, worker thread offloading.

#### RAG-Powered Code Generation
- `CodeSnippetRAGService` provides 50 curated React code snippets across 10 categories: state management, data fetching, forms, layout, CRUD, UI components, charts, auth, animation, search/filtering.
- TF-IDF retrieval with 338-term vocabulary, cosine similarity scoring, and normalized 0-1 relevance scores.
- `getRelevantSnippets(prompt)` retrieves top-matching snippets; `augmentSystemPrompt()` injects them as few-shot examples before LLM calls.
- Integrated into `chat-generation.service.ts` and `plan-build.routes.ts` so every generation request benefits from curated examples.
- `GET /api/code-snippets` endpoint for browsing all snippets or searching with `?q=` query parameter.
- Design rationale: Compensates for weaker local models (60-75% benchmark) by providing concrete, high-quality code examples via few-shot prompting, which consistently outperforms zero-shot generation.

#### Template-First Generation
- `ComponentTemplateRegistry` service with 12 pre-verified React component templates: sidebar-layout, top-nav, crud-list, search-filter, form, card-grid, modal, data-table, hero, auth-form, notifications, stats-dashboard.
- `GET /api/component-templates` lists all templates (dedicated endpoint to avoid `/:id` routing conflicts).
- `POST /api/projects/:id/template-compose` assembles selected templates into a working app.
- `POST /api/projects/:id/template-suggest` auto-suggests templates for a given prompt.
- Frontend: `TemplateSelector` dialog accessible from sidebar "Start from template" button.
- Design rationale: Compensates for weaker local models by using pre-verified code that LLM selects/customizes rather than generating from scratch.

#### Auto-Test-and-Fix Loop
- `GenerateAndVerifyService` implements a generate→validate→fix pipeline (max 3 iterations).
- `POST /api/projects/:id/verify` runs SSE-streamed verification with real-time stage events (validating, fixing, complete, failed).
- `GET /api/projects/:id/verify-status` for quick validation check.
- Frontend: `VerifyProgressIndicator` component with "Verify & Fix" button in preview toolbar showing stage progression and iteration count.
- Design rationale: Ensures users never see broken code; validation gates before display.

#### Onboarding Wizard
- `SetupWizard` component auto-opens for first-time users (checks `onboarding-complete` in localStorage).
- 4-step flow: Welcome → Connection Check (test LM Studio endpoint) → Model Selection (auto-recommends coder models) → Ready.
- Saves configuration and marks onboarding complete.

#### Component-Level Decomposition
- `PromptDecompositionPipelineService` analyzes prompt complexity via keyword matching and scoring.
- Breaks complex prompts into sequential sub-tasks: layout → navigation → pages → components → data → styling.
- `POST /api/projects/:id/decompose` creates a decomposition plan.
- `GET /api/projects/:id/decomposition` retrieves the plan.
- `POST /api/projects/:id/decompose/execute-step` builds focused prompts for each step.
- Plans stored in-memory (not persisted; clears on server restart).

#### Privacy & Ownership
- `PrivacyBadge` in header shows "Fully Private" (air-gap on) or "Local AI" (standard mode).
- `DataLocalityDashboard` in Settings Privacy tab (advanced users only) shows 7 data categories with local/cloud status.
- Air-Gap Mode toggle (`localforge-air-gap-mode` in localStorage) with `useAirGapMode()` hook (`client/src/hooks/use-air-gap.ts`) and standalone `isAirGapEnabled()` utility for checking air-gap state anywhere.
- When air-gap is enabled, cloud-dependent features (web search, cloud code review) are blocked at the UI level.

#### Infrastructure & Operations
- **Budget Controls:** Per-project token/cost limits with warnings and critical alerts.
- **Operational Resilience:** Circuit breakers, graceful shutdown, enhanced health checks, webhook retry mechanisms, robust rate limiting.
- **Hardware Optimization:** `m4-pro-config.ts` for Apple Silicon, dynamic model recommendations, Hardware Settings tab, memory pressure monitoring (`GET /api/llm/memory-pressure` with 30s polling).
- **Memory Management:** `HeapMonitorService` with `PressureReliefCapable` interface, graduated cache eviction (50% at warn/92%, 25% at critical/97%), `ManagedMap.trimToPercent()`. Node.js heap limit: 512MB via `NODE_OPTIONS`.
- **AI Code Review:** Cloud LLM review with structured findings (severity, categories, auto-fix), SSE streaming, review history.
- **One-Click Publishing:** Bundle to standalone HTML, in-memory store for published apps.
- **Export/Download:** ZIP packaging with optional Docker, CI/CD (GitHub Actions), `.env.example`, test scaffolding.

#### Architecture Patterns
- **Consolidated Services:** `BaseOrchestrator<TEvent>` for orchestrators, `unified-autofix.service.ts` (facade → `autofix/runtime-autofix.ts` + `autofix/static-autofix.ts`), `ContextManager` facade.
- **Component Modularity:** Large frontend components refactored into smaller, focused sub-components in dedicated directories.
- **Progressive Disclosure:** Experience level system gates UI complexity (beginner → intermediate → advanced).
- **All services** follow `BaseService` singleton pattern; **all interactive components** include `data-testid` attributes.

## External Dependencies

- **LM Studio:** Local LLM inference server
- **PostgreSQL:** Primary database (with Drizzle ORM)
- **OpenAI SDK:** LLM connections (LM Studio, OpenAI, Groq, Together AI)
- **React 18, Vite 7, TypeScript 5.6:** Core frontend stack
- **Tailwind CSS 3, Shadcn UI:** Styling and UI components
- **Monaco Editor:** In-browser code editor
- **TanStack Query v5:** Server state management
- **Express.js 5:** Backend web framework
- **esbuild-wasm:** In-browser JavaScript bundler
- **wouter:** Frontend router
- **Zod:** Runtime schema validation
- **react-hook-form:** Form management
- **lucide-react:** Icon library
- **recharts:** Charting for analytics
- **archiver / jszip:** ZIP archive handling
- **framer-motion:** Animations
- **react-resizable-panels:** Resizable UI layouts
- **uuid:** Unique ID generation
- **date-fns:** Date utilities
- **p-limit / p-retry:** Concurrency control and retry logic