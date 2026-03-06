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
- Mobile-friendly: Responsive layout with bottom tab navigation (Chat/Preview/Team/Tools) for ideation on-the-go. Mobile Tools panel includes Knowledge Base and Business Hub navigation when a project is active. Mobile home screen has Quick Access cards for Research (KB) and Strategy (Business Hub) when projects exist.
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
- **Knowledge Base (Per-Project Research Engine):** See [Knowledge Base](#knowledge-base-feature) section below for full details.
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

---

## Knowledge Base Feature

### Overview
Per-project online research engine that downloads, stores, and retrieves structured knowledge. Features LLM-powered topic suggestion, web search via Serper API, TF-IDF indexing for semantic retrieval, SSE streaming for real-time research progress, manual entry support, and automatic injection into code generation prompts.

### Database Schema (`shared/schema/knowledge-base.ts`)

**Table: `knowledge_bases`**
| Column | Type | Description |
|---|---|---|
| `id` | `varchar(36)` | Primary key |
| `projectId` | `varchar(36)` | Foreign key to project (indexed) |
| `name` | `text` | KB name (default: "Project Knowledge Base") |
| `description` | `text` | Optional description |
| `status` | `text` | One of: idle, researching, indexing, ready, error |
| `topicCount` | `integer` | Number of topics (default: 0) |
| `entryCount` | `integer` | Number of entries (default: 0) |
| `lastResearchedAt` | `bigint` | Timestamp of last research |
| `createdAt` | `bigint` | Creation timestamp |
| `updatedAt` | `bigint` | Update timestamp |

**Table: `kb_research_entries`**
| Column | Type | Description |
|---|---|---|
| `id` | `varchar(36)` | Primary key |
| `knowledgeBaseId` | `varchar(36)` | FK to knowledge_bases (indexed) |
| `projectId` | `varchar(36)` | FK to project (indexed) |
| `title` | `text` | Entry title |
| `content` | `text` | Full content |
| `summary` | `text` | Optional summary |
| `sourceUrl` | `text` | Optional source URL |
| `sourceType` | `text` | One of: web, manual, documentation, api-docs |
| `category` | `text` | Category (indexed, default: "general") |
| `tags` | `text[]` | Array of tags (default: []) |
| `relevanceScore` | `integer` | Relevance score (default: 50) |
| `metadata` | `jsonb` | Additional structured metadata |
| `createdAt` | `bigint` | Creation timestamp |

**Naming note:** Drizzle table variable is `kbResearchEntries`, DB table is `kb_research_entries`, TypeScript types are `KBResearchEntry` / `InsertKBResearchEntry`. NOT `knowledgeEntries` (that name is taken by `shared/schema/agents.ts`).

**Data integrity:** `knowledge_bases.projectId` has a unique index to prevent duplicate KBs per project under concurrent creation.

### Storage Interface (`server/storage.ts`)
8 methods on `IStorage`:
- `getKnowledgeBase(projectId)` — Get KB by project
- `createKnowledgeBase(data)` — Create new KB
- `updateKnowledgeBase(id, updates)` — Update KB fields
- `getKnowledgeEntries(kbId, options?)` — List entries with category/limit/offset filters
- `createKnowledgeEntry(data)` — Add entry
- `deleteKnowledgeEntry(id)` — Remove entry
- `searchKnowledgeEntries(projectId, query, limit?)` — Search by title/content/tags
- `getKnowledgeEntryCount(kbId)` — Count entries

### Service (`server/services/knowledge-base.service.ts`)
`KnowledgeBaseService` extends `BaseService` (singleton, accessed via `lazyService()` proxy).

**Key methods:**
| Method | Purpose |
|---|---|
| `suggestTopics(projectId)` | LLM-powered topic suggestions (8-12 topics, with fallback defaults) |
| `startResearch(projectId, topics, depth, serperApiKey?)` | Start async background research with AbortController |
| `stopResearch(projectId)` | Abort active research session |
| `addManualEntry(projectId, data)` | Manually add knowledge entry |
| `search(projectId, query, topK)` | TF-IDF + cosine similarity search |
| `getRelevantKnowledge(projectId, prompt, maxTokens)` | Formatted context for LLM prompts |
| `addSSEWriter / removeSSEWriter` | Manage SSE connections for real-time updates |
| `getSession(projectId)` | Get current research session state |

**Research depth levels:** quick (1 query/topic), standard (3), deep (5)

**SSE events emitted:** `research_started`, `topic_started`, `searching`, `search_empty`, `entries_added`, `topic_completed`, `topic_error`, `research_completed`, `error`

**Resilience features:**
- Session TTL cleanup (30 min) with 60s sweep interval for stale sessions
- TF-IDF cache size capped at 50 projects (oldest evicted)
- Serper API key passed per-call (not stored on singleton)
- Input validation: entry limit clamped 1-500, search limit 1-50
- SSE reconnection with exponential backoff (up to 5 retries, max 16s delay)

### API Routes (`server/routes/knowledge-base.ts`)
All prefixed with `/api/projects/:id/knowledge-base`. Registered via `app.use("/api/projects", apiRateLimiter, knowledgeBaseRoutes)`.

| Method | Path | Description |
|---|---|---|
| GET | `/` | Get KB status + entry count + isResearching flag |
| POST | `/` | Create new KB for project |
| POST | `/research` | Start research (body: topics[], depth) |
| POST | `/stop` | Stop active research session |
| GET | `/stream` | SSE stream for research progress |
| GET | `/entries` | List entries (query: category, limit, offset) |
| POST | `/entries` | Add manual entry (body: title, content, sourceUrl?, category?, tags?) |
| DELETE | `/entries/:entryId` | Delete entry |
| GET | `/suggest-topics` | Get LLM-suggested topics |
| GET | `/search` | Search entries (query: q, limit) |

### Code Generation Integration (`server/services/chat-generation.service.ts`)
The `getRelevantKnowledge()` method is called during code generation to inject relevant KB context into LLM prompts automatically.

### Frontend

**Full Page:** `/knowledge-base/:projectId` (`client/src/pages/knowledge-base.tsx`)
- Topic suggestion and research launch
- Entry listing with category filtering
- Manual entry creation
- Real-time SSE research progress
- Search functionality

**Inline View on Home Screen:** (`client/src/components/home-screen.tsx`)
- `KnowledgeBaseView` — Project selector + inline panel (matches BusinessHubView pattern)
- `KnowledgeBaseInline` — Shows KB status badges, recent entries (5), source links, "Set Up Knowledge Base" CTA for new KBs
- Activated via sidebar "Research" nav item (activeNav = "KnowledgeBase")

**Header Overflow Menu:** (`client/src/components/home-header.tsx`)
- "Knowledge Base" menu item (data-testid: `menu-knowledge-base`) navigates to `/knowledge-base/:activeProjectId`
- Only visible when an active project is selected

**Sidebar Navigation:** (`client/src/components/home/home-sidebar.tsx`)
- "Research" item in "More tools" section (data-testid: `nav-KnowledgeBase`)

### SSE Contract
Server sends `event: {eventName}\ndata: {json}` — frontend MUST use `es.addEventListener(type, handler)` not `es.onmessage`. Same pattern as Business Hub SSE stream.

---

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
