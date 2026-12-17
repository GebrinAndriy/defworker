CREATE TYPE "public"."notification_channel" AS ENUM('email', 'telegram');--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_once_per_recipient";--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "channel" "notification_channel" DEFAULT 'email' NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_once_per_recipient" UNIQUE("incident_id","kind","channel","recipient");