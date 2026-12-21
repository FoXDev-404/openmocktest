CREATE TABLE "paper_starts" (
	"client_attempt_uid" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "paper_starts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "paper_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"test_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paper_revision" UNIQUE("test_id","revision")
);
--> statement-breakpoint
ALTER TABLE "paper_versions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD COLUMN "version_id" uuid;--> statement-breakpoint
ALTER TABLE "paper_starts" ADD CONSTRAINT "paper_starts_version_id_paper_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."paper_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_versions" ADD CONSTRAINT "paper_versions_test_id_mock_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."mock_tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_version_id_paper_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."paper_versions"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
REVOKE ALL ON public.paper_versions, public.paper_starts FROM anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION public.reject_paper_rewrite() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Paper versions and attempt bindings are immutable';
END $$;
--> statement-breakpoint
CREATE TRIGGER immutable_version BEFORE UPDATE OR DELETE ON public.paper_versions
FOR EACH ROW EXECUTE FUNCTION public.reject_paper_rewrite();
--> statement-breakpoint
CREATE TRIGGER immutable_start BEFORE UPDATE OR DELETE ON public.paper_starts
FOR EACH ROW EXECUTE FUNCTION public.reject_paper_rewrite();
--> statement-breakpoint
-- Run inside the same transaction as a publication. Shared questions can
-- affect multiple shift papers and drills. Unchanged versions cost no rows.
CREATE FUNCTION public.capture_paper_versions(from_import boolean DEFAULT false) RETURNS integer
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  item record;
  previous paper_versions%ROWTYPE;
  created integer := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('openmocktest:paper-versions'));
  FOR item IN
    SELECT t.id, jsonb_build_object(
      'testId', t.id, 'testSlug', t.slug, 'durationSec', t.duration_sec,
      'marksCorrect', t.marks_correct, 'marksWrong', t.marks_wrong,
      'totalMarks', t.total_marks, 'cutoff', t.cutoff_json, 'chapterLinks', t.chapter_links_json,
      'metadata', jsonb_build_object(
        'slug', t.slug, 'setSlug', t.set_slug, 'examSlug', e.slug, 'language', t.language,
        'examNameEn', e.name_en, 'examNameHi', e.name_hi, 'titleEn', t.title_en,
        'titleHi', t.title_hi, 'kind', t.kind, 'durationSec', t.duration_sec,
        'totalQuestions', t.total_questions, 'totalMarks', t.total_marks::text,
        'marksCorrect', t.marks_correct::text, 'marksWrong', t.marks_wrong::text,
        'cutoffJson', t.cutoff_json, 'youtubeUrl', t.youtube_url,
        'sourceLabel', t.source_label, 'startsAt', t.starts_at),
      'sections', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'code', s.code, 'subjectKey', s.subject_key, 'nameEn', s.name_en, 'nameHi', s.name_hi,
        'topicsEn', s.topics_en, 'topicsHi', s.topics_hi,
        'questionCount', s.question_count, 'sortOrder', s.sort_order) ORDER BY s.sort_order, s.code)
        FROM exam_sections s WHERE s.exam_id = e.id), '[]'),
      'chapters', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', c.id, 'nameEn', c.name_en, 'nameHi', c.name_hi, 'slug', c.slug)
        ORDER BY c.sort_order, c.slug)
        FROM chapters c WHERE c.id IN (SELECT q.chapter_id FROM mock_test_questions m
        JOIN questions q ON q.id=m.question_id WHERE m.test_id=t.id AND q.status='published')), '[]'),
      'questions', (SELECT jsonb_agg(jsonb_build_object(
        'id', q.id, 'externalId', q.external_id, 'sectionCode', s.code,
        'textEn', q.text_en, 'textHi', q.text_hi, 'optionsEn', q.options_en,
        'optionsHi', q.options_hi, 'passageEn', q.passage_en, 'passageHi', q.passage_hi,
        'imageUrl', q.image_url, 'partDVariant', q.part_d_variant, 'sourceExam', q.source_exam,
        'correctIndex', q.correct_index, 'explanationEn', q.explanation_en,
        'explanationHi', q.explanation_hi, 'chapterId', c.id, 'chapterSlug', c.slug,
        'chapterNameEn', c.name_en, 'chapterNameHi', c.name_hi, 'links', q.links_json)
        ORDER BY m.position)
        FROM mock_test_questions m JOIN questions q ON q.id=m.question_id
        JOIN exam_sections s ON s.id=m.section_id LEFT JOIN chapters c ON c.id=q.chapter_id
        WHERE m.test_id=t.id AND q.status='published')
    ) AS payload FROM mock_tests t JOIN exams e ON e.id=t.exam_id WHERE t.is_published
  LOOP
    SELECT * INTO previous FROM paper_versions WHERE test_id=item.id ORDER BY revision DESC LIMIT 1;
    IF previous.snapshot - 'editorManaged' = item.payload THEN CONTINUE; END IF;
    IF from_import AND previous.snapshot->>'editorManaged' = 'true' THEN
      RAISE EXCEPTION 'Import conflicts with reviewed paper %', item.id;
    END IF;
    IF item.payload->'questions' = 'null'::jsonb THEN
      RAISE EXCEPTION 'Empty published paper %', item.id;
    END IF;
    INSERT INTO paper_versions(test_id, revision, snapshot)
      VALUES (item.id, coalesce(previous.revision, 0)+1,
        item.payload || jsonb_build_object('editorManaged', NOT from_import));
    created := created + 1;
  END LOOP;
  RETURN created;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.capture_paper_versions(boolean) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
SELECT public.capture_paper_versions(true);
