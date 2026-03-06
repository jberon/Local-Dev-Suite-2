import { z } from "zod";
import { pgTable, text, varchar, bigint, jsonb, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const knowledgeEntrySourceSchema = z.enum(["web", "manual", "documentation", "api-docs"]);
export type KnowledgeEntrySource = z.infer<typeof knowledgeEntrySourceSchema>;

export const knowledgeBaseStatusSchema = z.enum(["idle", "researching", "indexing", "ready", "error"]);
export type KnowledgeBaseStatus = z.infer<typeof knowledgeBaseStatusSchema>;

export const researchDepthSchema = z.enum(["quick", "standard", "deep"]);
export type ResearchDepth = z.infer<typeof researchDepthSchema>;

export const knowledgeBases = pgTable("knowledge_bases", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  name: text("name").notNull().default("Project Knowledge Base"),
  description: text("description"),
  status: text("status").notNull().default("idle"),
  topicCount: integer("topic_count").notNull().default(0),
  entryCount: integer("entry_count").notNull().default(0),
  lastResearchedAt: bigint("last_researched_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  uniqueIndex("knowledge_bases_project_id_idx").on(table.projectId),
]);

export const insertKnowledgeBaseSchema = createInsertSchema(knowledgeBases).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertKnowledgeBase = z.infer<typeof insertKnowledgeBaseSchema>;
export type KnowledgeBase = typeof knowledgeBases.$inferSelect;

export const kbResearchEntries = pgTable("kb_research_entries", {
  id: varchar("id", { length: 36 }).primaryKey(),
  knowledgeBaseId: varchar("knowledge_base_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  summary: text("summary"),
  sourceUrl: text("source_url"),
  sourceType: text("source_type").notNull().default("web"),
  category: text("category").notNull().default("general"),
  tags: text("tags").array().default([]),
  relevanceScore: integer("relevance_score").default(50),
  metadata: jsonb("metadata").default({}),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("kb_research_entries_kb_id_idx").on(table.knowledgeBaseId),
  index("kb_research_entries_project_id_idx").on(table.projectId),
  index("kb_research_entries_category_idx").on(table.category),
]);

export const insertKBResearchEntrySchema = createInsertSchema(kbResearchEntries).omit({
  id: true,
  createdAt: true,
});
export type InsertKBResearchEntry = z.infer<typeof insertKBResearchEntrySchema>;
export type KBResearchEntry = typeof kbResearchEntries.$inferSelect;
