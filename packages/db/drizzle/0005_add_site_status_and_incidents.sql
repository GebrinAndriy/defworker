CREATE TYPE "public"."site_status" AS ENUM('up', 'suspected', 'down', 'recovering');--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone,
	"cause" "check_failure" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "status" "site_status" DEFAULT 'up' NOT NULL;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "failing_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "recovering_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "failure_cause" "check_failure";--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "incidents_one_open_per_site" ON "incidents" USING btree ("site_id") WHERE "incidents"."resolved_at" IS NULL;--> statement-breakpoint
CREATE INDEX "incidents_site_id_started_at_idx" ON "incidents" USING btree ("site_id","started_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "sites" ADD CONSTRAINT "sites_failing_since_matches_status" CHECK (("sites"."status" = 'up') = ("sites"."failing_since" IS NULL));--> statement-breakpoint
ALTER TABLE "sites" ADD CONSTRAINT "sites_failure_cause_matches_status" CHECK (("sites"."status" = 'up') = ("sites"."failure_cause" IS NULL));--> statement-breakpoint
ALTER TABLE "sites" ADD CONSTRAINT "sites_recovering_fields_match_status" CHECK (("sites"."status" = 'recovering') = ("sites"."recovering_since" IS NOT NULL));