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
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI, TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm` bundler
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads
- **API Design:** RESTful with async handlers, rate limiting, SSE connection management, TypeScript strict mode

### Key Features and Design Patterns
- **AI-Powered Generation:** Supports plan and build modes, various autonomy levels, discussion mode, design mode, and visual editing.
- **Intelligent Model Management:** Features smart model auto-selection, performance-based routing, parallel execution, and feedback-based weight adjustments within a multi-agent architecture.
- **Code Quality & Self-Correction:** Incorporates a self-testing loop, quality scorecard, multi-pass pipeline, worker thread offloading, and an 8-feature Quality Enhancement System (Anti-Pattern Library, Runtime Validation, Multi-Pass Generation, Error Pattern Learning, Smart Fallback, Diff-Based Updates, Structured Code Generation, Expanded Templates).
- **RAG-Powered & Template-First Generation:** Employs `CodeSnippetRAGService` with curated React snippets and TF-IDF retrieval, alongside a `ComponentTemplateRegistry` with 32 pre-verified React component templates for efficient code assembly.
- **Auto-Test-and-Fix Loop:** Implements a generate→validate→fix pipeline (max 3 iterations) with SSE-streamed verification.
- **Component-Level Decomposition:** Breaks complex prompts into sequential sub-tasks (layout, navigation, pages, components, data, styling).
- **Privacy & Ownership:** Includes a `PrivacyBadge`, `DataLocalityDashboard`, and an Air-Gap Mode.
- **Infrastructure & Operations:** Features budget controls, operational resilience, hardware optimization (M1–M5 Apple Silicon detection with tier-based quality scaling), AI Code Review, One-Click Publishing, and Export/Download functionality.
- **Hardware-Aware Quality Boost:** On high-end hardware (48GB+ RAM, 12+ cores), the system automatically enables enhanced generation: best-of-5 candidates (vs 3), 2 review fix attempts (vs 1), 5 concurrent chunks (vs 3), 3-deep lookahead (vs 2), and increased max token limits for complex tasks.
- **Architecture Patterns:** Employs consolidated services, component modularity, progressive disclosure, and a `BaseService` singleton pattern with `ManagedMap` for caching.
- **Core Features (Feb 2026):** Live Preview Indicator, Version History, Component Library, Share/Export functionality, Error Recovery, and a Guided Prompt Enhancer.
- **Continuous Work Mode (Autopilot):** A fully autonomous AI team that continuously plans, builds, validates, documents, and iterates on a project indefinitely through a `ContinuousWorkService` managing 7 phases and using distinct personas. Features configurable cycle intervals (custom seconds or pace-based: careful=5s, balanced=2s, fast=0.5s), team roster with persona avatars, elapsed time tracking, and iteration persistence to project chat history.
- **Smart Routing Pipeline:** The `SmartModelRoutingService` dynamically selects generation strategies (multi-pass, best-of-N, standard streaming) based on prompt complexity and routing decisions, adjusting parameters like temperature and max tokens.
- **Platform Self-Edit System:** Allows users to modify LocalForge's own source code via natural language commands within a dedicated editor, featuring safety guardrails, a snapshot system, and a boot test gate.
- **Multi-Target Native Export:** `NativeExportService` generates platform scaffolding for three targets: Capacitor (iOS/Android App Store), Electron (macOS/Windows/Linux desktop), and PWA (installable web app). Each export bundles the generated React code with native configuration files, build scripts, and a step-by-step publishing guide. UI accessible via the "Native" tab in the Publish & Package panel (`publishing-panel.tsx` → `native-tab.tsx`). Backend route: `POST /api/projects/:id/native-export`.
- **Business Hub (AI Executive Team):** Per-project autonomous AI business team with 5 executive personas (CEO Alex Chen, CMO Sarah Park, CFO Marcus Webb, Head of Growth Jordan Lee, Head of Product Marketing Maya Torres) that collaborates on go-to-market strategy, marketing, growth, and monetization. Uses a 6-phase loop (research → strategy → marketing → growth → finance → review) with budget tracking (in cents), SSE real-time updates, web search integration (Serper API with graceful fallback), and produces actionable deliverables (marketing copy, pricing strategies, launch plans, ad campaigns, etc.). Schema: `business_hubs`, `business_hub_activities`, `business_hub_deliverables` tables. Service: `BusinessHubService` at `server/services/business-hub/`. Routes: `server/routes/business-hub.ts`. Frontend: sidebar nav "Business Hub" with inline view + full page at `/business-hub/:projectId`. Components in `client/src/components/business-hub/`.
- **Logging Architecture:** Utilizes a `CorrelationLogger` for request-scoped tracing and `BaseService` logging for service-level events.

## External Dependencies

- **LM Studio:** Local LLM inference server
- **PostgreSQL:** Primary database
- **OpenAI SDK:** For LLM connections (LM Studio, OpenAI, Groq, Together AI)
- **TanStack Query v5:** Server state management
- **Monaco Editor:** In-browser code editor
- **esbuild-wasm:** In-browser JavaScript bundler
- **wouter:** Frontend router
- **Zod:** Runtime schema validation
- **react-hook-form:** Form management
- **lucide-react:** Icon library
- **recharts:** Charting
- **archiver / jszip:** ZIP archive handling
- **framer-motion:** Animations
- **react-resizable-panels:** Resizable UI layouts
- **uuid:** Unique ID generation
- **date-fns:** Date utilities
- **p-limit / p-retry:** Concurrency control and retry logic