import { z } from "zod";
import { pgTable, text, varchar, bigint, jsonb, real, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const projectFilesSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  path: z.string(),
  content: z.string(),
  language: z.string().optional(),
  size: z.number(),
  lineCount: z.number(),
  hash: z.string(),
  summary: z.string().optional(),
  imports: z.array(z.string()).optional(),
  exports: z.array(z.string()).optional(),
  dependencies: z.array(z.string()).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const projectFiles = pgTable("project_files", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  path: text("path").notNull(),
  content: text("content").notNull(),
  language: varchar("language", { length: 50 }),
  size: bigint("size", { mode: "number" }).notNull().default(0),
  lineCount: bigint("line_count", { mode: "number" }).notNull().default(0),
  hash: varchar("hash", { length: 64 }).notNull(),
  summary: text("summary"),
  imports: jsonb("imports").default([]),
  exports: jsonb("exports").default([]),
  dependencies: jsonb("dependencies").default([]),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_project_files_project_id").on(table.projectId),
]);

export const generationChunkStatuses = ["pending", "in_progress", "completed", "failed", "skipped"] as const;
export const generationChunkTypes = ["architecture", "schema", "component", "api", "styling", "testing", "documentation", "integration", "refactor"] as const;

export const generationChunkSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  pipelineId: z.string().optional(),
  parentChunkId: z.string().optional(),
  type: z.enum(generationChunkTypes),
  title: z.string(),
  description: z.string(),
  prompt: z.string(),
  targetFiles: z.array(z.string()),
  dependencies: z.array(z.string()),
  contextFiles: z.array(z.string()).optional(),
  status: z.enum(generationChunkStatuses),
  priority: z.number().default(0),
  estimatedTokens: z.number().optional(),
  actualTokens: z.number().optional(),
  output: z.string().optional(),
  result: z.object({
    filesCreated: z.array(z.string()),
    filesModified: z.array(z.string()),
    errors: z.array(z.string()),
  }).optional(),
  retryCount: z.number().default(0),
  maxRetries: z.number().default(3),
  startedAt: z.number().optional(),
  completedAt: z.number().optional(),
  createdAt: z.number(),
});

export const generationChunks = pgTable("generation_chunks", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  pipelineId: varchar("pipeline_id", { length: 36 }),
  parentChunkId: varchar("parent_chunk_id", { length: 36 }),
  type: varchar("type", { length: 30 }).notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  prompt: text("prompt").notNull(),
  targetFiles: jsonb("target_files").notNull().default([]),
  dependencies: jsonb("dependencies").notNull().default([]),
  contextFiles: jsonb("context_files").default([]),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  priority: bigint("priority", { mode: "number" }).notNull().default(0),
  estimatedTokens: bigint("estimated_tokens", { mode: "number" }),
  actualTokens: bigint("actual_tokens", { mode: "number" }),
  output: text("output"),
  result: jsonb("result"),
  retryCount: bigint("retry_count", { mode: "number" }).notNull().default(0),
  maxRetries: bigint("max_retries", { mode: "number" }).notNull().default(3),
  startedAt: bigint("started_at", { mode: "number" }),
  completedAt: bigint("completed_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_generation_chunks_project_id").on(table.projectId),
  index("idx_generation_chunks_status").on(table.status),
  index("idx_generation_chunks_pipeline_id").on(table.pipelineId),
]);

export const pipelineStatuses = ["pending", "running", "paused", "completed", "failed", "cancelled"] as const;

export const generationPipelineSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  originalPrompt: z.string(),
  status: z.enum(pipelineStatuses),
  totalChunks: z.number(),
  completedChunks: z.number(),
  failedChunks: z.number(),
  currentChunkId: z.string().optional(),
  config: z.object({
    parallelism: z.number().default(1),
    stopOnError: z.boolean().default(false),
    autoRetry: z.boolean().default(true),
    maxContextTokens: z.number().default(32000),
  }),
  stats: z.object({
    totalTokensUsed: z.number(),
    totalFilesGenerated: z.number(),
    totalLinesGenerated: z.number(),
    durationMs: z.number().optional(),
  }).optional(),
  startedAt: z.number().optional(),
  completedAt: z.number().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const generationPipelines = pgTable("generation_pipelines", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  originalPrompt: text("original_prompt").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  totalChunks: bigint("total_chunks", { mode: "number" }).notNull().default(0),
  completedChunks: bigint("completed_chunks", { mode: "number" }).notNull().default(0),
  failedChunks: bigint("failed_chunks", { mode: "number" }).notNull().default(0),
  currentChunkId: varchar("current_chunk_id", { length: 36 }),
  config: jsonb("config").notNull().default({}),
  stats: jsonb("stats"),
  startedAt: bigint("started_at", { mode: "number" }),
  completedAt: bigint("completed_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_generation_pipelines_project_id").on(table.projectId),
  index("idx_generation_pipelines_status").on(table.status),
]);

export const codeIndexSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  fileId: z.string(),
  filePath: z.string(),
  symbolType: z.enum(["function", "class", "interface", "type", "variable", "component", "hook", "api", "schema"]),
  symbolName: z.string(),
  signature: z.string().optional(),
  description: z.string().optional(),
  startLine: z.number(),
  endLine: z.number(),
  references: z.array(z.string()).optional(),
  embedding: z.array(z.number()).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const codeIndex = pgTable("code_index", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  fileId: varchar("file_id", { length: 36 }).notNull(),
  filePath: text("file_path").notNull(),
  symbolType: varchar("symbol_type", { length: 30 }).notNull(),
  symbolName: text("symbol_name").notNull(),
  signature: text("signature"),
  description: text("description"),
  startLine: bigint("start_line", { mode: "number" }).notNull(),
  endLine: bigint("end_line", { mode: "number" }).notNull(),
  references: jsonb("references").default([]),
  embedding: jsonb("embedding"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_code_index_project_id").on(table.projectId),
  index("idx_code_index_file_id").on(table.fileId),
]);

export const fileIndexSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  fileId: z.string(),
  filePath: z.string(),
  symbols: z.array(z.object({
    name: z.string(),
    kind: z.enum(["function", "class", "interface", "type", "variable", "constant", "enum", "component", "hook", "method", "property"]),
    exported: z.boolean(),
    line: z.number().optional(),
    signature: z.string().optional(),
  })),
  imports: z.array(z.object({
    module: z.string(),
    isRelative: z.boolean(),
    imports: z.array(z.string()),
  })),
  exports: z.array(z.string()),
  summary: z.object({
    description: z.string(),
    purpose: z.string(),
    dependencies: z.array(z.string()),
    exports: z.array(z.string()),
  }),
  keywords: z.array(z.string()),
  contentHash: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const fileIndex = pgTable("file_index", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  fileId: varchar("file_id", { length: 36 }).notNull(),
  filePath: text("file_path").notNull(),
  symbols: jsonb("symbols").notNull().default([]),
  imports: jsonb("imports").notNull().default([]),
  exports: jsonb("exports").notNull().default([]),
  summary: jsonb("summary").notNull().default({}),
  keywords: jsonb("keywords").notNull().default([]),
  contentHash: text("content_hash").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_file_index_project_id").on(table.projectId),
  index("idx_file_index_file_id").on(table.fileId),
]);

export const insertFileIndexSchema = createInsertSchema(fileIndex).omit({ id: true });
export type FileIndexEntry = z.infer<typeof fileIndexSchema>;
export type FileIndexDb = typeof fileIndex.$inferSelect;
export type InsertFileIndex = z.infer<typeof insertFileIndexSchema>;

export const schemaMigrationSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  version: z.number(),
  name: z.string(),
  description: z.string().optional(),
  changes: z.array(z.object({
    type: z.enum(["add_entity", "remove_entity", "add_field", "remove_field", "modify_field", "add_relation", "remove_relation"]),
    entity: z.string(),
    field: z.string().optional(),
    before: z.any().optional(),
    after: z.any().optional(),
  })),
  migrationSql: z.string().optional(),
  appliedAt: z.number().optional(),
  rolledBackAt: z.number().optional(),
  status: z.enum(["pending", "applied", "rolled_back", "failed"]),
  createdAt: z.number(),
});

export const schemaMigrations = pgTable("schema_migrations_log", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  version: bigint("version", { mode: "number" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  changes: jsonb("changes").notNull(),
  migrationSql: text("migration_sql"),
  appliedAt: bigint("applied_at", { mode: "number" }),
  rolledBackAt: bigint("rolled_back_at", { mode: "number" }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_schema_migrations_project_id").on(table.projectId),
]);

export const contextBudgetSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  chunkId: z.string().optional(),
  maxTokens: z.number(),
  usedTokens: z.number(),
  breakdown: z.object({
    systemPrompt: z.number(),
    userMessage: z.number(),
    codeContext: z.number(),
    chatHistory: z.number(),
    fileContents: z.number(),
  }),
  selectedFiles: z.array(z.object({
    path: z.string(),
    tokens: z.number(),
    relevanceScore: z.number(),
    reason: z.string(),
  })),
  truncatedFiles: z.array(z.string()).optional(),
  createdAt: z.number(),
});

export const contextBudgets = pgTable("context_budgets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  chunkId: varchar("chunk_id", { length: 36 }),
  maxTokens: bigint("max_tokens", { mode: "number" }).notNull(),
  usedTokens: bigint("used_tokens", { mode: "number" }).notNull(),
  breakdown: jsonb("breakdown").notNull(),
  selectedFiles: jsonb("selected_files").notNull(),
  truncatedFiles: jsonb("truncated_files").default([]),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_context_budgets_project_id").on(table.projectId),
]);

export const budgetWarningLevels = ["none", "warning", "critical", "exceeded"] as const;

export const projectBudgetSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  tokenLimit: z.number().nullable(),
  costLimit: z.number().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const projectBudgets = pgTable("project_budgets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  tokenLimit: integer("token_limit"),
  costLimit: real("cost_limit"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_project_budgets_project_id").on(table.projectId),
]);

export const budgetStatusSchema = z.object({
  withinBudget: z.boolean(),
  tokensUsed: z.number(),
  tokenLimit: z.number().nullable(),
  costUsed: z.number(),
  costLimit: z.number().nullable(),
  tokenPercent: z.number(),
  costPercent: z.number(),
  warningLevel: z.enum(budgetWarningLevels),
});

export const insertProjectBudgetSchema = createInsertSchema(projectBudgets).omit({ id: true });

export const insertProjectFileSchema = createInsertSchema(projectFiles).omit({ id: true });
export const insertGenerationChunkSchema = createInsertSchema(generationChunks).omit({ id: true });
export const insertGenerationPipelineSchema = createInsertSchema(generationPipelines).omit({ id: true });
export const insertCodeIndexSchema = createInsertSchema(codeIndex).omit({ id: true });
export const insertSchemaMigrationSchema = createInsertSchema(schemaMigrations).omit({ id: true });
export const insertContextBudgetSchema = createInsertSchema(contextBudgets).omit({ id: true });

export type ProjectFile = z.infer<typeof projectFilesSchema>;
export type GenerationChunk = z.infer<typeof generationChunkSchema>;
export type GenerationPipeline = z.infer<typeof generationPipelineSchema>;
export type CodeIndexEntry = z.infer<typeof codeIndexSchema>;
export type SchemaMigration = z.infer<typeof schemaMigrationSchema>;
export type ContextBudget = z.infer<typeof contextBudgetSchema>;
export type ProjectBudget = z.infer<typeof projectBudgetSchema>;
export type BudgetStatus = z.infer<typeof budgetStatusSchema>;

export const generationMetrics = pgTable("generation_metrics", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  promptLength: bigint("prompt_length", { mode: "number" }).notNull(),
  model: varchar("model", { length: 200 }),
  strategy: varchar("strategy", { length: 50 }),
  durationMs: bigint("duration_ms", { mode: "number" }).notNull(),
  codeLines: bigint("code_lines", { mode: "number" }).notNull().default(0),
  fileCount: bigint("file_count", { mode: "number" }).notNull().default(0),
  success: bigint("success", { mode: "number" }).notNull().default(1),
  errorMessage: text("error_message"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_generation_metrics_project_id").on(table.projectId),
  index("idx_generation_metrics_created_at").on(table.createdAt),
]);

export const insertGenerationMetricSchema = createInsertSchema(generationMetrics).omit({ id: true });
export type InsertGenerationMetric = z.infer<typeof insertGenerationMetricSchema>;
export type GenerationMetric = typeof generationMetrics.$inferSelect;

export type ProjectFileDb = typeof projectFiles.$inferSelect;
export type GenerationChunkDb = typeof generationChunks.$inferSelect;
export type GenerationPipelineDb = typeof generationPipelines.$inferSelect;
export type CodeIndexDb = typeof codeIndex.$inferSelect;
export type SchemaMigrationDb = typeof schemaMigrations.$inferSelect;
export type ContextBudgetDb = typeof contextBudgets.$inferSelect;
export type ProjectBudgetDb = typeof projectBudgets.$inferSelect;
