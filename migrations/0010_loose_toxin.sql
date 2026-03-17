CREATE TABLE "security_findings" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"rule_id" varchar(80) NOT NULL,
	"severity" varchar(20) NOT NULL,
	"category" varchar(40) NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"file_path" text,
	"line" integer,
	"snippet" text,
	"suggested_fix" text,
	"dismissed" boolean DEFAULT false NOT NULL,
	"dismissed_at" bigint,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_security_findings_project" ON "security_findings" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_security_findings_severity" ON "security_findings" USING btree ("severity");