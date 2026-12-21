CREATE TABLE "report_email_confirmations" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"client_id" uuid NOT NULL,
	"email" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_email_confirmations_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
ALTER TABLE "report_email_confirmations" ADD CONSTRAINT "report_email_confirmations_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "report_email_confirmations_expires_at_idx" ON "report_email_confirmations" USING btree ("expires_at");