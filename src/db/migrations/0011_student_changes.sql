CREATE TABLE "student_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"actor_id" uuid,
	"name_changed" boolean NOT NULL,
	"language_changed" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "student_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "student_changes" ADD CONSTRAINT "student_changes_student_id_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_changes" ADD CONSTRAINT "student_changes_actor_id_profiles_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "student_changes_recent" ON "student_changes" USING btree ("student_id","created_at" DESC NULLS LAST);
--> statement-breakpoint
REVOKE ALL ON public.student_changes FROM PUBLIC, anon, authenticated;
