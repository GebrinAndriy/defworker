CREATE TABLE "speed_results" (
	"site_id" uuid NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"score" smallint,
	"lcp_ms" integer,
	CONSTRAINT "speed_results_site_id_measured_at_pk" PRIMARY KEY("site_id","measured_at")
);
--> statement-breakpoint
ALTER TABLE "speed_results" ADD CONSTRAINT "speed_results_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;