ALTER TYPE "public"."notification_kind" ADD VALUE 'certificate_expiring';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'certificate_expired';--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "incident_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "site_id" uuid;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "cert_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_certificate_once" ON "notifications" USING btree ("site_id","cert_expires_at","kind","channel","recipient") WHERE "notifications"."site_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_subject" CHECK (("notifications"."incident_id" IS NULL) = ("notifications"."site_id" IS NOT NULL AND "notifications"."cert_expires_at" IS NOT NULL));