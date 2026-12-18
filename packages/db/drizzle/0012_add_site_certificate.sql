ALTER TABLE "sites" ADD COLUMN "cert_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "cert_checked_at" timestamp with time zone;