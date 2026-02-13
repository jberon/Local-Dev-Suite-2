import { z } from "zod";
import { pgTable, text, varchar, bigint, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const promptTemplateCategories = ["dashboard", "ecommerce", "social", "productivity", "landing", "portfolio", "utility", "game"] as const;
export const difficultyLevels = ["beginner", "intermediate", "advanced"] as const;

export const promptTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(promptTemplateCategories),
  prompt: z.string(),
  tags: z.array(z.string()).optional(),
  difficulty: z.enum(difficultyLevels),
  designHints: z.object({
    palette: z.string().optional(),
    font: z.string().optional(),
    style: z.string().optional(),
  }).optional(),
  icon: z.string(),
  usageCount: z.number().default(0),
  createdAt: z.number(),
});

export const promptTemplates = pgTable("prompt_templates", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 30 }).notNull(),
  prompt: text("prompt").notNull(),
  tags: jsonb("tags").default([]),
  difficulty: varchar("difficulty", { length: 20 }).notNull(),
  designHints: jsonb("design_hints"),
  icon: varchar("icon", { length: 50 }).notNull(),
  usageCount: bigint("usage_count", { mode: "number" }).default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_prompt_templates_category").on(table.category),
]);

export const insertPromptTemplateSchema = createInsertSchema(promptTemplates).omit({ id: true });
export type PromptTemplate = z.infer<typeof promptTemplateSchema>;
export type PromptTemplateDb = typeof promptTemplates.$inferSelect;
export type InsertPromptTemplate = z.infer<typeof insertPromptTemplateSchema>;

export const designPresetCategories = ["minimal", "modern", "playful", "corporate", "creative", "bold"] as const;

export const designPresetSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(designPresetCategories),
  palette: z.object({
    primary: z.string(),
    secondary: z.string(),
    accent: z.string(),
    background: z.string(),
    foreground: z.string(),
  }),
  fontPairing: z.object({
    heading: z.string(),
    body: z.string(),
  }),
  style: z.string(),
  borderRadius: z.string().default("md"),
  preview: z.string().optional(),
  createdAt: z.number(),
});

export const designPresets = pgTable("design_presets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 30 }).notNull(),
  palette: jsonb("palette").notNull(),
  fontPairing: jsonb("font_pairing").notNull(),
  style: varchar("style", { length: 30 }).notNull(),
  borderRadius: varchar("border_radius", { length: 20 }).default("md"),
  preview: text("preview"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_design_presets_category").on(table.category),
]);

export const insertDesignPresetSchema = createInsertSchema(designPresets).omit({ id: true });
export type DesignPreset = z.infer<typeof designPresetSchema>;
export type DesignPresetDb = typeof designPresets.$inferSelect;
export type InsertDesignPreset = z.infer<typeof insertDesignPresetSchema>;

export const componentEntryCategories = ["navigation", "hero", "form", "card", "footer", "sidebar", "table", "modal", "list", "layout"] as const;

export const componentEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(componentEntryCategories),
  tags: z.array(z.string()).optional(),
  codeSnippet: z.string(),
  promptFragment: z.string(),
  difficulty: z.enum(difficultyLevels),
  preview: z.string().optional(),
  usageCount: z.number().default(0),
  createdAt: z.number(),
});

export const componentEntries = pgTable("component_entries", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 30 }).notNull(),
  tags: jsonb("tags").default([]),
  codeSnippet: text("code_snippet").notNull(),
  promptFragment: text("prompt_fragment").notNull(),
  difficulty: varchar("difficulty", { length: 20 }).notNull(),
  preview: text("preview"),
  usageCount: bigint("usage_count", { mode: "number" }).default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_component_entries_category").on(table.category),
]);

export const insertComponentEntrySchema = createInsertSchema(componentEntries).omit({ id: true });
export type ComponentEntry = z.infer<typeof componentEntrySchema>;
export type ComponentEntryDb = typeof componentEntries.$inferSelect;
export type InsertComponentEntry = z.infer<typeof insertComponentEntrySchema>;

export const shareTokenAccessLevels = ["read"] as const;

export const shareTokenSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  token: z.string(),
  accessLevel: z.string().default("read"),
  expiresAt: z.number().nullable(),
  createdAt: z.number(),
  revokedAt: z.number().nullable(),
});

export const shareTokens = pgTable("share_tokens", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  accessLevel: varchar("access_level", { length: 20 }).notNull().default("read"),
  expiresAt: bigint("expires_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  revokedAt: bigint("revoked_at", { mode: "number" }),
}, (table) => [
  index("idx_share_tokens_project_id").on(table.projectId),
  index("idx_share_tokens_token").on(table.token),
]);

export const insertShareTokenSchema = createInsertSchema(shareTokens).omit({ id: true });
export type ShareToken = z.infer<typeof shareTokenSchema>;
export type ShareTokenDb = typeof shareTokens.$inferSelect;
export type InsertShareToken = z.infer<typeof insertShareTokenSchema>;

export const importJobStatuses = ["pending", "fetching", "analyzing", "completed", "failed"] as const;

export const importJobSchema = z.object({
  id: z.string(),
  sourceUrl: z.string(),
  status: z.enum(importJobStatuses).default("pending"),
  extractedData: z.any().nullable(),
  generatedPrompt: z.string().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.number(),
  completedAt: z.number().nullable(),
});

export const importJobs = pgTable("import_jobs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  sourceUrl: text("source_url").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  extractedData: jsonb("extracted_data"),
  generatedPrompt: text("generated_prompt"),
  errorMessage: text("error_message"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  completedAt: bigint("completed_at", { mode: "number" }),
});

export const insertImportJobSchema = createInsertSchema(importJobs).omit({ id: true });
export type ImportJob = z.infer<typeof importJobSchema>;
export type ImportJobDb = typeof importJobs.$inferSelect;
export type InsertImportJob = z.infer<typeof insertImportJobSchema>;
