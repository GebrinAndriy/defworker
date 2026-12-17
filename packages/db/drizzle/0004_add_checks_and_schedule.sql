CREATE TYPE "public"."check_failure" AS ENUM('invalid', 'not_public', 'port_not_allowed', 'unresolvable', 'timeout', 'connection', 'http_status', 'too_many_redirects');--> statement-breakpoint
CREATE TYPE "public"."check_outcome" AS ENUM('up', 'down');--> statement-breakpoint
CREATE TABLE "checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"outcome" "check_outcome" NOT NULL,
	"failure" "check_failure",
	"status_code" integer,
	"response_ms" integer NOT NULL,
	CONSTRAINT "checks_failure_matches_outcome" CHECK (("checks"."outcome" = 'up') = ("checks"."failure" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "next_check_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "checks" ADD CONSTRAINT "checks_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checks_site_id_checked_at_idx" ON "checks" USING btree ("site_id","checked_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sites_next_check_at_idx" ON "sites" USING btree ("next_check_at");