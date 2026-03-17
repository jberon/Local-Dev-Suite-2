CREATE TABLE "project_snapshots" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"snapshot_number" bigint NOT NULL,
	"label" text NOT NULL,
	"trigger" varchar(30) DEFAULT 'manual_edit' NOT NULL,
	"file_diff" jsonb NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "project_snapshots_project_idx" ON "project_snapshots" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_snapshots_created_at_idx" ON "project_snapshots" USING btree ("created_at");