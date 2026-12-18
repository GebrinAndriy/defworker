CREATE TABLE "report_deliveries" (
	"client_id" uuid NOT NULL,
	"week_start" timestamp with time zone NOT NULL,
	"claimed_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	CONSTRAINT "report_deliveries_client_id_week_start_pk" PRIMARY KEY("client_id","week_start")
);
--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "report_email" text;--> statement-breakpoint
ALTER TABLE "report_deliveries" ADD CONSTRAINT "report_deliveries_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;