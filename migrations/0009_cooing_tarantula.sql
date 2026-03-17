CREATE TABLE "deployments" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"provider" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"url" text,
	"site_id" text,
	"deploy_external_id" text,
	"error" text,
	"logs" jsonb DEFAULT '[]'::jsonb,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_canvas_annotations" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"type" varchar(20) DEFAULT 'text' NOT NULL,
	"content" text NOT NULL,
	"pos_x" bigint DEFAULT 0 NOT NULL,
	"pos_y" bigint DEFAULT 0 NOT NULL,
	"width" bigint DEFAULT 200 NOT NULL,
	"height" bigint DEFAULT 40 NOT NULL,
	"arrow_from" jsonb,
	"arrow_to" jsonb,
	"color" varchar(20) DEFAULT 'default' NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_canvas_frames" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"label" text NOT NULL,
	"prompt" text,
	"generated_code" text,
	"viewport_size" varchar(20) DEFAULT 'desktop' NOT NULL,
	"viewport_width" bigint DEFAULT 1280 NOT NULL,
	"viewport_height" bigint DEFAULT 800 NOT NULL,
	"pos_x" bigint DEFAULT 0 NOT NULL,
	"pos_y" bigint DEFAULT 0 NOT NULL,
	"width" bigint DEFAULT 400 NOT NULL,
	"height" bigint DEFAULT 300 NOT NULL,
	"status" varchar(20) DEFAULT 'empty' NOT NULL,
	"error" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "deployments_project_idx" ON "deployments" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "deployments_status_idx" ON "deployments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "design_canvas_annotations_project_idx" ON "design_canvas_annotations" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "design_canvas_frames_project_idx" ON "design_canvas_frames" USING btree ("project_id");