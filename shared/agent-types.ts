// Shared types for the Multi-Agent Parallel Execution System
// Used by both backend services and frontend components

export type AgentJobStatus = "queued" | "running" | "paused" | "completed" | "failed" | "cancelled";

export interface AgentJob {
  id: string;
  projectId: string;
  projectName: string;
  prompt: string;
  status: AgentJobStatus;
  priority: number;
  queuedAt: number;
  startedAt: number | null;
  completedAt: number | null;
  slotId: string | null;
  model: string | null;
  error: string | null;
  tokensUsed: number;
  streamChunks: string[];
  phase: string;
  estimatedTimeMs: number | null;
  progress: number;
  complexityScore: number;
  preferredModel: string | null;
  retryCount: number;
  maxRetries: number;
  generatedFiles?: Array<{ path: string; content: string }>;
  outputSummary?: string;
  verification?: {
    passed: boolean;
    fileCount: number;
    errors: Array<{ file: string; line?: number; message: string }>;
    warnings: Array<{ file: string; message: string }>;
  };
  changeSummary?: {
    totalFiles: number;
    totalLines: number;
    fileBreakdown: Array<{ path: string; lines: number; type: string }>;
    featuresSummary: string;
    techStack: string[];
  };
  successCriteria?: string[];
}

export type AgentEventType = "queued" | "started" | "progress" | "completed" | "failed" | "cancelled" | "knowledge_shared" | "resource_warning";

export interface AgentEvent {
  id: string;
  timestamp: number;
  projectId: string;
  projectName: string;
  type: AgentEventType;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface ResourceInfo {
  totalMemoryGB: number;
  freeMemoryGB: number;
  cpuCores: number;
  cpuUsagePercent: number;
  maxConcurrentAgents: number;
  currentConcurrentAgents: number;
  queuedAgents: number;
  modelSlots: {
    total: number;
    busy: number;
    available: number;
  };
  platform: string;
  arch: string;
}

export interface QueueStats {
  totalJobs: number;
  runningJobs: number;
  queuedJobs: number;
  completedJobs: number;
  failedJobs: number;
  avgCompletionTimeMs: number;
  throughputPerHour: number;
}

export interface GenerationStatus {
  projectId: string;
  status: "generating" | "idle" | "error" | "completed";
  phase: string | null;
  startedAt: number | null;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  fileCount: number;
  hasCode: boolean;
}

export interface PoolModelInfo {
  model: string;
  endpoint: string;
  totalSlots: number;
  busySlots: number;
  avgLatencyMs: number;
  completedTasks: number;
}

export interface PoolStats {
  totalSlots: number;
  busySlots: number;
  availableSlots: number;
  models: PoolModelInfo[];
  throughput: {
    tasksPerMinute: number;
    tokensPerMinute: number;
  };
}

// Typed event map for the agent queue
export interface AgentQueueEventMap {
  "job:update": AgentJob;
  "stats:update": QueueStats;
  "resource:update": ResourceInfo;
  "event:new": AgentEvent;
}

export type AgentQueueEventType = keyof AgentQueueEventMap;

// SSE message types
export type SSEMessageType = AgentQueueEventType | "connected" | "initial:state";

export interface SSEMessage {
  type: SSEMessageType;
  data?: unknown;
}

export interface InitialStateData {
  jobs: AgentJob[];
  stats: QueueStats;
  resources: ResourceInfo;
  events: AgentEvent[];
}

// Agent prompt templates/presets
export interface AgentPromptTemplate {
  id: string;
  name: string;
  description: string;
  prompt: string;
  category: "auth" | "api" | "ui" | "database" | "testing" | "deployment" | "refactoring" | "general";
  complexity: "low" | "medium" | "high";
}

export const AGENT_PROMPT_TEMPLATES: AgentPromptTemplate[] = [
  {
    id: "add-auth",
    name: "Add Authentication",
    description: "Add user authentication with login, signup, and session management",
    prompt: "Add a complete authentication system with user registration, login, logout, session management, and protected routes. Include proper password hashing and form validation.",
    category: "auth",
    complexity: "high",
  },
  {
    id: "create-api",
    name: "Create REST API",
    description: "Build CRUD API endpoints with validation",
    prompt: "Create a complete REST API with CRUD endpoints, input validation using Zod schemas, proper error handling, and structured JSON responses.",
    category: "api",
    complexity: "medium",
  },
  {
    id: "add-dashboard",
    name: "Build Dashboard",
    description: "Create an admin dashboard with charts and data tables",
    prompt: "Build an admin dashboard with data visualization charts, sortable data tables, filter controls, and responsive layout. Include key metrics cards at the top.",
    category: "ui",
    complexity: "high",
  },
  {
    id: "add-database",
    name: "Add Database Schema",
    description: "Design and implement database tables with relationships",
    prompt: "Design and implement a database schema with properly related tables, indexes, and seed data. Include migration scripts and a typed ORM layer.",
    category: "database",
    complexity: "medium",
  },
  {
    id: "add-tests",
    name: "Add Test Suite",
    description: "Generate comprehensive unit and integration tests",
    prompt: "Generate a comprehensive test suite with unit tests for all utilities and components, integration tests for API endpoints, and E2E test scenarios. Aim for high code coverage.",
    category: "testing",
    complexity: "medium",
  },
  {
    id: "add-dark-mode",
    name: "Add Dark Mode",
    description: "Implement dark/light theme toggle with system preference detection",
    prompt: "Implement a dark/light theme toggle that respects system preferences, persists user choice, and smoothly transitions all UI elements. Ensure proper contrast ratios.",
    category: "ui",
    complexity: "low",
  },
  {
    id: "add-search",
    name: "Add Search Feature",
    description: "Implement full-text search with filters and highlighting",
    prompt: "Add a full-text search feature with debounced input, result highlighting, category filters, and keyboard navigation. Support searching across multiple content types.",
    category: "ui",
    complexity: "medium",
  },
  {
    id: "add-forms",
    name: "Build Form System",
    description: "Create validated multi-step forms with error handling",
    prompt: "Build a form system with multi-step wizard support, real-time validation, error messages, conditional fields, file uploads, and submission handling with loading states.",
    category: "ui",
    complexity: "medium",
  },
  {
    id: "add-realtime",
    name: "Add Real-Time Updates",
    description: "Implement WebSocket or SSE for live data updates",
    prompt: "Add real-time data updates using WebSocket or Server-Sent Events. Include connection status indicator, automatic reconnection, and optimistic UI updates.",
    category: "api",
    complexity: "high",
  },
  {
    id: "refactor-components",
    name: "Refactor Components",
    description: "Break down large components and improve code organization",
    prompt: "Refactor the codebase: extract reusable components, consolidate duplicate logic into shared utilities, improve naming conventions, add TypeScript types, and optimize re-renders.",
    category: "refactoring",
    complexity: "medium",
  },
  {
    id: "add-deploy-config",
    name: "Add Deployment Config",
    description: "Generate deployment configurations for major platforms",
    prompt: "Generate deployment configurations for Vercel, Netlify, Docker, and Railway. Include environment variable templates, health checks, and CI/CD pipeline definitions.",
    category: "deployment",
    complexity: "low",
  },
  {
    id: "add-responsive",
    name: "Make Responsive",
    description: "Ensure full mobile and tablet responsiveness",
    prompt: "Make the entire application fully responsive for mobile, tablet, and desktop. Add mobile navigation, touch-friendly interactions, and optimize layouts for small screens.",
    category: "ui",
    complexity: "medium",
  },
];
