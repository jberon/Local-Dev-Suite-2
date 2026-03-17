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
- **Business Hub:** An autonomous AI business team with defined personas and a 6-phase loop (research, strategy, marketing, growth, finance, review) using real market data integration and web search. Supports PDF/Markdown/ZIP export for deliverables and includes a goal tracking dashboard.
- **Knowledge Base:** A per-project online research engine with LLM-powered topic suggestion, web search, TF-IDF indexing, and automatic injection into code generation prompts.
- **Privacy & Ownership:** Features like PrivacyBadge, DataLocalityDashboard, and Air-Gap Mode ensure user data control and local-first operation.
- **Platform Self-Edit System:** Allows modifying LocalForge's source code via natural language with safety guardrails.
- **Background Task Planner:** A Kanban-style board where AI autonomously drafts detailed build instructions for queued tasks, including file targets and validation criteria.
- **Auto Component Selection:** The platform automatically matches and injects relevant component patterns from a 32-template registry into LLM system prompts for architectural guidance during code generation.
- **Live Dev Server Preview:** After code generation, the system automatically writes files, runs `npm install`, and starts a Vite dev server, providing a real running app preview with hot-update support and a build status bar. It can fall back to an `esbuild-wasm` in-browser preview.
- **Developer Experience:** Encompasses Live Preview, Version History, Component Library (advanced), Share/Export, Error Recovery, Guided Prompt Enhancer, Command Palette, and multi-agent collaboration (Dream Team).
- **Multi-File Project Architecture:** Supports `[FILE: path]` and `// FILE: path` formats for complex projects, with unified parsing and auto-detection of generated files.
- **Pre-flight Validation:** Uses `esbuild` and `new Function()` checks to catch syntax/runtime errors before preview, with errors feeding into an auto-fix loop.
- **Smarter Incremental Code Updates:** `ChangeScopeAnalyzerService` analyzes user prompts to determine change scope (targeted-patch, section-rewrite, full-regeneration) using a micro-edit fast-path for simple cosmetic changes and applying surgical changes for narrow scopes.
- **Persistent Fix History:** Autofix history and learned error patterns are persisted in PostgreSQL, enabling `UnifiedAutoFixService` and `ErrorLearningService` to improve over time.
- **Consolidated Prompt Templates:** All system prompts are centrally managed in dedicated modules for better organization and reusability.
- **LLM Response Validation:** Employs Zod schemas for robust validation and typing of all LLM JSON responses.
- **Smart Error Boundaries:** `EnhancedErrorBoundary` provides auto-retries, context-specific suggestions with direct navigation to settings, and error classification.
- **Performance Profiles:** Offers 3 hardware profiles (Efficiency/Balanced/Performance) selectable in settings, persisted locally.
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