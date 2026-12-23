export type Lang = 'en' | 'hi';

export type OptionIndex = 0 | 1 | 2 | 3;

export type ResponseEntry = {
  /** Selected option, or null when the question is unanswered. */
  sel: OptionIndex | null;
  /** Seconds spent on the question. */
  t: number;
  /** Marked for review. */
  m: boolean;
};

/** Keyed by question id. */
export type AttemptResponses = Record<string, ResponseEntry>;

export type ExamCategory = 'ssc' | 'railways' | 'police' | 'banking';

export type ExamGroup = 'SSC' | 'Railways' | 'Police' | 'Banking';

export type SubjectKey = 'reasoning' | 'gk' | 'maths' | 'english' | 'hindi' | 'science';

export type Category = 'UR' | 'OBC' | 'EWS' | 'SC' | 'ST';

export type PartDChoice = 'hindi' | 'english';

export type MockTestKind =
  | 'full'
  | 'subject'
  | 'pyq_shift'
  | 'pyq_subject'
  | 'pyq_chapter';

export type ChapterStatus = 'strong' | 'average' | 'needs_focus';

export type ScoreBand = 'low' | 'mid' | 'high';

export type ExamHub = {
  id: string;
  name: string;
  url: string;
  category: ExamCategory;
  categoryLabel: string;
  featured: boolean;
  subtitle: string;
  pyqTag?: string;
  trending?: boolean;
  keywords: string;
  monogram: string;
  badgeBg: string;
};

export type QuestionLinks = {
  short?: string;
  doubt?: string;
};

export type ChapterLink = {
  yt_t?: number;
  drill_url?: string;
};

export type TestSummary = {
  slug: string;
  setSlug: string;
  examSlug: string;
  language: Lang | null;
  examNameEn: string;
  examNameHi: string;
  titleEn: string;
  titleHi: string;
  kind: MockTestKind;
  durationSec: number;
  totalQuestions: number;
  totalMarks: number;
  marksCorrect: number;
  marksWrong: number;
  cutoff: Record<string, number> | null;
  youtubeUrl: string | null;
  sourceLabel: string | null;
  startsAt: string | null;
};

export type ExamPatternSection = {
  code: string;
  subjectKey: SubjectKey;
  nameEn: string;
  nameHi: string;
  topicsEn: string;
  topicsHi: string;
  questionCount: number;
  sortOrder: number;
};

export type QuestionProvenance = 'adapted' | 'reconstructed' | 'practice';

/** Safe to send to the browser: never contains answers or explanations. */
export type PublicQuestion = {
  id: string;
  externalId: string;
  sectionCode: string;
  textEn: string | null;
  textHi: string | null;
  optionsEn: string[] | null;
  optionsHi: string[] | null;
  passageEn: string | null;
  passageHi: string | null;
  imageUrl: string | null;
  partDVariant: PartDChoice | null;
  provenance?: QuestionProvenance;
  topic?: { nameEn: string | null; nameHi: string | null };
};

export type SolutionQuestion = PublicQuestion & {
  /** Older guest results may lack the per-question response. */
  selectedIndex?: OptionIndex | null;
  markedForReview?: boolean;
  timeSpentSec?: number;
  correctIndex: OptionIndex;
  explanationEn: string | null;
  explanationHi: string | null;
  chapterId: string | null;
  chapterSlug: string | null;
  chapterNameEn: string | null;
  chapterNameHi: string | null;
  links: QuestionLinks | null;
};

export type PaperPreview = Pick<TestSummary, 'slug' | 'setSlug' | 'kind' | 'titleEn' | 'titleHi' | 'totalQuestions' | 'durationSec'> & {
  totalMarks: number;
};
export type ResultPreviews = { full?: PaperPreview; shift?: PaperPreview; subjects: Record<string, PaperPreview> };

export type PaperPayload = {
  test: TestSummary;
  sections: ExamPatternSection[];
  questions: PublicQuestion[];
  previews?: ResultPreviews;
};

export type ChapterSummary = {
  chapterId: string;
  chapterSlug: string;
  nameEn: string;
  nameHi: string;
  sectionCode: string;
  total: number;
  attempted: number;
  right: number;
  wrong: number;
  unattempted: number;
  maxMarks: number;
  netMarks: number;
  accuracy: number;
  status: ChapterStatus;
};

/** Values derived from the paper and selected options alone. */
export type AttemptGrade = {
  score: number;
  totalMarks: number;
  correct: number;
  wrong: number;
  attempted: number;
  unattempted: number;
  accuracy: number;
  chapters: ChapterSummary[];
  scoreBand: ScoreBand;
};

export type GradeResult = AttemptGrade & {
  testSlug: string;
  lang: Lang;
  partD: PartDChoice | null;
  timeTakenSec: number;
  cutoff: Record<string, number> | null;
  percentile: number | null;
};

export type GradeResponse = GradeResult & {
  summary?: Pick<PaperPayload, 'test' | 'sections'>;
  solutions: SolutionQuestion[];
  chapterLinks: Record<string, ChapterLink> | null;
};

export type SubmitAttemptResponse = GradeResponse & {
  attemptId: string;
  attemptNo: number;
  submittedAt: string;
};

export type SyncAttemptResponse = {
  synced: boolean;
  attemptId: string;
};

export type DashboardAttemptSummary = {
  id: string;
  testSlug: string;
  setSlug: string;
  examSlug: string;
  kind: MockTestKind;
  titleEn: string;
  titleHi: string;
  score: number;
  totalMarks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  timeTakenSec: number;
  attemptNo: number;
  lang: Lang;
  partD: PartDChoice | null;
  submittedAt: string;
};

export type DashboardBestScore = {
  testSlug: string;
  setSlug: string;
  examSlug: string;
  kind: MockTestKind;
  titleEn: string;
  titleHi: string;
  bestScore: number;
  totalMarks: number;
  attemptsCount: number;
  latestSubmittedAt: string;
};

export type DashboardChapterStat = {
  chapterId: string;
  chapterSlug: string;
  subjectKey: SubjectKey;
  nameEn: string;
  nameHi: string;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
  updatedAt: string;
};

export type DashboardSummary = {
  recentAttempts: DashboardAttemptSummary[];
  bestScores: DashboardBestScore[];
  chapterStats: DashboardChapterStat[];
};

export type DailyQuizPublicQuestion = {
  id: string;
  textEn: string | null;
  textHi: string | null;
  optionsEn: string[] | null;
  optionsHi: string[] | null;
  passageEn: string | null;
  passageHi: string | null;
  imageUrl: string | null;
  chapterNameEn: string | null;
  chapterNameHi: string | null;
  subjectKey: SubjectKey | null;
};

export type DailyQuizPayload = {
  quizDate: string;
  questions: DailyQuizPublicQuestion[];
};

export type DailyQuizCheckResult = {
  questionId: string;
  selected: OptionIndex;
  isCorrect: boolean;
  correctIndex: OptionIndex;
  explanationEn: string | null;
  explanationHi: string | null;
};

export type DailyQuizRecordResult = {
  quizDate: string;
  score: number;
  alreadyRecorded: boolean;
};

export type BookmarkRecord = {
  id: string;
  questionId: string;
  note: string | null;
  createdAt: string;
};

export type UserProfile = {
  id: string;
  displayName: string | null;
  state: string | null;
  category: Category | null;
  targetExamSlug: string | null;
  preferredLang: Lang;
  partDChoice: PartDChoice | null;
  role: 'user' | 'admin';
  createdAt: string;
};

export type TypingScoreRecord = {
  id: string;
  wpm: number;
  accuracy: number;
  durationSec: number;
  createdAt: string;
};

export type TypingResult = {
  wpm: number;
  accuracy: number;
};
