import { z } from "zod";
import { pgTable, text, varchar, bigint, jsonb, index, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const componentMemorySchema = z.object({
  id: z.string(),
  name: z.string(),
  filePath: z.string(),
  sourceProjectId: z.string(),
  sourceProjectName: z.string(),
  code: z.string(),
  category: z.string(),
  tags: z.array(z.string()),
  successScore: z.number().min(0).max(1),
  usageCount: z.number().default(0),
  keptCount: z.number().default(0),
  modifiedCount: z.number().default(0),
  starred: z.boolean().default(false),
  starredAt: z.number().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type ComponentMemory = z.infer<typeof componentMemorySchema>;

export const componentMemories = pgTable("component_memories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  filePath: text("file_path").notNull(),
  sourceProjectId: varchar("source_project_id", { length: 36 }).notNull(),
  sourceProjectName: text("source_project_name").notNull(),
  code: text("code").notNull(),
  category: varchar("category", { length: 30 }).notNull().default("component"),
  tags: jsonb("tags").notNull().default([]),
  successScore: real("success_score").notNull().default(0.5),
  usageCount: bigint("usage_count", { mode: "number" }).notNull().default(0),
  keptCount: bigint("kept_count", { mode: "number" }).notNull().default(0),
  modifiedCount: bigint("modified_count", { mode: "number" }).notNull().default(0),
  starred: text("starred").notNull().default("false"),
  starredAt: bigint("starred_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_component_memories_project_id").on(table.sourceProjectId),
  index("idx_component_memories_starred").on(table.starred),
  index("idx_component_memories_success_score").on(table.successScore),
]);

export const insertComponentMemorySchema = createInsertSchema(componentMemories).omit({ id: true });
export type ComponentMemoryDb = typeof componentMemories.$inferSelect;
export type InsertComponentMemory = z.infer<typeof insertComponentMemorySchema>;
