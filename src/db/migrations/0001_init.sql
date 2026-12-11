CREATE TYPE "public"."exam_group" AS ENUM('SSC', 'Railways', 'Police', 'Banking');--> statement-breakpoint
CREATE TYPE "public"."language" AS ENUM('en', 'hi');--> statement-breakpoint
CREATE TYPE "public"."mock_test_kind" AS ENUM('full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter');--> statement-breakpoint
CREATE TYPE "public"."part_d_choice" AS ENUM('hindi', 'english');--> statement-breakpoint
CREATE TYPE "public"."profile_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TYPE "public"."question_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."reservation_category" AS ENUM('UR', 'OBC', 'EWS', 'SC', 'ST');--> statement-breakpoint
CREATE TYPE "public"."section_code" AS ENUM('A', 'B', 'C', 'D');--> statement-breakpoint
CREATE TYPE "public"."subject_key" AS ENUM('reasoning', 'gk', 'maths', 'english', 'hindi');--> statement-breakpoint
CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"subject_key" "subject_key" NOT NULL,
	"name_en" text NOT NULL,
	"name_hi" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "chapters_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "daily_quizzes" (
	"quiz_date" date PRIMARY KEY NOT NULL,
	"question_ids" uuid[] NOT NULL,
	CONSTRAINT "daily_quizzes_three_question_ids" CHECK (
    array_ndims("daily_quizzes"."question_ids") = 1
    and cardinality("daily_quizzes"."question_ids") = 3
    and array_position("daily_quizzes"."question_ids", null::uuid) is null
  )
);
--> statement-breakpoint
CREATE TABLE "exam_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"code" "section_code" NOT NULL,
	"subject_key" "subject_key" NOT NULL,
	"name_en" text NOT NULL,
	"name_hi" text NOT NULL,
	"topics_en" text NOT NULL,
	"topics_hi" text NOT NULL,
	"sort_order" integer NOT NULL,
	"question_count" smallint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_en" text NOT NULL,
	"name_hi" text NOT NULL,
	"group_name" "exam_group" NOT NULL,
	"default_duration_sec" integer NOT NULL,
	"default_marks_correct" numeric(4, 2) NOT NULL,
	"default_marks_wrong" numeric(4, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "exams_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "mock_test_questions" (
	"test_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "mock_test_questions_test_id_question_id_pk" PRIMARY KEY("test_id","question_id"),
	CONSTRAINT "mock_test_questions_test_position_unique" UNIQUE("test_id","position")
);
--> statement-breakpoint
CREATE TABLE "mock_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"set_slug" text NOT NULL,
	"title_en" text NOT NULL,
	"title_hi" text NOT NULL,
	"kind" "mock_test_kind" NOT NULL,
	"duration_sec" integer NOT NULL,
	"total_questions" smallint NOT NULL,
	"total_marks" numeric(6, 2) NOT NULL,
	"marks_correct" numeric(4, 2) NOT NULL,
	"marks_wrong" numeric(4, 2) NOT NULL,
	"cutoff_json" jsonb,
	"youtube_url" text,
	"chapter_links_json" jsonb,
	"is_free" boolean DEFAULT true NOT NULL,
	"starts_at" timestamp with time zone,
	"source_label" text,
	"is_published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "mock_tests_slug_unique" UNIQUE("slug"),
	CONSTRAINT "mock_tests_exam_kind_set_slug_unique" UNIQUE("exam_id","kind","set_slug")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"display_name" text,
	"state" text,
	"category" "reservation_category",
	"target_exam_slug" text,
	"preferred_lang" "language" DEFAULT 'en' NOT NULL,
	"part_d_choice" "part_d_choice",
	"role" "profile_role" DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_id" text NOT NULL,
	"chapter_id" uuid,
	"text_en" text NOT NULL,
	"text_hi" text,
	"options_en" jsonb NOT NULL,
	"options_hi" jsonb,
	"passage_en" text,
	"passage_hi" text,
	"correct_index" smallint NOT NULL,
	"explanation_en" text,
	"explanation_hi" text,
	"image_url" text,
	"difficulty" smallint,
	"part_d_variant" "part_d_choice",
	"source_exam" text,
	"source_date" date,
	"source_shift" text,
	"links_json" jsonb,
	"status" "question_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "questions_external_id_unique" UNIQUE("external_id"),
	CONSTRAINT "questions_correct_index_range" CHECK ("questions"."correct_index" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE "score_histogram" (
	"test_id" uuid NOT NULL,
	"bucket" integer NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "score_histogram_pkey" PRIMARY KEY("test_id","bucket")
);
--> statement-breakpoint
CREATE TABLE "test_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"test_id" uuid NOT NULL,
	"client_attempt_uid" uuid NOT NULL,
	"lang" "language" NOT NULL,
	"part_d" "part_d_choice",
	"responses_json" jsonb NOT NULL,
	"chapter_summary_json" jsonb NOT NULL,
	"score" numeric(6, 2) NOT NULL,
	"correct" smallint NOT NULL,
	"wrong" smallint NOT NULL,
	"unattempted" smallint NOT NULL,
	"accuracy" numeric(5, 2) NOT NULL,
	"time_taken_sec" integer NOT NULL,
	"attempt_no" smallint NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_attempts_user_client_attempt_uid_unique" UNIQUE("user_id","client_attempt_uid")
);
--> statement-breakpoint
CREATE TABLE "typing_passages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lang" "language" NOT NULL,
	"text" text NOT NULL,
	"difficulty" smallint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_bookmarks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"note" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_bookmarks_user_question_unique" UNIQUE("user_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "user_chapter_stats" (
	"user_id" uuid NOT NULL,
	"chapter_id" uuid NOT NULL,
	"attempted" integer DEFAULT 0 NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"wrong" integer DEFAULT 0 NOT NULL,
	"unattempted" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_chapter_stats_user_id_chapter_id_pk" PRIMARY KEY("user_id","chapter_id")
);
--> statement-breakpoint
CREATE TABLE "user_daily_quiz_attempts" (
	"user_id" uuid NOT NULL,
	"quiz_date" date NOT NULL,
	"score" smallint NOT NULL,
	CONSTRAINT "user_daily_quiz_attempts_user_id_quiz_date_pk" PRIMARY KEY("user_id","quiz_date")
);
--> statement-breakpoint
CREATE TABLE "user_typing_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"wpm" numeric(5, 1) NOT NULL,
	"accuracy" numeric(5, 2) NOT NULL,
	"duration_sec" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam_sections" ADD CONSTRAINT "exam_sections_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_test_questions" ADD CONSTRAINT "mock_test_questions_test_id_mock_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."mock_tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_test_questions" ADD CONSTRAINT "mock_test_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_test_questions" ADD CONSTRAINT "mock_test_questions_section_id_exam_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."exam_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_tests" ADD CONSTRAINT "mock_tests_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "score_histogram" ADD CONSTRAINT "score_histogram_test_id_mock_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."mock_tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_id_mock_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."mock_tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_bookmarks" ADD CONSTRAINT "user_bookmarks_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_bookmarks" ADD CONSTRAINT "user_bookmarks_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_chapter_stats" ADD CONSTRAINT "user_chapter_stats_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_chapter_stats" ADD CONSTRAINT "user_chapter_stats_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_daily_quiz_attempts" ADD CONSTRAINT "user_daily_quiz_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_daily_quiz_attempts" ADD CONSTRAINT "user_daily_quiz_attempts_quiz_date_daily_quizzes_quiz_date_fk" FOREIGN KEY ("quiz_date") REFERENCES "public"."daily_quizzes"("quiz_date") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_typing_scores" ADD CONSTRAINT "user_typing_scores_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exam_sections_exam_id_idx" ON "exam_sections" USING btree ("exam_id");--> statement-breakpoint
CREATE INDEX "questions_chapter_id_idx" ON "questions" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "test_attempts_user_submitted_at_idx" ON "test_attempts" USING btree ("user_id","submitted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "test_attempts_user_test_idx" ON "test_attempts" USING btree ("user_id","test_id");--> statement-breakpoint
CREATE INDEX "user_typing_scores_user_id_idx" ON "user_typing_scores" USING btree ("user_id");
--> statement-breakpoint

-- Application permissions and database functions.
alter table public.exams enable row level security;
--> statement-breakpoint
alter table public.exam_sections enable row level security;
--> statement-breakpoint
alter table public.chapters enable row level security;
--> statement-breakpoint
alter table public.mock_tests enable row level security;
--> statement-breakpoint
alter table public.questions enable row level security;
--> statement-breakpoint
alter table public.mock_test_questions enable row level security;
--> statement-breakpoint
alter table public.daily_quizzes enable row level security;
--> statement-breakpoint
alter table public.typing_passages enable row level security;
--> statement-breakpoint
alter table public.profiles enable row level security;
--> statement-breakpoint
alter table public.test_attempts enable row level security;
--> statement-breakpoint
alter table public.user_chapter_stats enable row level security;
--> statement-breakpoint
alter table public.user_bookmarks enable row level security;
--> statement-breakpoint
alter table public.user_typing_scores enable row level security;
--> statement-breakpoint
alter table public.user_daily_quiz_attempts enable row level security;
--> statement-breakpoint
alter table public.score_histogram enable row level security;
--> statement-breakpoint

revoke all on all tables in schema public from anon, authenticated;
--> statement-breakpoint
grant select on public.exams, public.exam_sections, public.chapters,
  public.mock_tests, public.typing_passages to anon, authenticated;
--> statement-breakpoint
grant select on public.profiles, public.test_attempts, public.user_chapter_stats,
  public.user_bookmarks, public.user_typing_scores, public.user_daily_quiz_attempts
  to authenticated;
--> statement-breakpoint

create policy exams_read_active on public.exams
  for select to anon, authenticated using (is_active);
--> statement-breakpoint
create policy exam_sections_read on public.exam_sections
  for select to anon, authenticated using (true);
--> statement-breakpoint
create policy chapters_read on public.chapters
  for select to anon, authenticated using (true);
--> statement-breakpoint
create policy mock_tests_read_published on public.mock_tests
  for select to anon, authenticated using (is_published);
--> statement-breakpoint
create policy typing_passages_read on public.typing_passages
  for select to anon, authenticated using (true);
--> statement-breakpoint

create policy profiles_read_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
--> statement-breakpoint
create policy test_attempts_read_own on public.test_attempts
  for select to authenticated using (user_id = (select auth.uid()));
--> statement-breakpoint
create policy user_chapter_stats_read_own on public.user_chapter_stats
  for select to authenticated using (user_id = (select auth.uid()));
--> statement-breakpoint
create policy user_bookmarks_read_own on public.user_bookmarks
  for select to authenticated using (user_id = (select auth.uid()));
--> statement-breakpoint
create policy user_typing_scores_read_own on public.user_typing_scores
  for select to authenticated using (user_id = (select auth.uid()));
--> statement-breakpoint
create policy user_daily_quiz_attempts_read_own on public.user_daily_quiz_attempts
  for select to authenticated using (user_id = (select auth.uid()));
--> statement-breakpoint

-- This trigger runs during signup, before the user has a session.
create schema if not exists private;
--> statement-breakpoint
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function private.handle_new_user() from public, anon, authenticated, service_role;
--> statement-breakpoint
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();
--> statement-breakpoint

create function public.bump_score_bucket(test uuid, bucket integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.score_histogram (test_id, bucket, count)
  values ($1, $2, 1)
  on conflict on constraint score_histogram_pkey
  do update set count = public.score_histogram.count + 1;
$$;
--> statement-breakpoint
revoke execute on function public.bump_score_bucket(uuid, integer) from public, anon, authenticated, service_role;
