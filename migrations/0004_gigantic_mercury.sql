CREATE TABLE "autofix_history" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"session_id" varchar(128) NOT NULL,
	"project_id" varchar(36),
	"file_path" text,
	"model_used" text,
	"errors_found" integer DEFAULT 0 NOT NULL,
	"errors_fixed" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"success" boolean DEFAULT false NOT NULL,
	"strategies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"fix_type" varchar(20) DEFAULT 'local' NOT NULL,
	"duration_ms" integer,
	"source" varchar(20) DEFAULT 'static' NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learned_error_patterns" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"pattern_name" text NOT NULL,
	"regex" text NOT NULL,
	"category" varchar(30) NOT NULL,
	"frequency" integer DEFAULT 0 NOT NULL,
	"last_seen" bigint NOT NULL,
	"prevention" text NOT NULL,
	"auto_fix" text,
	"model_family" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_autofix_history_project_id" ON "autofix_history" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_autofix_history_created_at" ON "autofix_history" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_learned_error_patterns_category" ON "learned_error_patterns" USING btree ("category");