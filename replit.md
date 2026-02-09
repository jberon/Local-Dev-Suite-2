# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development by providing rapid prototyping and full-stack application generation. The platform simplifies complex web development workflows into an intuitive chat-based interface, enabling users to preview, modify, and download applications. It focuses on privacy and control by running locally, primarily on Mac machines with LM Studio.

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via settings dialog
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go

## System Architecture
LocalForge features a chat-based interface with streaming responses, project management, live preview, and code validation. It employs AI-powered prompt enhancement and iterative refinement, routing requests to optimize LLM configurations.

### Core Modes & Features
- **Plan/Build Modes:** Toggle between generating a task list (Plan Mode) or direct code generation (Build Mode) with Fast and Full Build options.
- **Autonomy Levels:** Four-tier control for AI intervention, including an "Extended Thinking Mode" for complex tasks.
- **Discussion Mode:** For brainstorming without code generation.
- **Design Mode:** Rapid mockup and wireframe generation with five design styles and ten design style keywords.
- **Visual Editor:** Click-to-edit UI manipulation within the live preview iframe.
- **Smart Model Auto-Selection:** A ModelRouterService intelligently routes between local LLMs and cloud providers based on a 3-tier routing system with cloud fallback.
- **Self-Testing Loop:** Generates and executes comprehensive test suites, provides real-time progress, and suggests fixes for failed tests.
- **Image/Design Import:** Converts uploaded images into design analysis and code generation prompts.
- **One-Click Auth & Database Templates:** Provides 5 authentication and 5 database templates with production-quality code.
- **Static Deploy:** Generates deployable static HTML bundles.
- **AI Dream Team:** Orchestrates project planning, task tracking, and code generation when dual LLMs are configured.
- **Production-Grade Output:** Generates full-stack applications with multi-file architecture, TypeScript, automated test generation, code quality analysis, and auto-generated `README.md`. It classifies requests into 12+ app types and validates generated code.
- **Production-Grade Security:** Implements standard security headers, rate limiting, structured logging, Zod schema validation, and frontend error boundaries.
- **Version Control & Publishing:** Built-in version control with checkpoints, history, rollback, and project download.
- **Git Publishing:** Push generated apps directly to GitHub, GitLab, or Bitbucket.
- **Multi-Agent Architecture:** Utilizes a multi-agent architecture for task decomposition, project memory, code execution, auto-fixing, and refactoring.
- **Autonomous Development Loop & Error Learning:** Features runtime feedback, UI/UX analysis, enhanced auto-fix, improved project memory, and an error learning service.
- **Project State Tracking:** Provides cross-session memory, tracking features, changes, health, and generation/refinement history per project.
- **Sequential Build Pipeline:** Decomposes complex prompts into step-by-step build pipelines with quality gates.
- **Two-Pass Context Reduction:** Reduces token usage for refinements by analyzing relevant parts of related files and generating focused summaries.
- **Multi-file Refinement:** Parses LLM output for per-file changes using markers, enabling simultaneous updates to all affected files.
- **Lifecycle Hooks:** Provides user-configurable lifecycle automation with events and actions.
- **Performance-Based Model Routing:** ModelRouterService learns from outcome history to auto-adjust model selection.
- **Parallel Model Execution:** ModelPoolManager discovers loaded models and manages concurrent model slots with role assignments. ParallelPipelineOrchestrator runs pipeline steps concurrently.

### Multi-Agent Parallel Execution System
- **Shared Types:** All agent types (AgentJob, AgentEvent, ResourceInfo, QueueStats, PoolStats, etc.) consolidated in `shared/agent-types.ts`, eliminating duplication between frontend and backend. Includes 12 agent prompt templates.
- **Agent Control Center:** Mission-control dashboard with 4 tabs (Agents/Projects/Activity/Metrics), real-time resource gauges, live agent cards, and unified event feed. Refactored into modular sub-components in `client/src/components/agents/`.
- **Component Architecture:** Parent `agent-control-center.tsx` (~400 lines) orchestrates 10+ sub-components: `agent-card.tsx`, `agents-tab.tsx`, `projects-tab.tsx`, `activity-tab.tsx`, `model-pool-panel.tsx`, `resource-bar.tsx`, `batch-launch-wizard.tsx`, `completion-chart.tsx`, `stats-row.tsx`, `compare-view.tsx`, `build-with-agent-button.tsx`, `agent-history.tsx`, `refactor-dialog.tsx`, `metrics-dashboard.tsx`.
- **ParallelAgentQueueService:** Backend service with RingBuffer (500-cap) for events, TypedAgentEmitter for type-safe events, exported `calculateComplexityScore` and `selectModelAffinity` functions for testability, hardware-aware agent limits, priority queuing, and model slot acquisition.
- **Real LLM Integration:** Agents connect to actual LLM providers via `getActiveLLMClient()` (supports LM Studio, OpenAI, Replit AI). Streaming responses with real-time progress. AbortController for job cancellation propagation. Fallback simulation when no LLM available.
- **Real-Time SSE with Debouncing:** `/api/agent-queue/stream` with resource update debouncing (delta thresholds: >0.5GB memory or >5% CPU), per-job rate limiting (max 10 updates/sec), safeSend wrapper with res.destroyed checks.
- **Queue Intelligence:** Complexity scoring (1-10), model affinity routing, circuit breaker with half-open testing state, knowledge sharing with time-weighted relevance decay (~24h half-life), performance routing with minimum 5-sample threshold.
- **Drag-and-Drop Queue Reordering:** Visual drag handle with GripVertical icon, drop target line indicators, keyboard accessibility (Alt+Arrow keys), tooltips.
- **Richer Agent Lifecycle:** Pause/resume, retry with exponential backoff, "paused" status, retryCount/maxRetries tracking, live code preview during generation, output summary on completion.
- **Cross-Agent Knowledge Sharing:** Time-decayed relevance scoring, pattern extraction, user-facing knowledge insights in launch dialogs.
- **Agent Queue API:** 30+ REST endpoints including `/metrics`, `/estimate`, `/refactor`, `/history/:projectId`, `/rerun/:jobId`, `/models`, `/knowledge/:projectId`, `/health`.
- **Batch Launch Wizard:** 3-step wizard (select projects → configure prompt/template → confirmation with estimates). 12 agent prompt templates. Cost/resource estimation before launch. Model selection per job.
- **Activity Feed Filtering:** Filter by event type (toggleable badges) and project name search. Combined filtering with result count.
- **Agent History & Re-run:** Per-project agent run history with re-run capability. Editable prompts for re-runs.
- **Build with Agent Button:** Reusable component for one-click agent launch from any project context with template and model selection.
- **Project Compare/Diff View:** Side-by-side code comparison with line-level diff highlighting, similarity scoring, copy-to-clipboard.
- **Multi-Project Refactoring:** Cross-project agent operations dialog for applying changes across multiple projects simultaneously.
- **Success Metrics Dashboard:** Total jobs, success rate, avg completion time, tokens used, model usage breakdown, complexity distribution, 24h hourly throughput chart.
- **Resource Dashboard:** Tooltipped resource cards (CPU, memory, agents, model slots) with plain-language descriptions.
- **Interactive Sparkline Chart:** 220x60 SVG polyline with hover-to-inspect values.
- **UX Polish:** Two-line project name truncation, formatted stats with commas/units, trend indicators, empty state guidance with action links.
- **Performance-Based Model Routing:** `PerformanceModelRoutingService` with minimum sample size check, weighted scoring, trend detection.
- **Operational Resilience:** PostgreSQL persistence, circuit breaker with half-open state, graceful shutdown (SIGTERM/SIGINT → save state), health endpoints (`/api/health`, `/api/agent-queue/health`), auto-restore on startup.
- **Unit Tests:** Vitest tests for `calculateComplexityScore` and `selectModelAffinity` in `server/services/__tests__/`.
- **Mobile-responsive:** Full mobile support with responsive layout.

### Technical Implementations
- **Frontend:** Built with React, TypeScript, Vite, Tailwind CSS, and Shadcn UI. Includes Monaco Editor, TanStack Query, chat panel, live preview, project sidebar, generation wizard, command palette, voice input, and a Replit-like file explorer.
- **Backend:** Express.js API server with modular route files for project management, LLM interactions, code generation, intelligence services, parallel execution, git publishing, and more. Utilizes OpenAI SDK for LM Studio, Server-Sent Events (SSE) for streaming, and PostgreSQL with Drizzle ORM.
- **Data Model:** Drizzle ORM schema defining core tables like `projects`, `projectFiles`, `generationChunks`, etc.
- **Code Generation & Quality:** Features agentic auto-fix capabilities for syntax errors, a Multi-Pass Code Quality Pipeline with 5 deterministic fix passes, and auto-fixing without LLM calls.
- **Smart Template Gallery:** Provides 12+ app templates with search/filter and optimized prompt builders.
- **One-Click Integrations Panel:** Offers 12 common integrations that enhance generation prompts.
- **Iterative Refinement Engine:** Uses regex-based intent classification for surgical prompts and integrates a DependencyGraphService for multi-file awareness.
- **Code Scaffold Library:** Provides 25+ production-ready code patterns, auto-matched and injected into generation prompts.
- **Autonomous Self-Healing Loop:** Captures preview iframe errors and triggers LLM-powered auto-fix through the code quality pipeline.
- **Dependency Graph Service:** Analyzes import/export relationships for relevant context file selection during refinement.
- **Environment Variable Detection:** Scans generated code for API keys and secrets, providing setup instructions.
- **Prompt Decomposer:** Analyzes prompt complexity and decomposes complex requests into sequential sub-tasks.
- **Enhanced Deployment Packages:** Generates platform-specific deployment configurations for Vercel, Netlify, Docker, Railway, and static HTML.
- **Local LLM Optimization:** Optimized for local LLM performance with client connection caching, extended timeouts, request abort controllers, circuit breaker, connection pool, and hardware auto-detection.
- **Intelligence Services:** Five specialized services: PromptChunkingService, OutputParserService, AdaptiveTemperatureService, ConversationMemoryService, and SmartRetryService.
- **In-Browser Bundler & Local Build:** Uses `esbuild-wasm` for in-browser bundling of multi-file TypeScript/React projects.
- **Frontend Panels:** Feature Manifest Progress, Build Pipeline Progress, Project State Dashboard, Parallel Execution Dashboard, Intelligence Dashboard, Health Dashboard, and Projects Overview for real-time monitoring.

## External Dependencies
- **LM Studio**: Local LLM inference
- **PostgreSQL**: Primary database
- **OpenAI SDK**: Backend interaction with LM Studio and cloud providers
- **React**: Frontend UI framework
- **Vite**: Frontend build tool
- **Tailwind CSS**: Styling framework
- **Shadcn UI**: UI component library
- **Monaco Editor**: Code editor
- **TanStack Query**: Data fetching library
- **Express.js**: Backend web framework
- **Drizzle ORM**: PostgreSQL ORM
- **esbuild-wasm**: In-browser bundler
- **wouter**: Client-side routing
- **Zod**: Schema validation
- **react-hook-form**: Form management
- **lucide-react**: Icon library