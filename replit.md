# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development through rapid prototyping and full-stack application generation, offering an intuitive chat-based interface. The platform emphasizes privacy and user control by operating locally, with the ambition of becoming a comprehensive, production-grade tool for efficient web application development and deployment.

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via unified Settings page (`/settings`)
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go
- Progressive disclosure via experience level system (beginner/intermediate/advanced) stored in localStorage

## System Architecture

### UI/UX Decisions
- **Framework & Styling:** React 18, TypeScript, Vite, Tailwind CSS 3, and Shadcn UI for a modern and responsive user interface.
- **Pages & Components:** Structured into distinct pages (Home, Preview, Agents, Analytics, Settings, Not Found) and modular components for various functionalities like chat, preview, agent management, and project settings.
- **Mobile Responsiveness:** Designed with a mobile-first approach, featuring bottom tab navigation for on-the-go access.

### Technical Implementations
- **Frontend:**
    - **State Management:** TanStack Query v5 for efficient server state management.
    - **Routing:** `wouter` for client-side navigation.
    - **Code Editor:** Monaco Editor for in-browser code editing.
    - **Bundling:** `esbuild-wasm` for in-browser project bundling.
- **Backend:**
    - **Framework:** Express.js 5 on Node.js.
    - **Database:** PostgreSQL with Drizzle ORM for type-safe data access.
    - **LLM Integration:** OpenAI SDK for flexible LLM connections (LM Studio, OpenAI, Groq, Together AI).
    - **Real-time Communication:** Server-Sent Events (SSE) for streaming generation responses.
    - **Concurrency:** Worker Threads for offloading CPU-intensive tasks.
    - **API Design:** RESTful API with distinct routes for various functionalities (e.g., `llm`, `projects`, `files`, `optimization`).
    - **Error Handling:** Async route handlers are wrapped in `asyncHandler()` for robust error management.
    - **Rate Limiting:** Implemented at global and endpoint-specific levels to prevent abuse.
    - **SSE Limits:** Manages SSE connections per user and globally to ensure stability.
    - **TypeScript Strict Mode:** All code adheres to strict TypeScript standards for improved maintainability and reliability.

### Feature Specifications
- **AI-Powered Generation:** Supports plan and build modes, various autonomy levels, discussion mode, design mode, and a visual editor for web application creation.
- **Intelligent Model Management:** Features smart model auto-selection, performance-based routing, parallel execution, and feedback-based weight adjustments for LLMs.
- **Multi-Agent Architecture:** Utilizes agents for task decomposition, project memory, code execution, auto-fixing, and refactoring.
- **Code Quality:** Incorporates a self-testing loop, quality scorecard, and multi-pass pipeline for code quality, with worker thread offloading for intensive tasks.
- **Budget Controls:** Implements per-project token/cost limits with warnings and critical alerts.
- **Operational Resilience:** Built with circuit breakers, graceful shutdown, enhanced health checks, webhook retry mechanisms, and robust rate limiting.
- **Hardware Optimization:** Includes `m4-pro-config.ts` for Apple Silicon optimization, dynamic model recommendations, dedicated Hardware Settings tab, memory pressure monitoring (GET `/api/llm/memory-pressure` with 30s polling), and Apple Silicon-specific helpers (`getAppleSiliconOptimalThreads`, `getAppleSiliconOptimalBatchSize`, `getAppleSiliconOptimalContextLength`).
- **AI Code Review:** `POST /api/projects/:id/review` sends generated code to a cloud LLM (via Replit AI Integration or configured cloud provider) for expert-level review. Returns structured findings with severity (critical/warning/suggestion/praise), categories (bug/security/performance/accessibility/best-practice/error-handling/style/architecture), auto-fix suggestions, and an overall quality score. SSE streaming for real-time progress. Auto-fix via `POST /api/projects/:id/review/:reviewId/autofix`. Review history via `GET /api/projects/:id/reviews`. Frontend: `CodeReviewPanel` component integrated into Preview page with toggle button; progressive disclosure (beginner mode shows simple score, advanced shows detailed findings).
- **One-Click Publishing:** `POST /api/projects/:id/publish` bundles generated code into a self-contained HTML page served at `GET /api/published/:id`. Status check via `GET /api/projects/:id/publish/status`, unpublish via `DELETE /api/projects/:id/publish`. In-memory store for published apps.
- **Export/Download:** `POST /api/projects/:id/package` creates ZIP with optional Docker, CI/CD (GitHub Actions), `.env.example`, and test scaffolding. `GET /api/projects/:id/download` for simple ZIP download. UI in PublishingPanel with Package/Docker/Deploy tabs.
- **Consolidated Services:** `BaseOrchestrator<TEvent>` for orchestrators, `unified-autofix.service.ts` (thin facade → `autofix/runtime-autofix.ts` + `autofix/static-autofix.ts`), and `ContextManager` facade for context management streamline the codebase. `code-scaffold-library.service.ts` delegates to `scaffold-templates.ts` for template data.
- **Component Modularity:** Large frontend components have been refactored into smaller, focused sub-components.
- **Memory Management:** `HeapMonitorService` with `PressureReliefCapable` interface triggers graduated cache eviction (50% at warn/92%, 25% at critical/97%) across 6 services. `ManagedMap.trimToPercent()` for cache eviction. Node.js heap limit set to 512MB via `NODE_OPTIONS`.
- **Template-First Generation:** `ComponentTemplateRegistry` service with 12 pre-verified React component templates (sidebar-layout, top-nav, crud-list, search-filter, form, card-grid, modal, data-table, hero, auth-form, notifications, stats-dashboard). `GET /api/component-templates` lists all templates. `POST /api/projects/:id/template-compose` assembles selected templates into a working app. `POST /api/projects/:id/template-suggest` auto-suggests templates for a given prompt. Frontend: `TemplateSelector` dialog accessible from sidebar "Start from template" button.
- **Auto-Test-and-Fix Loop:** `GenerateAndVerifyService` implements a generate→validate→fix pipeline (max 3 iterations). `POST /api/projects/:id/verify` runs SSE-streamed verification with real-time stage events (validating, fixing, complete, failed). `GET /api/projects/:id/verify-status` for quick validation check. Frontend: `VerifyProgressIndicator` component with "Verify & Fix" button in preview toolbar showing stage progression and iteration count.
- **Onboarding Wizard:** `SetupWizard` component auto-opens for first-time users (checks `onboarding-complete` in localStorage). 4-step flow: Welcome → Connection Check (test LM Studio endpoint) → Model Selection (auto-recommends coder models) → Ready. Saves configuration and marks onboarding complete.
- **Component-Level Decomposition:** `PromptDecompositionPipelineService` analyzes prompt complexity and breaks into sequential sub-tasks (layout → navigation → pages → components → data → styling) with validation gates. `POST /api/projects/:id/decompose` creates a decomposition plan. `GET /api/projects/:id/decomposition` retrieves the plan. `POST /api/projects/:id/decompose/execute-step` builds focused prompts for each step.
- **Privacy & Ownership:** `PrivacyBadge` component visible in header shows "Fully Private" (air-gap on) or "Local AI" (standard mode). `DataLocalityDashboard` in Settings Privacy tab shows 7 data categories with local/cloud status. Air-Gap Mode toggle (`localforge-air-gap-mode` in localStorage) blocks all external network requests. Code import system for migrating projects from other platforms.

## External Dependencies

- **LM Studio:** Local LLM inference server.
- **PostgreSQL:** Primary database (with Drizzle ORM).
- **OpenAI SDK:** For interacting with LM Studio, OpenAI, Groq, and Together AI.
- **React 18, Vite 7, TypeScript 5.6:** Core frontend technologies.
- **Tailwind CSS 3, Shadcn UI:** For styling and UI components.
- **Monaco Editor:** Integrated code editor.
- **TanStack Query v5:** For server state management in the frontend.
- **Express.js 5:** Backend web framework.
- **esbuild-wasm:** In-browser JavaScript bundler.
- **wouter:** Frontend router.
- **Zod:** Runtime schema validation.
- **react-hook-form:** For form management.
- **lucide-react:** Icon library.
- **recharts:** Charting library for analytics.
- **archiver / jszip:** For creating and handling ZIP archives.
- **framer-motion:** For animations.
- **react-resizable-panels:** For resizable UI layouts.
- **uuid:** For unique ID generation.
- **date-fns:** For date utilities.
- **p-limit / p-retry:** For concurrency control and retry logic.