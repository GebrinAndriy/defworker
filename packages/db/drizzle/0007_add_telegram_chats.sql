CREATE TABLE "telegram_bot_state" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"next_update_id" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "telegram_bot_state_single_row" CHECK ("telegram_bot_state"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "telegram_chats" (
	"agency_id" uuid NOT NULL,
	"chat_id" bigint NOT NULL,
	"title" text NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "telegram_chats_agency_id_chat_id_pk" PRIMARY KEY("agency_id","chat_id")
);
--> statement-breakpoint
CREATE TABLE "telegram_link_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "telegram_chats" ADD CONSTRAINT "telegram_chats_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "telegram_link_tokens" ADD CONSTRAINT "telegram_link_tokens_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "telegram_link_tokens_agency_id_idx" ON "telegram_link_tokens" USING btree ("agency_id");