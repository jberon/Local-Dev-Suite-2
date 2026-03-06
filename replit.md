# LocalForge - AI App Builder

## Overview
LocalForge is a privacy-first, AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development through rapid prototyping and full-stack application generation with an intuitive chat-based interface. The platform prioritizes complete data ownership, offline capability, model flexibility, and local-first operation, differentiating itself from cloud-based alternatives by focusing on user privacy and local execution.

## User Preferences
- Uses dark mode by default
- **Apple-like Design Language:** Clean, minimal, spacious UI with system font stack (-apple-system, BlinkMacSystemFont, SF Pro, system-ui), warm neutrals, frosted glass surfaces (backdrop-blur-lg on overlays/banners, backdrop-blur on headers), generous whitespace, rounded-2xl cards, rounded-xl dropdowns/overlays/panels, rounded-lg buttons/inputs, subtle shadows, smooth 200ms transitions. Text sizing standard: text-sm (14px) for secondary text, text-xs (12px) for tertiary metadata/badges — no text-[10px] in primary user-facing surfaces.
- **Decluttered Navigation:** Activity bar shows only 5 essential items (Files, Components, Versions, Errors, Share) with a "More tools" toggle for advanced features; header shows project selector, settings, overflow "..." menu, and deploy button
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
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI (Radix primitives), TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm` bundler, Framer Motion animations
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads

### Key Features and Design Patterns
- **AI-Powered Code Generation:** Plan & Build Modes, Discussion Mode, Design Mode, Visual Editing, Autonomy Levels, Component-Level Decomposition.
- **Intelligent Model Management:** Smart Model Auto-Selection, Performance-Based Routing, Parallel Execution, Dual Model Configuration.
- **Code Quality & Self-Correction:** 8-Feature Quality Enhancement System (Anti-Pattern Library, Runtime Validation, Multi-Pass Generation, Error Pattern Learning, Smart Fallback, Diff-Based Updates, Structured Code Generation, Expanded Templates), Auto-Test-and-Fix Loop, Code Quality Pipeline, Quality Scorecard, RAG-Powered Generation, Template-First Generation.
- **Continuous Work Mode (Autopilot):** Autonomous AI team for continuous planning, building, validating, documenting, and iterating.
- **Multi-Target Native Export:** Generates platform scaffolding for Capacitor (iOS/Android), Electron (macOS/Windows/Linux), and PWA.
- **Business Hub (AI Executive Team):** Autonomous AI business team with 5 personas managing 6-phase loops (research, strategy, marketing, growth, finance, review), budget tracking, web search integration, and deliverables.
- **Knowledge Base (Per-Project Research Engine):** Online research engine that downloads, stores, and retrieves structured knowledge per project. Features LLM-powered topic suggestion, web search via Serper API, TF-IDF indexing for retrieval, SSE streaming for research progress, manual entry support, and automatic injection into code generation prompts. Schema: `knowledge_bases` + `kb_research_entries` tables. Service: `KnowledgeBaseService` (extends BaseService, lazyService proxy). Routes: `/api/projects/:id/knowledge-base/*`. Frontend: `/knowledge-base/:projectId` full page + inline view in home screen (KnowledgeBaseView/KnowledgeBaseInline). Navigation: sidebar "Research" item + activity bar "More tools" + header overflow menu "Knowledge Base" entry.
- **Privacy & Ownership:** PrivacyBadge, DataLocalityDashboard, Air-Gap Mode.
- **Infrastructure & Operations:** Budget controls, Operational resilience, Hardware optimization (Apple Silicon detection with tier-based quality scaling), AI Code Review, One-Click Publishing and Export/Download, Dead Letter Queue.
- **Platform Self-Edit System:** Modify LocalForge's own source code via natural language with safety guardrails.
- **Developer Experience:** Live Preview Indicator, Version History, Component Library browser, Share/Export, Error Recovery, Guided Prompt Enhancer, Command Palette, Keyboard shortcuts, Dream Team (multi-agent collaboration).

### Architectural Patterns
- **BaseService Singleton:** Services extend `BaseService` with `ManagedMap` for caching.
- **Lazy Service Proxy:** `lazyService()` for deferred service initialization.
- **SSE Connection Management:** `createSSEConnection(req, res, label)`.
- **Correlation Logger:** `CorrelationLogger` for request-scoped tracing.
- **Progressive Disclosure:** Experience level system for UI complexity.
- **Component Modularity:** Feature components organized by domain.

### Design System Tokens
- **Radius:** `rounded-2xl` for cards, `rounded-xl` for dropdowns/panels, `rounded-lg` for buttons/inputs.
- **Glass Utilities:** `.glass`, `.glass-subtle`, `.glass-strong` for backdrop-blur effects.
- **Shadows:** Layered `shadow-sm` → `shadow-md`.
- **Transitions:** `transition-all duration-200` standard.
- **Elevation:** `hover-elevate`, `active-elevate-2`, `toggle-elevate` utility classes.

## External Dependencies

### Core
- **LM Studio:** Local LLM inference server.
- **PostgreSQL:** Primary database (Drizzle ORM).
- **OpenAI SDK (v6):** LLM connections (LM Studio, OpenAI, Groq, Together AI).

### Frontend
- **React 18 + TypeScript:** UI framework.
- **Vite 7:** Build tool and dev server.
- **Tailwind CSS 3:** Utility-first styling.
- **Shadcn UI / Radix Primitives:** Component library.
- **TanStack Query v5:** Server state management.
- **wouter:** Lightweight client-side routing.
- **Monaco Editor:** In-browser code editor.
- **esbuild-wasm:** In-browser JavaScript/TypeScript bundler.
- **Framer Motion:** Animations.
- **lucide-react:** Icon library.
- **react-hook-form + @hookform/resolvers:** Form management with Zod validation.
- **cmdk:** Command palette.

### Backend
- **Express.js 5:** HTTP server.
- **Drizzle ORM + drizzle-zod:** Database ORM and schema validation.
- **Zod:** Runtime schema validation.
- **archiver / jszip:** ZIP archive handling.
- **p-limit / p-retry:** Concurrency control and retry logic.
- **uuid:** Unique ID generation.
- **express-session + connect-pg-simple:** Session management.
- **passport:** Authentication framework.
- **pg:** PostgreSQL client.