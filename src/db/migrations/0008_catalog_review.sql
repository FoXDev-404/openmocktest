CREATE TABLE "catalog_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"action" text NOT NULL,
	"author_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"content" jsonb NOT NULL,
	"baseline" text NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_event_sequence" UNIQUE("target_id","sequence")
);
--> statement-breakpoint
ALTER TABLE "catalog_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.catalog_events FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION public.reject_catalog_rewrite() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Catalog history is append-only';
END $$;
--> statement-breakpoint
CREATE TRIGGER immutable_catalog_event BEFORE UPDATE OR DELETE ON public.catalog_events
FOR EACH ROW EXECUTE FUNCTION public.reject_catalog_rewrite();
