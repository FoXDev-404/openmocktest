CREATE TABLE "faq_releases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "faq_releases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" uuid,
	"actor_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"failure" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "faq_releases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "faq_releases" ADD CONSTRAINT "faq_releases_event_id_faq_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."faq_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "faq_release_state" ON "faq_releases" USING btree ("state","id");
--> statement-breakpoint
REVOKE ALL ON public.faq_releases FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Only the most recent request predating release tracking is still relevant.
INSERT INTO public.faq_releases(event_id, actor_id, kind)
SELECT id, actor_id, 'publish' FROM public.faq_events
WHERE faq_key = 'home-free-tests' AND action IN ('publish', 'direct')
ORDER BY sequence DESC LIMIT 1;
