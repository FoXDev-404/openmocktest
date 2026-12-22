CREATE TABLE "question_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fingerprint" text NOT NULL,
	"report" jsonb NOT NULL,
	"question_id" uuid,
	"state" text DEFAULT 'new' NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"note" text,
	"actor_id" uuid,
	"draft_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_reports_fingerprint_unique" UNIQUE("fingerprint"),
	CONSTRAINT "question_reports_state" CHECK ("question_reports"."state" in ('new','reviewing','correction','resolved','dismissed'))
);
--> statement-breakpoint
ALTER TABLE "question_reports" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE INDEX "question_reports_queue" ON "question_reports" USING btree ("state","created_at");
--> statement-breakpoint
REVOKE ALL ON public.question_reports FROM PUBLIC, anon, authenticated;
