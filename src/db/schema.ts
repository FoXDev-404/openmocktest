import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import type { FaqContent } from '@/lib/faq-review';
import type { AttemptResponses, ChapterSummary, OptionIndex, QuestionLinks } from '@/types/domain';

export const examGroup = pgEnum('exam_group', ['SSC', 'Railways', 'Police', 'Banking']);
export const sectionCode = pgEnum('section_code', ['A', 'B', 'C', 'D']);
export const subjectKey = pgEnum('subject_key', ['reasoning', 'gk', 'maths', 'english', 'hindi', 'science']);
export const mockTestKind = pgEnum('mock_test_kind', [
  'full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter',
]);
export const partDChoice = pgEnum('part_d_choice', ['hindi', 'english']);
export const questionStatus = pgEnum('question_status', ['draft', 'published']);
export const language = pgEnum('language', ['en', 'hi']);
export const reservationCategory = pgEnum('reservation_category', ['UR', 'OBC', 'EWS', 'SC', 'ST']);
export const profileRole = pgEnum('profile_role', ['user', 'admin']);

type ChapterLink = {
  yt_t?: number;
  drill_url?: string;
};

export const exams = pgTable('exams', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameHi: text('name_hi').notNull(),
  groupName: examGroup('group_name').notNull(),
  defaultDurationSec: integer('default_duration_sec').notNull(),
  defaultMarksCorrect: numeric('default_marks_correct', { precision: 4, scale: 2 }).notNull(),
  defaultMarksWrong: numeric('default_marks_wrong', { precision: 4, scale: 2 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull(),
});

export const examSections = pgTable('exam_sections', {
  id: uuid('id').defaultRandom().primaryKey(),
  examId: uuid('exam_id').notNull().references(() => exams.id),
  code: sectionCode('code').notNull(),
  subjectKey: subjectKey('subject_key').notNull(),
  nameEn: text('name_en').notNull(),
  nameHi: text('name_hi').notNull(),
  topicsEn: text('topics_en').notNull(),
  topicsHi: text('topics_hi').notNull(),
  sortOrder: integer('sort_order').notNull(),
  questionCount: smallint('question_count').notNull(),
}, (table) => [index('exam_sections_exam_id_idx').on(table.examId)]);

export const chapters = pgTable('chapters', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  subjectKey: subjectKey('subject_key').notNull(),
  nameEn: text('name_en').notNull(),
  nameHi: text('name_hi').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const mockTests = pgTable('mock_tests', {
  id: uuid('id').defaultRandom().primaryKey(),
  examId: uuid('exam_id').notNull().references(() => exams.id),
  slug: text('slug').notNull().unique(),
  setSlug: text('set_slug').notNull(),
  language: language('language'),
  titleEn: text('title_en').notNull(),
  titleHi: text('title_hi').notNull(),
  kind: mockTestKind('kind').notNull(),
  durationSec: integer('duration_sec').notNull(),
  totalQuestions: smallint('total_questions').notNull(),
  totalMarks: numeric('total_marks', { precision: 6, scale: 2 }).notNull(),
  marksCorrect: numeric('marks_correct', { precision: 4, scale: 2 }).notNull(),
  marksWrong: numeric('marks_wrong', { precision: 12, scale: 10 }).notNull(),
  cutoffJson: jsonb('cutoff_json').$type<Record<string, number>>(),
  youtubeUrl: text('youtube_url'),
  chapterLinksJson: jsonb('chapter_links_json').$type<Record<string, ChapterLink>>(),
  isFree: boolean('is_free').notNull().default(true),
  startsAt: timestamp('starts_at', { withTimezone: true }),
  sourceLabel: text('source_label'),
  isPublished: boolean('is_published').notNull().default(false),
  publishedAt: timestamp('published_at', { withTimezone: true }),
}, (table) => [
  unique('mock_tests_exam_kind_set_slug_unique').on(table.examId, table.kind, table.setSlug),
]);

export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  externalId: text('external_id').notNull().unique(),
  chapterId: uuid('chapter_id').references(() => chapters.id),
  textEn: text('text_en'),
  textHi: text('text_hi'),
  optionsEn: jsonb('options_en').$type<string[]>(),
  optionsHi: jsonb('options_hi').$type<string[]>(),
  passageEn: text('passage_en'),
  passageHi: text('passage_hi'),
  correctIndex: smallint('correct_index').$type<OptionIndex>().notNull(),
  explanationEn: text('explanation_en'),
  explanationHi: text('explanation_hi'),
  imageUrl: text('image_url'),
  difficulty: smallint('difficulty'),
  partDVariant: partDChoice('part_d_variant'),
  sourceExam: text('source_exam'),
  sourceDate: date('source_date'),
  sourceShift: text('source_shift'),
  linksJson: jsonb('links_json').$type<QuestionLinks>(),
  status: questionStatus('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check('questions_correct_index_range', sql`${table.correctIndex} between 0 and 3`),
  check('questions_language_content_present', sql`
    (${table.textEn} is null) = (${table.optionsEn} is null)
    and (${table.textHi} is null) = (${table.optionsHi} is null)
    and (${table.textEn} is not null or ${table.textHi} is not null)
  `),
  index('questions_chapter_id_idx').on(table.chapterId),
]);

export const mockTestQuestions = pgTable('mock_test_questions', {
  testId: uuid('test_id').notNull().references(() => mockTests.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id),
  sectionId: uuid('section_id').notNull().references(() => examSections.id),
  position: smallint('position').notNull(),
}, (table) => [
  primaryKey({ columns: [table.testId, table.questionId] }),
  unique('mock_test_questions_test_position_unique').on(table.testId, table.position),
  index('mock_test_questions_question_test_idx').on(table.questionId, table.testId),
]);

export const dailyQuizzes = pgTable('daily_quizzes', {
  quizDate: date('quiz_date').primaryKey(),
  questionIds: uuid('question_ids').array().notNull(),
}, (table) => [
  check('daily_quizzes_three_question_ids', sql`
    array_ndims(${table.questionIds}) = 1
    and cardinality(${table.questionIds}) = 3
    and array_position(${table.questionIds}, null::uuid) is null
  `),
]);

export const typingPassages = pgTable('typing_passages', {
  id: uuid('id').defaultRandom().primaryKey(),
  lang: language('lang').notNull(),
  text: text('text').notNull(),
  difficulty: smallint('difficulty').notNull(),
});

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey().references(() => authUsers.id, { onDelete: 'cascade' }),
  displayName: text('display_name'),
  state: text('state'),
  category: reservationCategory('category'),
  targetExamSlug: text('target_exam_slug'),
  preferredLang: language('preferred_lang').notNull().default('en'),
  partDChoice: partDChoice('part_d_choice'),
  role: profileRole('role').notNull().default('user'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const studentChanges = pgTable('student_changes', {
  id: uuid('id').defaultRandom().primaryKey(),
  studentId: uuid('student_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  actorId: uuid('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
  nameChanged: boolean('name_changed').notNull(),
  languageChanged: boolean('language_changed').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  index('student_changes_recent').on(table.studentId, table.createdAt.desc()),
]).enableRLS();

export const staffRole = pgEnum('staff_role', [
  'super_admin', 'admin', 'content_editor', 'question_manager', 'reviewer',
]);

export const staffMembers = pgTable('staff_members', {
  userId: uuid('user_id').primaryKey().references(() => profiles.id, { onDelete: 'restrict' }),
  role: staffRole('role').notNull(),
}).enableRLS();

export const staffActivity = pgTable('staff_activity', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: uuid('actor_id').notNull(),
  targetId: uuid('target_id').notNull(),
  previousRole: staffRole('previous_role'),
  nextRole: staffRole('next_role'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [index('staff_activity_created').on(table.createdAt)]).enableRLS();

export const questionReports = pgTable('question_reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  fingerprint: text('fingerprint').notNull().unique(),
  report: jsonb('report').$type<import('@/lib/question-report').ReportInput>().notNull(),
  questionId: uuid('question_id'),
  state: text('state', { enum: ['new', 'reviewing', 'correction', 'resolved', 'dismissed'] }).notNull().default('new'),
  revision: integer('revision').notNull().default(0),
  note: text('note'),
  actorId: uuid('actor_id'),
  draftId: uuid('draft_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  index('question_reports_queue').on(table.state, table.createdAt),
  check('question_reports_state', sql`${table.state} in ('new','reviewing','correction','resolved','dismissed')`),
]).enableRLS();

export const catalogEvents = pgTable('catalog_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  targetId: uuid('target_id').notNull(),
  sequence: integer('sequence').notNull(),
  action: text('action', { enum: ['save', 'submit', 'return', 'approve', 'publish', 'direct'] }).notNull(),
  authorId: uuid('author_id').notNull(),
  actorId: uuid('actor_id').notNull(),
  content: jsonb('content').$type<import('@/lib/typing-editor').PassageContent | import('@/lib/quiz-calendar').QuizContent | import('@/lib/page-builder').PageContent | import('@/lib/catalog-admin').CatalogEntry | import('@/lib/question-bank').QuestionContent | import('@/lib/paper-builder').PaperEventContent>().notNull(),
  baseline: text('baseline').notNull(),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('catalog_event_sequence').on(table.targetId, table.sequence),
  index('catalog_events_published_page_layout_idx')
    .on(sql`(${table.content} #>> '{layout,page}')`, table.sequence.desc())
    .where(sql`${table.content}->>'kind' = 'page' and ${table.action} = 'publish'`),
]).enableRLS();

export const catalogBuilds = pgTable('catalog_builds', {
  eventId: uuid('event_id').primaryKey().references(() => catalogEvents.id),
  state: text('state', { enum: ['queued', 'building', 'live', 'failed'] }).default('queued').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const faqEvents = pgTable('faq_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  faqKey: text('faq_key').notNull(),
  sequence: integer('sequence').notNull(),
  version: integer('version').notNull(),
  action: text('action', { enum: ['save', 'submit', 'return', 'approve', 'publish', 'direct'] }).notNull(),
  actorId: uuid('actor_id').notNull(),
  authorId: uuid('author_id').notNull(),
  content: jsonb('content').$type<FaqContent>().notNull(),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [unique('faq_event_sequence').on(table.faqKey, table.sequence)]).enableRLS();

export const faqReleases = pgTable('faq_releases', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  eventId: uuid('event_id').references(() => faqEvents.id),
  actorId: uuid('actor_id').notNull(),
  kind: text('kind', { enum: ['publish', 'retry', 'rollback'] }).notNull(),
  state: text('state', { enum: ['queued', 'building', 'deploying', 'live', 'previous', 'failed'] })
    .notNull().default('queued'),
  failure: text('failure', { enum: ['build', 'deploy', 'verify'] }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [index('faq_release_state').on(table.state, table.id)]).enableRLS();

export const paperVersions = pgTable('paper_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  testId: uuid('test_id').notNull().references(() => mockTests.id),
  revision: integer('revision').notNull(),
  snapshot: jsonb('snapshot').$type<import('@/server/paper-versions').PaperSnapshot>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [unique('paper_revision').on(table.testId, table.revision)]).enableRLS();

export const paperStarts = pgTable('paper_starts', {
  clientAttemptUid: uuid('client_attempt_uid').primaryKey().defaultRandom(),
  versionId: uuid('version_id').notNull().references(() => paperVersions.id),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('paper_starts_started_at_idx').on(table.startedAt),
]).enableRLS();

export const testAttempts = pgTable('test_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  testId: uuid('test_id').notNull().references(() => mockTests.id),
  versionId: uuid('version_id').references(() => paperVersions.id),
  clientAttemptUid: uuid('client_attempt_uid').notNull(),
  lang: language('lang').notNull(),
  partD: partDChoice('part_d'),
  responsesJson: jsonb('responses_json').$type<AttemptResponses>().notNull(),
  chapterSummaryJson: jsonb('chapter_summary_json').$type<ChapterSummary[]>().notNull(),
  score: numeric('score', { precision: 6, scale: 2 }).notNull(),
  correct: smallint('correct').notNull(),
  wrong: smallint('wrong').notNull(),
  unattempted: smallint('unattempted').notNull(),
  accuracy: numeric('accuracy', { precision: 5, scale: 2 }).notNull(),
  timeTakenSec: integer('time_taken_sec').notNull(),
  attemptNo: smallint('attempt_no').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique('test_attempts_user_client_attempt_uid_unique').on(table.userId, table.clientAttemptUid),
  index('test_attempts_user_submitted_at_idx').on(table.userId, table.submittedAt.desc()),
  index('test_attempts_user_submitted_attempt_id_idx').on(
    table.userId,
    table.submittedAt.desc(),
    table.attemptNo.desc(),
    table.id,
  ),
  index('test_attempts_user_test_idx').on(table.userId, table.testId),
  index('test_attempts_client_attempt_uid_idx').on(table.clientAttemptUid),
]);

export const userChapterStats = pgTable('user_chapter_stats', {
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  chapterId: uuid('chapter_id').notNull().references(() => chapters.id),
  attempted: integer('attempted').notNull().default(0),
  correct: integer('correct').notNull().default(0),
  wrong: integer('wrong').notNull().default(0),
  unattempted: integer('unattempted').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.userId, table.chapterId] })]);

export const userBookmarks = pgTable('user_bookmarks', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id),
  note: varchar('note', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [unique('user_bookmarks_user_question_unique').on(table.userId, table.questionId)]);

export const userTypingScores = pgTable('user_typing_scores', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  wpm: numeric('wpm', { precision: 5, scale: 1 }).notNull(),
  accuracy: numeric('accuracy', { precision: 5, scale: 2 }).notNull(),
  durationSec: integer('duration_sec').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('user_typing_scores_user_id_idx').on(table.userId)]);

export const userDailyQuizAttempts = pgTable('user_daily_quiz_attempts', {
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  quizDate: date('quiz_date').notNull().references(() => dailyQuizzes.quizDate),
  score: smallint('score').notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.quizDate] })]);

export const scoreHistogram = pgTable('score_histogram', {
  testId: uuid('test_id').notNull().references(() => mockTests.id, { onDelete: 'cascade' }),
  bucket: integer('bucket').notNull(),
  count: integer('count').notNull().default(0),
}, (table) => [primaryKey({ name: 'score_histogram_pkey', columns: [table.testId, table.bucket] })]);

export const guestGradeReceipts = pgTable('guest_grade_receipts', {
  testId: uuid('test_id').notNull().references(() => mockTests.id, { onDelete: 'cascade' }),
  clientAttemptUid: uuid('client_attempt_uid').notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.testId, table.clientAttemptUid] }),
  index('guest_grade_receipts_age').on(table.receivedAt),
]);

export const guestHistogramQuotas = pgTable('guest_histogram_quotas', {
  testId: uuid('test_id').notNull().references(() => mockTests.id, { onDelete: 'cascade' }),
  clientKeyHash: text('client_key_hash').notNull(),
  quotaDay: date('quota_day').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: 'guest_histogram_quotas_pkey', columns: [table.testId, table.clientKeyHash, table.quotaDay] }),
  index('guest_histogram_quotas_age').on(table.createdAt),
]).enableRLS();
