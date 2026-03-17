import { z } from "zod";
import { pgTable, text, varchar, bigint, jsonb, index, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const securitySeverities = ["critical", "high", "medium", "low", "info"] as const;
export const securityCategories = ["xss", "injection", "secrets", "eval", "insecure-http", "data-exposure", "prototype-pollution", "misc"] as const;

export const securityFindings = pgTable("security_findings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  ruleId: varchar("rule_id", { length: 80 }).notNull(),
  severity: varchar("severity", { length: 20 }).notNull(),
  category: varchar("category", { length: 40 }).notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  filePath: text("file_path"),
  line: integer("line"),
  snippet: text("snippet"),
  suggestedFix: text("suggested_fix"),
  dismissed: boolean("dismissed").default(false).notNull(),
  dismissedAt: bigint("dismissed_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_security_findings_project").on(table.projectId),
  index("idx_security_findings_severity").on(table.severity),
]);

export const securityFindingSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  ruleId: z.string(),
  severity: z.enum(securitySeverities),
  category: z.enum(securityCategories),
  title: z.string(),
  description: z.string(),
  filePath: z.string().nullable().optional(),
  line: z.number().nullable().optional(),
  snippet: z.string().nullable().optional(),
  suggestedFix: z.string().nullable().optional(),
  dismissed: z.boolean(),
  dismissedAt: z.number().nullable().optional(),
  createdAt: z.number(),
});

export const insertSecurityFindingSchema = createInsertSchema(securityFindings).omit({
  id: true,
  createdAt: true,
});

export type SecurityFinding = z.infer<typeof securityFindingSchema>;
export type SecurityFindingDb = typeof securityFindings.$inferSelect;
export type InsertSecurityFinding = z.infer<typeof insertSecurityFindingSchema>;

export const securityScanResultSchema = z.object({
  projectId: z.string(),
  findings: z.array(securityFindingSchema),
  scannedAt: z.number(),
  scannedFiles: z.number(),
  totalIssues: z.number(),
  criticalCount: z.number(),
  highCount: z.number(),
  mediumCount: z.number(),
  lowCount: z.number(),
  securityScore: z.number(),
});

export type SecurityScanResult = z.infer<typeof securityScanResultSchema>;

const SEVERITY_WEIGHTS: Record<string, number> = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
  info: 1,
};

export function computeSecurityScore(findings: Array<{ severity: string; dismissed?: boolean }>): number {
  const active = findings.filter(f => !f.dismissed);
  if (active.length === 0) return 100;
  let deductions = 0;
  for (const f of active) {
    deductions += SEVERITY_WEIGHTS[f.severity] || 1;
  }
  return Math.max(0, Math.min(100, 100 - deductions));
}
