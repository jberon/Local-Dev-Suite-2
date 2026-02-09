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
- **Agent Control Center:** Mission-control dashboard replacing Projects Overview with 3 tabs (Agents/Projects/Activity), real-time resource gauges, live agent cards, and unified event feed. Component: `client/src/components/agent-control-center.tsx`.
- **ParallelAgentQueueService:** Backend service (`server/services/parallel-agent-queue.service.ts`) managing concurrent generation across projects with hardware-aware agent limits (based on RAM: 128GB=8, 64GB=6, 48GB=4, 32GB=3, 16GB=2), priority queuing, model slot acquisition via ModelPoolManager, per-agent progress/phase tracking, estimated completion times, and event logging.
- **Real-Time SSE with Auto-Reconnect:** `/api/agent-queue/stream` endpoint pushes `job:update`, `resource:update`, `event:new`, and `stats:update` messages to the frontend via Server-Sent Events. Auto-reconnects with exponential backoff (1s, 2s, 4s up to 30s max) on disconnection, with live connection status indicator.
- **Queue Intelligence:** Complexity scoring algorithm (word count + technical keywords + features = score 1-10), auto-prioritization (simpler prompts = higher priority), estimated wait times factoring complexity and queue position, and model affinity routing (planner/reviewer/builder selection based on prompt content).
- **Drag-and-Drop Queue Reordering:** Queued agent jobs can be reordered via drag-and-drop with visual drop target indicators. Backend POST `/api/agent-queue/jobs/:id/reorder` updates job priority.
- **Richer Agent Lifecycle:** Pause/resume for running agents, retry with exponential backoff (1s, 2s, 4s up to 30s) for failed jobs, "paused" status, retryCount/maxRetries tracking, and UI controls for pause/resume/retry on agent cards.
- **Cross-Agent Knowledge Sharing:** `KnowledgeSharingService` (`server/services/knowledge-sharing.service.ts`) extracts 80+ pattern keywords, categorizes into 9 categories, stores max 200 entries with relevance scoring, and injects knowledge summaries into new agents working on similar projects.
- **Agent Queue API:** 20+ REST endpoints (`/api/agent-queue/*`) for enqueue, batch enqueue, cancel, pause, resume, retry, reorder, stats, resources, events, configuration, circuit-breaker, save, restore, and performance.
- **Dedicated Agents Page:** Standalone `/agents` route with full-page Agent Control Center accessible via sidebar navigation.
- **Batch Launch Wizard:** Dialog UI for selecting multiple projects and launching agents simultaneously with a shared prompt. Surfaces partial failures (skipped projects) in toast notifications.
- **Resource Dashboard:** Real-time cards showing agent slots, memory, CPU, and model slot utilization with progress bars.
- **Enhanced Model Pool Visualization:** Card-based UI per model with individual progress bars, slot utilization percentages, latency metrics, completion counts, endpoint info, and color-coded status indicators (green/blue/red). Overall pool utilization bar with throughput stats.
- **Dashboard Enhancements:** Completion time sparkline chart (SVG polyline), browser notifications on agent completion with permission handling, audio notification via Web Audio API (3-tone ascending chime), complexity scores and retry counts in expanded job details.
- **Performance-Based Model Routing:** `PerformanceModelRoutingService` (`server/services/performance-model-routing.service.ts`) tracks per-model success rate, completion time, token efficiency, and error rate. `getBestModel()` uses weighted scoring (40% success, 25% speed, 15% token efficiency) with trend detection and category-specific bonuses.
- **Parallel Pipeline Orchestrator:** `ParallelPipelineOrchestrator` (`server/services/parallel-pipeline-orchestrator.service.ts`) manages concurrent pipeline step execution with dependency resolution (DAG validation), progress events via EventEmitter, and cancellation support. API routes at `/api/parallel/orchestrator/*`.
- **Audio Notifications:** Toggle-able completion sound using Web Audio API oscillator (D5-G5-C6 ascending tones), persisted in localStorage.
- **Operational Resilience:** Job queue persisted to PostgreSQL (`agent_jobs` table) surviving server restarts, circuit breaker for unresponsive models (5 failures = open, 60s reset), graceful shutdown saving in-progress work, and auto-restore of interrupted jobs on startup.
- **Activity Feed:** Unified event stream with typed icons for queued/started/completed/failed/cancelled/knowledge-shared events.
- **Concurrent Generation Tracking:** `GenerationTrackerService` tracks active generations per project in-memory.
- **Sidebar Generation Indicators:** Project sidebar polls generation status and shows animated spinners for active projects.
- **Project Compare/Merge View:** Side-by-side code comparison between any two projects with similarity scoring, line diff stats, and one-click code copy.
- **Project Duplication:** Clones project with code, files, and data model.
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