ALTER TABLE "mock_tests" ALTER COLUMN "marks_wrong" SET DATA TYPE numeric(12, 10);--> statement-breakpoint
ALTER TABLE "questions" ALTER COLUMN "text_en" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ALTER COLUMN "options_en" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mock_tests" ADD COLUMN "language" "language";--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_language_content_present" CHECK (
    ("questions"."text_en" is null) = ("questions"."options_en" is null)
    and ("questions"."text_hi" is null) = ("questions"."options_hi" is null)
    and ("questions"."text_en" is not null or "questions"."text_hi" is not null)
  );