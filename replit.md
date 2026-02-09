# LocalForge - AI App Builder

## Overview
LocalForge is an AI-powered web application builder that generates working React code from natural language descriptions using local Large Language Models (LLMs) via LM Studio. Its core purpose is to accelerate web development by providing rapid prototyping and full-stack application generation. The platform simplifies complex web development workflows into an intuitive chat-based interface, enabling users to preview, modify, and download applications. It focuses on privacy and control by running locally, primarily on Mac machines with LM Studio. The project's ambition is to provide a comprehensive, production-grade tool for developers to build and deploy web applications efficiently.

## User Preferences
- Uses dark mode by default
- LM Studio endpoint configurable via settings dialog
- Temperature slider for LLM creativity control
- Dual model support: Configure separate models for planning vs building phases
- Cloud LLM provider support: OpenAI, Groq, Together AI (with API key configuration)
- Test Mode: Built-in Replit AI Integration for testing without local LM Studio
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Tools) for ideation on-the-go

## System Architecture
LocalForge features a chat-based interface with streaming responses, project management, live preview, and code validation. It employs AI-powered prompt enhancement and iterative refinement, routing requests to optimize LLM configurations. The system supports various modes like Plan/Build, Discussion, and Design, alongside autonomy levels for AI intervention.

**Core Features and Design Patterns:**
- **AI-Powered Generation:** Plan/Build Modes, Autonomy Levels, Discussion Mode, Design Mode, Visual Editor.
- **Intelligent Model Management:** Smart Model Auto-Selection with ModelRouterService, Performance-Based Model Routing, Parallel Model Execution via ModelPoolManager.
- **Multi-Agent Architecture:** Utilizes a multi-agent system for task decomposition, project memory, code execution, auto-fixing, and refactoring, supported by shared types and an Agent Control Center.
- **Code Quality & Production Readiness:** Self-Testing Loop, Production-Grade Output (full-stack, TypeScript, automated tests, `README.md`, code validation), Production-Grade Security, Multi-Pass Code Quality Pipeline, Autonomous Self-Healing Loop.
- **Development Workflow Enhancements:** Project State Tracking, Sequential Build Pipeline, Two-Pass Context Reduction, Multi-file Refinement, Lifecycle Hooks, Version Control & Publishing (Git, Static Deploy), Image/Design Import, One-Click Auth & Database Templates, Smart Template Gallery, One-Click Integrations Panel, Prompt Decomposer.
- **API and Services:** Comprehensive Agent Queue API with 40+ REST endpoints, batch launch wizard, activity feed, agent history, project compare/diff view, multi-project refactoring.
- **Monitoring and Analytics:** Success Metrics Dashboard, Resource Dashboard, Cost Transparency, Frontend Panels for real-time monitoring.
- **User Experience:** Responsive UI with Tailwind CSS and Shadcn UI, Monaco Editor, command palette, voice input, replit-like file explorer, onboarding, skeleton loading, accessibility features.
- **Operational Resilience:** PostgreSQL persistence for critical data, circuit breaker, graceful shutdown, enhanced health checks.

**Technical Implementations:**
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Shadcn UI, Monaco Editor, TanStack Query, wouter for routing.
- **Backend:** Express.js, OpenAI SDK, Server-Sent Events (SSE), PostgreSQL with Drizzle ORM.
- **Data Model:** Drizzle ORM schema for core entities (projects, files, generation chunks).
- **In-Browser Bundling:** `esbuild-wasm` for client-side project bundling.
- **Intelligence Services:** PromptChunkingService, OutputParserService, AdaptiveTemperatureService, ConversationMemoryService, SmartRetryService.

## External Dependencies
- **LM Studio**: Local LLM inference
- **PostgreSQL**: Primary database
- **OpenAI SDK**: For interacting with LM Studio and cloud LLM providers
- **React**: Frontend UI framework
- **Vite**: Frontend build tool
- **Tailwind CSS**: Utility-first CSS framework
- **Shadcn UI**: UI component library
- **Monaco Editor**: Code editor component
- **TanStack Query**: Data fetching and state management
- **Express.js**: Backend web application framework
- **Drizzle ORM**: TypeScript ORM for PostgreSQL
- **esbuild-wasm**: WebAssembly version of esbuild for in-browser bundling
- **wouter**: A tiny (~1KB) routing library for React
- **Zod**: TypeScript-first schema declaration and validation library
- **react-hook-form**: For building performant, flexible and extensible forms
- **lucide-react**: Icon library for React