ALTER TABLE "clients" ADD COLUMN "status_slug" text;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_agency_id_status_slug_unique" UNIQUE("agency_id","status_slug");