CREATE TABLE "published_apps" (
	"project_id" varchar(36) PRIMARY KEY NOT NULL,
	"project_name" text NOT NULL,
	"html" text NOT NULL,
	"published_at" bigint NOT NULL,
	"url" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_metrics" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"prompt_length" bigint NOT NULL,
	"model" varchar(200),
	"strategy" varchar(50),
	"duration_ms" bigint NOT NULL,
	"code_lines" bigint DEFAULT 0 NOT NULL,
	"file_count" bigint DEFAULT 0 NOT NULL,
	"success" bigint DEFAULT 1 NOT NULL,
	"error_message" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "code_reviews" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"provider" varchar(30) NOT NULL,
	"model" varchar(100) NOT NULL,
	"findings" jsonb DEFAULT '[]'::jsonb,
	"summary" text,
	"score" bigint,
	"code_snippet_reviewed" text,
	"created_at" bigint NOT NULL,
	"completed_at" bigint,
	"error_message" text
);
--> statement-breakpoint
CREATE TABLE "component_entries" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"category" varchar(30) NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb,
	"code_snippet" text NOT NULL,
	"prompt_fragment" text NOT NULL,
	"difficulty" varchar(20) NOT NULL,
	"preview" text,
	"usage_count" bigint DEFAULT 0,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_presets" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"category" varchar(30) NOT NULL,
	"palette" jsonb NOT NULL,
	"font_pairing" jsonb NOT NULL,
	"style" varchar(30) NOT NULL,
	"border_radius" varchar(20) DEFAULT 'md',
	"preview" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"source_url" text NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"extracted_data" jsonb,
	"generated_prompt" text,
	"error_message" text,
	"created_at" bigint NOT NULL,
	"completed_at" bigint
);
--> statement-breakpoint
CREATE TABLE "prompt_templates" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"category" varchar(30) NOT NULL,
	"prompt" text NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb,
	"difficulty" varchar(20) NOT NULL,
	"design_hints" jsonb,
	"icon" varchar(50) NOT NULL,
	"usage_count" bigint DEFAULT 0,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "share_tokens" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"token" varchar(64) NOT NULL,
	"access_level" varchar(20) DEFAULT 'read' NOT NULL,
	"expires_at" bigint,
	"created_at" bigint NOT NULL,
	"revoked_at" bigint,
	CONSTRAINT "share_tokens_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "business_hub_activities" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"hub_id" varchar(36) NOT NULL,
	"executive_id" text NOT NULL,
	"phase" text NOT NULL,
	"action" text NOT NULL,
	"result" jsonb,
	"budget_allocated" integer DEFAULT 0,
	"budget_spent" integer DEFAULT 0,
	"category" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_hub_deliverables" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"hub_id" varchar(36) NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"executive_id" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_hubs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"budget" integer DEFAULT 0 NOT NULL,
	"budget_spent" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'idle' NOT NULL,
	"strategy" jsonb DEFAULT '{}'::jsonb,
	"config" jsonb DEFAULT '{}'::jsonb,
	"iteration" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_research_entries" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"knowledge_base_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"summary" text,
	"source_url" text,
	"source_type" text DEFAULT 'web' NOT NULL,
	"category" text DEFAULT 'general' NOT NULL,
	"tags" text[] DEFAULT '{}',
	"relevance_score" integer DEFAULT 50,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "knowledge_bases" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"name" text DEFAULT 'Project Knowledge Base' NOT NULL,
	"description" text,
	"status" text DEFAULT 'idle' NOT NULL,
	"topic_count" integer DEFAULT 0 NOT NULL,
	"entry_count" integer DEFAULT 0 NOT NULL,
	"last_researched_at" bigint,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "component_memories" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"file_path" text NOT NULL,
	"source_project_id" varchar(36) NOT NULL,
	"source_project_name" text NOT NULL,
	"code" text NOT NULL,
	"category" varchar(30) DEFAULT 'component' NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"success_score" real DEFAULT 0.5 NOT NULL,
	"usage_count" bigint DEFAULT 0 NOT NULL,
	"kept_count" bigint DEFAULT 0 NOT NULL,
	"modified_count" bigint DEFAULT 0 NOT NULL,
	"starred" text DEFAULT 'false' NOT NULL,
	"starred_at" bigint,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_generation_metrics_project_id" ON "generation_metrics" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_generation_metrics_created_at" ON "generation_metrics" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_code_reviews_project_id" ON "code_reviews" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_component_entries_category" ON "component_entries" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_design_presets_category" ON "design_presets" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_prompt_templates_category" ON "prompt_templates" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_share_tokens_project_id" ON "share_tokens" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_share_tokens_token" ON "share_tokens" USING btree ("token");--> statement-breakpoint
CREATE INDEX "business_hub_activities_hub_id_idx" ON "business_hub_activities" USING btree ("hub_id");--> statement-breakpoint
CREATE INDEX "business_hub_deliverables_hub_id_idx" ON "business_hub_deliverables" USING btree ("hub_id");--> statement-breakpoint
CREATE INDEX "business_hubs_project_id_idx" ON "business_hubs" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "kb_research_entries_kb_id_idx" ON "kb_research_entries" USING btree ("knowledge_base_id");--> statement-breakpoint
CREATE INDEX "kb_research_entries_project_id_idx" ON "kb_research_entries" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "kb_research_entries_category_idx" ON "kb_research_entries" USING btree ("category");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_bases_project_id_idx" ON "knowledge_bases" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_component_memories_project_id" ON "component_memories" USING btree ("source_project_id");--> statement-breakpoint
CREATE INDEX "idx_component_memories_starred" ON "component_memories" USING btree ("starred");--> statement-breakpoint
CREATE INDEX "idx_component_memories_success_score" ON "component_memories" USING btree ("success_score");