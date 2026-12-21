CREATE TABLE "faq_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"faq_key" text NOT NULL,
	"sequence" integer NOT NULL,
	"version" integer NOT NULL,
	"action" text NOT NULL,
	"actor_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"content" jsonb NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "faq_event_sequence" UNIQUE("faq_key","sequence")
);
--> statement-breakpoint
ALTER TABLE "faq_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.faq_events FROM PUBLIC, anon, authenticated;
