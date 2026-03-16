CREATE TABLE "business_hub_goals" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"hub_id" varchar(36) NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'not_started' NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"source_deliverable_id" varchar(36),
	"notes" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "business_hub_goals_hub_id_idx" ON "business_hub_goals" USING btree ("hub_id");