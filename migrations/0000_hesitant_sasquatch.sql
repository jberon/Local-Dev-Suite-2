CREATE TABLE "analytics_events" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"type" varchar(50) NOT NULL,
	"project_id" varchar(36),
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"timestamp" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedbacks" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"rating" varchar(10) NOT NULL,
	"comment" text,
	"prompt" text NOT NULL,
	"generated_code" text,
	"template_used" varchar(100),
	"timestamp" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "insights" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"type" varchar(20) NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"actionable" text DEFAULT 'false' NOT NULL,
	"priority" varchar(10) NOT NULL,
	"data" jsonb,
	"generated_at" bigint NOT NULL,
	"expires_at" bigint
);
--> statement-breakpoint
CREATE TABLE "project_versions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"version" bigint NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"snapshot" jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"is_auto_save" text DEFAULT 'false' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"messages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"generated_code" text,
	"generated_files" jsonb DEFAULT '[]'::jsonb,
	"data_model" jsonb,
	"last_prompt" text,
	"validation" jsonb,
	"generation_metrics" jsonb,
	"plan" jsonb,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_logs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"team_member_id" varchar(36) NOT NULL,
	"team_member_name" varchar(100) NOT NULL,
	"action" varchar(20) NOT NULL,
	"content" text NOT NULL,
	"metadata" jsonb,
	"timestamp" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_costs" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"job_id" varchar(64) NOT NULL,
	"model" varchar(255) NOT NULL,
	"provider" varchar(100) NOT NULL,
	"input_tokens" bigint DEFAULT 0 NOT NULL,
	"output_tokens" bigint DEFAULT 0 NOT NULL,
	"estimated_cost_usd" text DEFAULT '0' NOT NULL,
	"timestamp" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_feedback" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"job_id" varchar(64) NOT NULL,
	"project_id" varchar(64) NOT NULL,
	"rating" varchar(20) NOT NULL,
	"comment" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_jobs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"project_name" text NOT NULL,
	"prompt" text NOT NULL,
	"status" varchar(20) DEFAULT 'queued' NOT NULL,
	"priority" bigint DEFAULT 5 NOT NULL,
	"queued_at" bigint NOT NULL,
	"started_at" bigint,
	"completed_at" bigint,
	"slot_id" text,
	"model" text,
	"error" text,
	"tokens_used" bigint DEFAULT 0 NOT NULL,
	"phase" text DEFAULT 'Waiting' NOT NULL,
	"progress" bigint DEFAULT 0 NOT NULL,
	"complexity_score" bigint DEFAULT 0 NOT NULL,
	"retry_count" bigint DEFAULT 0 NOT NULL,
	"max_retries" bigint DEFAULT 3 NOT NULL,
	"preferred_model" text
);
--> statement-breakpoint
CREATE TABLE "business_cases" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"version" bigint DEFAULT 1 NOT NULL,
	"app_name" text NOT NULL,
	"tagline" text,
	"problem_statement" text NOT NULL,
	"target_audience" text NOT NULL,
	"value_proposition" text NOT NULL,
	"industry" text,
	"competitors" jsonb,
	"differentiators" jsonb,
	"core_features" jsonb NOT NULL,
	"future_features" jsonb,
	"tech_stack" jsonb,
	"integrations" jsonb,
	"monetization" text,
	"pricing_model" text,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "circuit_breaker_state" (
	"model_id" varchar(255) PRIMARY KEY NOT NULL,
	"failures" bigint DEFAULT 0 NOT NULL,
	"last_failure" bigint DEFAULT 0 NOT NULL,
	"state" varchar(20) DEFAULT 'closed' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dead_letter_entries" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"job_id" varchar(64) NOT NULL,
	"project_id" varchar(64) NOT NULL,
	"project_name" text DEFAULT '' NOT NULL,
	"prompt" text DEFAULT '' NOT NULL,
	"failure_reason" text NOT NULL,
	"exhausted_at" bigint NOT NULL,
	"retry_count" bigint DEFAULT 0 NOT NULL,
	"job_data" jsonb
);
--> statement-breakpoint
CREATE TABLE "dream_team_members" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"title" text NOT NULL,
	"role" varchar(20) NOT NULL,
	"avatar" varchar(50) NOT NULL,
	"color" varchar(30) NOT NULL,
	"expertise" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"personality" text NOT NULL,
	"catchphrase" text,
	"is_core" text DEFAULT 'true' NOT NULL,
	"created_for_project" varchar(36),
	"inspiration" text
);
--> statement-breakpoint
CREATE TABLE "knowledge_entries" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"project_name" text NOT NULL,
	"prompt" text NOT NULL,
	"patterns" text[] DEFAULT '{}' NOT NULL,
	"solution" text NOT NULL,
	"category" varchar(50) NOT NULL,
	"created_at" bigint NOT NULL,
	"use_count" bigint DEFAULT 0 NOT NULL,
	"relevance_score" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_outcomes" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"model" varchar(255) NOT NULL,
	"role" varchar(20) NOT NULL,
	"success" boolean NOT NULL,
	"completion_time_ms" bigint NOT NULL,
	"tokens_used" bigint NOT NULL,
	"error_message" text,
	"prompt_category" varchar(50),
	"timestamp" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_readmes" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"version" bigint DEFAULT 1 NOT NULL,
	"content" text NOT NULL,
	"sections" jsonb NOT NULL,
	"generated_by" varchar(100) NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_teams" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"core_members" jsonb NOT NULL,
	"specialists" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"job_id" varchar(64) NOT NULL,
	"url" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"attempts" bigint DEFAULT 0 NOT NULL,
	"max_attempts" bigint DEFAULT 3 NOT NULL,
	"last_attempt_at" bigint,
	"last_error" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "code_index" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"file_id" varchar(36) NOT NULL,
	"file_path" text NOT NULL,
	"symbol_type" varchar(30) NOT NULL,
	"symbol_name" text NOT NULL,
	"signature" text,
	"description" text,
	"start_line" bigint NOT NULL,
	"end_line" bigint NOT NULL,
	"references" jsonb DEFAULT '[]'::jsonb,
	"embedding" jsonb,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "context_budgets" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"chunk_id" varchar(36),
	"max_tokens" bigint NOT NULL,
	"used_tokens" bigint NOT NULL,
	"breakdown" jsonb NOT NULL,
	"selected_files" jsonb NOT NULL,
	"truncated_files" jsonb DEFAULT '[]'::jsonb,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file_index" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"file_id" varchar(36) NOT NULL,
	"file_path" text NOT NULL,
	"symbols" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"imports" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"exports" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_chunks" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"pipeline_id" varchar(36),
	"parent_chunk_id" varchar(36),
	"type" varchar(30) NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"prompt" text NOT NULL,
	"target_files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dependencies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"context_files" jsonb DEFAULT '[]'::jsonb,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"priority" bigint DEFAULT 0 NOT NULL,
	"estimated_tokens" bigint,
	"actual_tokens" bigint,
	"output" text,
	"result" jsonb,
	"retry_count" bigint DEFAULT 0 NOT NULL,
	"max_retries" bigint DEFAULT 3 NOT NULL,
	"started_at" bigint,
	"completed_at" bigint,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_pipelines" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"original_prompt" text NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"total_chunks" bigint DEFAULT 0 NOT NULL,
	"completed_chunks" bigint DEFAULT 0 NOT NULL,
	"failed_chunks" bigint DEFAULT 0 NOT NULL,
	"current_chunk_id" varchar(36),
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"stats" jsonb,
	"started_at" bigint,
	"completed_at" bigint,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_budgets" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"token_limit" integer,
	"cost_limit" real,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_files" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"path" text NOT NULL,
	"content" text NOT NULL,
	"language" varchar(50),
	"size" bigint DEFAULT 0 NOT NULL,
	"line_count" bigint DEFAULT 0 NOT NULL,
	"hash" varchar(64) NOT NULL,
	"summary" text,
	"imports" jsonb DEFAULT '[]'::jsonb,
	"exports" jsonb DEFAULT '[]'::jsonb,
	"dependencies" jsonb DEFAULT '[]'::jsonb,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schema_migrations_log" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"version" bigint NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"changes" jsonb NOT NULL,
	"migration_sql" text,
	"applied_at" bigint,
	"rolled_back_at" bigint,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_analytics_events_project_id" ON "analytics_events" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_analytics_events_type" ON "analytics_events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_feedbacks_project_id" ON "feedbacks" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_project_versions_project_id" ON "project_versions" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_activity_logs_project_id" ON "activity_logs" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_agent_costs_job_id" ON "agent_costs" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "idx_agent_costs_model" ON "agent_costs" USING btree ("model");--> statement-breakpoint
CREATE INDEX "idx_agent_feedback_project_id" ON "agent_feedback" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_agent_feedback_job_id" ON "agent_feedback" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "idx_agent_jobs_project_id" ON "agent_jobs" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_agent_jobs_status" ON "agent_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_business_cases_project_id" ON "business_cases" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_dead_letter_entries_project_id" ON "dead_letter_entries" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_dead_letter_entries_job_id" ON "dead_letter_entries" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "idx_knowledge_entries_project_id" ON "knowledge_entries" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_knowledge_entries_category" ON "knowledge_entries" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_performance_outcomes_model" ON "performance_outcomes" USING btree ("model");--> statement-breakpoint
CREATE INDEX "idx_project_readmes_project_id" ON "project_readmes" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_project_teams_project_id" ON "project_teams" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_webhook_deliveries_status" ON "webhook_deliveries" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_webhook_deliveries_job_id" ON "webhook_deliveries" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "idx_code_index_project_id" ON "code_index" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_code_index_file_id" ON "code_index" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_context_budgets_project_id" ON "context_budgets" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_file_index_project_id" ON "file_index" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_file_index_file_id" ON "file_index" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_generation_chunks_project_id" ON "generation_chunks" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_generation_chunks_status" ON "generation_chunks" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_generation_chunks_pipeline_id" ON "generation_chunks" USING btree ("pipeline_id");--> statement-breakpoint
CREATE INDEX "idx_generation_pipelines_project_id" ON "generation_pipelines" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_generation_pipelines_status" ON "generation_pipelines" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_project_budgets_project_id" ON "project_budgets" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_project_files_project_id" ON "project_files" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_schema_migrations_project_id" ON "schema_migrations_log" USING btree ("project_id");