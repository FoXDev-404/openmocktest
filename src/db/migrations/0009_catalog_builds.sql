CREATE TABLE "catalog_builds" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalog_builds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "catalog_builds" ADD CONSTRAINT "catalog_builds_event_id_catalog_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."catalog_events"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
REVOKE ALL ON public.catalog_builds FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
INSERT INTO public.catalog_builds(event_id)
SELECT id FROM public.catalog_events WHERE action IN ('publish','direct');
