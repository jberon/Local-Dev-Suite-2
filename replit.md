# LocalForge - AI App Builder

## Overview
LocalForge is a privacy-first, AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. It aims to accelerate web development through rapid prototyping and full-stack application generation with an intuitive chat-based interface. The platform emphasizes complete data ownership, offline capability, model flexibility, and local-first operation, differentiating it from cloud-based alternatives by focusing on privacy and local execution.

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

## System Architecture

### Technical Stack
- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS 3, Shadcn UI, TanStack Query v5, `wouter` routing, Monaco Editor, `esbuild-wasm` bundler
- **Backend:** Express.js 5, Node.js, PostgreSQL with Drizzle ORM, OpenAI SDK, Server-Sent Events (SSE), Worker Threads
- **API Design:** RESTful with async handlers, rate limiting, SSE connection management, TypeScript strict mode

### Key Features and Design Patterns
- **AI-Powered Generation:** Supports plan and build modes, various autonomy levels, discussion mode, design mode, and visual editing.
- **Intelligent Model Management:** Features smart model auto-selection, performance-based routing, parallel execution, and feedback-based weight adjustments.
- **Multi-Agent Architecture:** Utilizes agents for task decomposition, project memory, code execution, auto-fixing, and refactoring.
- **Code Quality:** Incorporates a self-testing loop, quality scorecard, multi-pass pipeline, and worker thread offloading.
- **8-feature Quality Enhancement System:** Includes an Anti-Pattern Library, Runtime Validation, Multi-Pass Generation (Plan→Code→Review→Fix), Error Pattern Learning, Smart Fallback (to cloud), Diff-Based Updates, Structured Code Generation (JSON schema enforcement), and Expanded Templates (32 pre-verified component templates).
- **RAG-Powered Code Generation:** Employs `CodeSnippetRAGService` with 50 curated React snippets and TF-IDF retrieval for few-shot prompt augmentation, integrated into the generation pipeline.
- **Template-First Generation:** Leverages a `ComponentTemplateRegistry` with 32 pre-verified React component templates, allowing assembly of templates into working applications and template suggestion based on prompts.
- **Auto-Test-and-Fix Loop:** Implements a generate→validate→fix pipeline (max 3 iterations) with SSE-streamed verification.
- **Onboarding Wizard:** A 4-step wizard for first-time users covering welcome, connection check, and model selection.
- **Component-Level Decomposition:** Breaks complex prompts into sequential sub-tasks (layout, navigation, pages, components, data, styling) to build focused prompts for each step.
- **Privacy & Ownership:** Includes a `PrivacyBadge`, `DataLocalityDashboard`, and an Air-Gap Mode to ensure data control and local operation.
- **Infrastructure & Operations:** Features budget controls, operational resilience (circuit breakers, enhanced health checks), hardware optimization (Apple Silicon config, memory pressure monitoring), AI Code Review, One-Click Publishing, and Export/Download functionality.
- **Architecture Patterns:** Employs consolidated services (`BaseOrchestrator`, `unified-autofix`), component modularity for frontend, and progressive disclosure for UI complexity based on user experience levels. All services follow a `BaseService` singleton pattern.
- **13 Competitive Features (Feb 2026):** Best-of-N generation, Smart Model Routing, Execution Validation, Progressive App Types, Model Benchmarking, Guided Generation Wizard, Export Pipeline (Vite/Static/Docker), Documentation RAG (26 entries), WebContainer Sandbox, Community Templates, Project Context Panel, Visual Diff Viewer. All exposed via `/api/features/*` endpoints and integrated into chat-generation pipeline (smart routing, doc RAG, app type detection, project context).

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