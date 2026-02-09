# In-Memory State Audit

**Date:** 2026-02-09  
**Scope:** `server/services/` (excluding `__tests__/` and `node_modules`)

## Summary

This audit catalogs all in-memory state (Maps, Arrays, Sets, ManagedMaps) across server services. Each is classified as:

- **Ephemeral OK** — Cache, rate limiting, circuit breaker, or transient runtime state that is acceptable to lose on restart.
- **Should Persist** — State that accumulates value over time and ideally should survive restarts (e.g., learned patterns, user preferences, historical data).
- **Already Persisted** — State that has a PostgreSQL backup but keeps an in-memory copy for performance.

---

## Findings

| Service | State Variable(s) | Type | Classification | Justification |
|---|---|---|---|---|
| **FeedbackService** (`agent-queue/feedback-service.ts`) | `entries: FeedbackEntry[]` | Array | Already Persisted | Loads from `agentFeedback` DB table on first access; writes back via `persistEntry()`. In-memory copy is a performance cache. |
| **CostTracker** (`agent-queue/cost-tracker.ts`) | `entries: CostEntry[]` | Array | Already Persisted | Loads from `agentCosts` DB table on first access; persists each new entry. In-memory array capped at 1000 for fast lookups. |
| **DeadLetterQueue** (`agent-queue/dead-letter-queue.ts`) | `entries: DeadLetterEntry[]` | Array | Already Persisted | Loads from `deadLetterEntries` DB table; persists on add/remove. In-memory copy for fast access. |
| **FeedbackLoopService** (`feedback-loop.service.ts`) | `feedback: ManagedMap`, `refinements: PromptRefinement[]`, `issuePatterns: ManagedMap`, `templateWeightCache: Map`, `modelWeightCache: Map` | ManagedMap, Array, Map | Already Persisted | Syncs feedback from `agentFeedback` DB table via `syncFromDb()`. Weight caches and refinements are derived/ephemeral. |
| **KnowledgeSharingService** (`knowledge-sharing.service.ts`) | `entries: KnowledgeEntry[]` | Array | Already Persisted | Loads from `knowledgeEntries` DB table; persists new entries via `db.insert()`. In-memory copy for fast search. |
| **WebhookDeliveryService** (`webhook-delivery.service.ts`) | (internal delivery state) | — | Already Persisted | Uses DB for delivery persistence. |
| **ParallelAgentQueueService** (`parallel-agent-queue.service.ts`) | `jobs: Map<string, AgentJob>`, `completionTimes: number[]`, `activeAbortControllers: Map` | Map, Array | Already Persisted | Jobs are persisted via `JobPersistenceService` to DB. In-memory map is the active working set. AbortControllers and completion times are runtime-only. |
| **IdempotencyService** (`agent-queue/idempotency.ts`) | `records: Map<string, IdempotencyRecord>` | Map | Ephemeral OK | Short-lived deduplication records with 5-minute TTL. Self-cleaning. Loss on restart is acceptable — just allows a brief window of duplicate submissions. |
| **WebhookService** (`agent-queue/webhook-service.ts`) | `registrations: WebhookRegistration[]` | Array | Should Persist | Webhook registrations are lost on restart. Users must re-register webhooks after every restart. No DB backing. |
| **KvCacheService** (`kv-cache.service.ts`) | `cache: ManagedMap`, `contextIndex: ManagedMap` | ManagedMap | Ephemeral OK | General-purpose key-value cache with TTL. Designed to be ephemeral. |
| **LlmCacheService** (`llm-cache.service.ts`) | `cache: ManagedMap`, `pendingRequests: ManagedMap`, `requestQueue: BatchRequest[]` | ManagedMap, Array | Ephemeral OK | LLM response cache for deduplication. Losing it just means cache misses; requests will be re-executed. |
| **FewShotCacheService** (`few-shot-cache.service.ts`) | `cache: ManagedMap`, `globalExamples: FewShotExample[]` | ManagedMap, Array | Ephemeral OK | Built-in examples are re-initialized on startup. Dynamic examples are cache-like. |
| **SmartContextService** (`smart-context.service.ts`) | `projectMemories: ManagedMap`, `semanticChunks: ManagedMap` | ManagedMap | Should Persist | Conversation memory and semantic chunks for projects. Losing this means loss of conversation context across restarts. |
| **SmartTemplatesService** (`smart-templates.service.ts`) | `templates: ManagedMap`, `projectAnalyses: ManagedMap` | ManagedMap | Ephemeral OK | Template cache and project analysis results. Can be recomputed. |
| **LocalEmbeddingService** (`local-embedding.service.ts`) | `embeddingCache: ManagedMap` | ManagedMap | Ephemeral OK | Cached embeddings. Can be recomputed from source text. |
| **SemanticCodeSearchService** (`semantic-code-search.service.ts`) | `indices: ManagedMap`, `tokenWeights: ManagedMap` | ManagedMap | Ephemeral OK | Code search indices rebuilt from source files on demand. |
| **QuantizationDetectorService** (`quantization-detector.service.ts`) | `modelCache: ManagedMap` | ManagedMap | Ephemeral OK | Cached model quantization info. Re-detected on demand. |
| **AutonomyLevelService** (`autonomy-level.service.ts`) | `projectLevels: ManagedMap`, `sessionStartTimes: ManagedMap`, `customConfigs: ManagedMap`, `actionLog: Array` | ManagedMap, Array | Should Persist | Per-project autonomy levels and custom configs are user preferences lost on restart. Action log has audit value. |
| **ExtendedThinkingService** (`extended-thinking.service.ts`) | `sessions: ManagedMap`, `projectModes: ManagedMap`, `loopCounts: ManagedMap`, `customConfigs: ManagedMap` | ManagedMap | Ephemeral OK | Active thinking sessions are transient. Project modes could be persisted but are lightweight config. |
| **BuildModeService** (`build-mode.service.ts`) | `projectModes: ManagedMap`, `modeHistory: Array` | ManagedMap, Array | Should Persist | Per-project build mode preferences and history lost on restart. Users must reconfigure after restart. |
| **ModelRouterService** (`model-router.service.ts`) | `modelTiers: ManagedMap`, `routingHistory: Array`, `outcomeHistory: ManagedMap` | ManagedMap, Array | Should Persist | Routing history and outcome data used for adaptive model selection. Losing this resets learning. |
| **ModelProviderService** (`model-provider.service.ts`) | `modelRegistry: ManagedMap`, `routingPolicies: ModelRoutingPolicy[]`, `hotSwapHistory: Array` | ManagedMap, Array | Should Persist | Model registry and routing policies are configuration. Hot-swap history has operational value. |
| **ModelPoolManagerService** (`model-pool-manager.service.ts`) | `slots: Map`, `discoveredModels: Map`, `waitQueue: Array`, `completionTimestamps: number[]` | Map, Array | Ephemeral OK | Active runtime state for model slot management. Slots and wait queue are inherently transient. Models re-discovered on startup. |
| **FeedbackLearningService** (`feedback-learning.service.ts`) | `feedback: ManagedMap`, `patterns: ManagedMap`, `globalPatterns: LearnedPattern[]` | ManagedMap, Array | Should Persist | Learned patterns from user feedback. No DB backing. Losing this resets all learned improvements. |
| **UserPreferenceLearningService** (`user-preference-learning.service.ts`) | `modifications: ManagedMap`, `preferences: ManagedMap`, `patterns: LearningPattern[]` | ManagedMap, Array | Should Persist | Learned user coding preferences. No DB backing. Losing this resets personalization. |
| **ErrorPreventionService** (`error-prevention.service.ts`) | `patterns: ErrorPattern[]`, `history: ManagedMap`, `learnedPatterns: ManagedMap` | Array, ManagedMap | Should Persist | Error history and learned patterns improve over time. No DB backing. |
| **ErrorLearningService** (`error-learning.service.ts`) | (in-memory learning state) | — | Should Persist | Error learning data with no DB backing. Resets on restart. |
| **ProjectMemoryService** (`project-memory.service.ts`) | `projectContexts: ManagedMap`, `errorHistory: ManagedMap`, `activeDependencies: ManagedMap` | ManagedMap | Should Persist | Project context, error history, and dependency tracking. No DB backing. Critical for maintaining project understanding across sessions. |
| **StyleMemoryService** (`style-memory.service.ts`) | (in-memory style patterns) | — | Should Persist | Learned style preferences per project. No DB backing. Resets on restart. |
| **OutcomeLearningService** (`outcome-learning.service.ts`) | (in-memory outcome data) | — | Should Persist | Outcome learning data with no DB backing. Resets on restart. |
| **DesignModeService** (`design-mode.service.ts`) | `mockups: ManagedMap`, `templates: ManagedMap`, `projectStyles: ManagedMap` | ManagedMap | Should Persist | Design mockups and project styles. No DB backing. User-created design assets lost on restart. |
| **DiscussionModeService** (`discussion-mode.service.ts`) | `sessions: ManagedMap` | ManagedMap | Ephemeral OK | Active discussion sessions are transient by nature. |
| **DeploymentService** (`deployment.service.ts`) | `deployments: ManagedMap`, `packages: ManagedMap` | ManagedMap | Should Persist | Deployment records and packages. No DB backing. Deployment history lost on restart. |
| **PatternLibraryService** (`pattern-library.service.ts`) | `patterns: ManagedMap`, `categoryIndex: ManagedMap` | ManagedMap | Should Persist | Code pattern library. No DB backing. Accumulated patterns lost on restart. |
| **SpeculativeDecodingService** (`speculative-decoding.service.ts`) | `modelPairs: ManagedMap`, `performanceStats: ManagedMap` | ManagedMap | Ephemeral OK | Model pair config and performance stats. Lightweight config that can be re-established. |
| **ImageImportService** (`image-import.service.ts`) | `imports: ManagedMap` | ManagedMap | Should Persist | Imported design references. No DB backing. |
| **AdaptiveTemperatureService** (`adaptive-temperature.service.ts`) | `profiles: ManagedMap`, `signals: ManagedMap` | ManagedMap | Ephemeral OK | Temperature tuning profiles and quality signals. Can re-adapt quickly. |
| **SelfValidationService** (`self-validation.service.ts`) | `loops: ManagedMap`, `rules: ValidationRule[]` | ManagedMap, Array | Ephemeral OK | Active validation loops are transient. Rules are re-initialized on startup. |
| **RefactoringAgentService** (`refactoring-agent.service.ts`) | `codeSmellPatterns: ManagedMap` | ManagedMap | Ephemeral OK | Static regex patterns for code smell detection. Re-initialized on startup. |
| **MultiStepReasoningService** (`multi-step-reasoning.service.ts`) | `chains: ManagedMap`, `stepTemplates: ManagedMap` | ManagedMap | Ephemeral OK | Active reasoning chains are transient. Templates are re-initialized. |
| **TaskDecompositionService** (`task-decomposition.service.ts`) | `activeTasks: ManagedMap`, `strategies: DecompositionStrategy[]` | ManagedMap, Array | Ephemeral OK | Active task decompositions are transient. Strategies re-initialized on startup. |
| **AutoFixLoopService** (`auto-fix-loop.service.ts`) | `activeSessions: ManagedMap`, `fixStrategies: FixStrategy[]` | ManagedMap, Array | Ephemeral OK | Active fix sessions are transient. Strategies re-initialized on startup. |
| **ClosedLoopAutofixService** (`closed-loop-autofix.service.ts`) | `activeSessions: ManagedMap`, `categoryFixTracking: ManagedMap` | ManagedMap | Ephemeral OK | Active sessions are transient. Category tracking is session-scoped. |
| **GenerationCheckpointService** (`generation-checkpoint.service.ts`) | `checkpoints: ManagedMap`, `pendingFiles: ManagedMap` | ManagedMap | Ephemeral OK | In-flight generation checkpoints. Transient by nature. |
| **V2OrchestratorService** (`v2-orchestrator.service.ts`) | `promptHashCache: ManagedMap` | ManagedMap | Ephemeral OK | Prompt deduplication cache. Loss just means cache misses. |
| **CodeRunnerService** (`code-runner.service.ts`) | `runningProcesses: ManagedMap` | ManagedMap | Ephemeral OK | Tracks currently running processes. Inherently transient. |
| **SequentialBuildService** (`sequential-build.service.ts`) | `pipelines: ManagedMap` | ManagedMap | Ephemeral OK | Active build pipelines. Transient by nature. |
| **TwoPassContextService** (`two-pass-context.service.ts`) | `reductions: ManagedMap` | ManagedMap | Ephemeral OK | Context reduction cache. Can be recomputed. |
| **VisualEditorService** (`visual-editor.service.ts`) | `elementMappings: ManagedMap` | ManagedMap | Ephemeral OK | Element-to-code mappings for visual editing. Rebuilt on demand. |
| **HooksService** (`hooks.service.ts`) | `projectHooks: ManagedMap` | ManagedMap | Should Persist | Per-project lifecycle hooks configuration. No DB backing. |
| **OutputParserService** (`output-parser.service.ts`) | `statsMap: ManagedMap` | ManagedMap | Ephemeral OK | Parse statistics. Diagnostic/monitoring data. |
| **InitializerService** (`initializer.service.ts`) | `manifests: ManagedMap` | ManagedMap | Ephemeral OK | Feature manifests generated per project. Can be regenerated. |
| **ProjectStateService** (`project-state.service.ts`) | `states: ManagedMap` | ManagedMap | Should Persist | Active project state. No DB backing. Loss means projects lose their working state. |
| **CodeQualityPipelineService** (`code-quality-pipeline.service.ts`) | `analysisHistory: ManagedMap`, `issueCounter: ManagedMap` | ManagedMap | Ephemeral OK | Analysis history and issue counts. Diagnostic data that can be rebuilt. |
| **DeployPackageService** (`deploy-package.service.ts`) | `packageCache: ManagedMap` | ManagedMap | Ephemeral OK | Cached deployment packages. Can be regenerated. |
| **ResilienceService** (`resilience.service.ts`) | `bulkheads: ManagedMap` | ManagedMap | Ephemeral OK | Bulkhead concurrency tracking. Runtime state. |
| **LocalModelOptimizerService** (`local-model-optimizer.service.ts`) | `modelProfiles: ManagedMap` | ManagedMap | Ephemeral OK | Local model performance profiles. Re-profiled on demand. |
| **ParallelPipelineOrchestratorService** (`parallel-pipeline-orchestrator.service.ts`) | `pipelines: Map`, `definitions: Map` | Map | Ephemeral OK | Active pipeline execution state. Transient by nature. |
| **LocalProjectBuilderService** (`local-project-builder.service.ts`) | `runningProjects: ManagedMap`, `usedPorts: Set<number>` | ManagedMap, Set | Ephemeral OK | Tracks running local dev servers and port allocations. Inherently runtime state. |
| **WorkerPool** (`worker-pool.service.ts`) | `workers: WorkerEntry[]`, `queue: QueuedTask[]` | Array | Ephemeral OK | Active worker threads and task queue. Runtime infrastructure. |
| **HealthAlertsService** (`health-alerts.service.ts`) | `alerts: HealthAlert[]` | Array | Ephemeral OK | Recent health alerts capped at 100. Monitoring data regenerated by ongoing health checks. |
| **PerformanceProfilerService** (`performance-profiler.service.ts`) | `metrics: PerformanceMetric[]`, `activeOperations: ManagedMap` | Array, ManagedMap | Ephemeral OK | Performance metrics and active operation tracking. Monitoring/diagnostic data. |
| **HeapMonitorService** (`heap-monitor.service.ts`) | `history: HeapSnapshot[]` | Array | Ephemeral OK | Heap usage snapshots. Monitoring data regenerated continuously. |
| **ParallelAgentQueueService** (`parallel-agent-queue.service.ts`) | `completionTimes: number[]`, `activeAbortControllers: Map` | Array, Map | Ephemeral OK | Throughput tracking and abort controllers. Runtime-only state. |
| **DreamTeamService** (`dream-team.service.ts`) | `coreTeam: DreamTeamMember[]` | Array | Ephemeral OK | Static team member definitions initialized from constants. Not user-modifiable state. |
| **UIUXAgentService** (`uiux-agent.service.ts`) | `componentPatterns: ComponentPattern[]` | Array | Ephemeral OK | Static component patterns re-initialized on startup. |
| **LiveSyntaxValidatorService** (`live-syntax-validator.service.ts`) | `jsKeywords: Set`, `tsKeywords: Set` | Set | Ephemeral OK | Static keyword sets for syntax validation. Re-initialized on startup. |
| **DependencyHealthService** (`dependency-health.service.ts`) | `knownVulnerabilities: KnownVulnerability[]`, `latestVersionCache: ManagedMap` | Array, ManagedMap | Ephemeral OK | Vulnerability definitions and version cache. Re-fetched/re-initialized on demand. |
| **RuntimeFeedbackService** (`runtime-feedback.service.ts`) | `activeSessions: ManagedMap`, `errorPatterns: ErrorPattern[]` | ManagedMap, Array | Ephemeral OK | Active runtime sessions and static error patterns. Transient/re-initialized. |
| **StreamingBudgetService** (`streaming-budget.service.ts`) | `completionPatterns: RegExp[]` | Array | Ephemeral OK | Static regex patterns. Re-initialized on startup. |
| **ParallelPipelineService** (`parallel-pipeline.service.ts`) | `completedStreams: WorkStream[]`, `stateListeners: Array` | Array | Ephemeral OK | Active pipeline execution state and event listeners. Transient. |

---

## Priority Recommendations

### High Priority (Should Persist — High Value)
1. **ProjectMemoryService** — Project context and error history are critical for maintaining understanding across sessions.
2. **FeedbackLearningService** — Learned patterns from feedback improve generation quality over time.
3. **UserPreferenceLearningService** — Personalization data takes time to accumulate.
4. **ModelRouterService** — Adaptive routing history improves model selection.
5. **ErrorPreventionService** — Learned error patterns prevent recurring issues.
6. **DeploymentService** — Deployment records have operational/audit value.

### Medium Priority (Should Persist — Moderate Value)
7. **WebhookService** — Webhook registrations require user re-registration on restart.
8. **DesignModeService** — User-created design mockups and styles.
9. **PatternLibraryService** — Accumulated code patterns.
10. **BuildModeService** — Per-project mode preferences.
11. **AutonomyLevelService** — Per-project autonomy configuration.
12. **ProjectStateService** — Active project working state.
13. **HooksService** — Per-project lifecycle hooks.
14. **ImageImportService** — Imported design references.
15. **SmartContextService** — Conversation memory for projects.

### No Action Needed
- **Already Persisted** services (FeedbackService, CostTracker, DeadLetterQueue, FeedbackLoopService, KnowledgeSharingService, ParallelAgentQueueService) already have DB backing.
- **Ephemeral OK** services store caches, runtime state, or static patterns that are acceptable to lose.
