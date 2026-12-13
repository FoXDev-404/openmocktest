import type { MockTestKind } from '@/types/domain';

export const ROUTES = {
  home: '/',
  mockTests: '/mock-tests/',
  previousYearQuestionPapers: '/previous-year-question-papers/',
  dailyQuiz: '/daily-quiz/',
  typingTool: '/typing-tool/',
  login: '/login/',
  dashboard: '/dashboard/',
  weakChapters: '/dashboard/weak-chapters/',
  bookmarks: '/dashboard/bookmarks/',
  settings: '/dashboard/settings/',
  authCallback: '/auth/callback/',
  about: '/about/',
  contact: '/contact/',
  privacyPolicy: '/privacy-policy/',
  terms: '/terms/',
  disclaimer: '/disclaimer/',
} as const;

export const API_ROUTES = {
  practice: '/api/practice/',
  diagnostic: '/api/diagnostic/',
  adminRevalidate: '/api/admin/revalidate/',
  mockPaper: (slug: string) => `/api/mocks/${segment(slug)}/paper/`,
  attemptsGrade: '/api/attempts/grade/',
  attemptsSubmit: '/api/attempts/submit/',
  attemptsSync: '/api/attempts/sync/',
  attemptById: (id: string) => `/api/attempts/${segment(id)}/`,
  dashboardSummary: '/api/dashboard/summary/',
  bookmarks: '/api/bookmarks/',
  profile: '/api/profile/',
  typingScore: '/api/typing/score/',
  dailyQuiz: '/api/daily-quiz/',
  dailyQuizCheck: '/api/daily-quiz/check/',
  dailyQuizRecord: '/api/daily-quiz/record/',
} as const;

export const SOCIAL_ROUTES = {
  telegram: '/telegram/',
  youtube: '/youtube/',
  whatsapp: '/whatsapp/',
  facebook: '/facebook/',
  instagram: '/instagram/',
} as const;

export type SocialRouteKey = keyof typeof SOCIAL_ROUTES;

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, '');
}

function segment(value: string): string {
  return encodeURIComponent(trimSlashes(value));
}

export function examHubPath(examSlug: string): string {
  return `/${segment(examSlug)}/`;
}

export function examMockTestsPath(examSlug: string): string {
  return `/${segment(examSlug)}/mock-test/`;
}

export function examMockTestsSubjectWisePath(examSlug: string): string {
  return `${examMockTestsPath(examSlug)}#subject-wise`;
}

export function examPyqsPath(examSlug: string): string {
  return `/${segment(examSlug)}/previous-year-question-papers/`;
}

export function examPyqsSubjectWisePath(examSlug: string): string {
  return `${examPyqsPath(examSlug)}#subject-wise`;
}

export function mockTestPath(examSlug: string, setSlug: string): string {
  return `${examMockTestsPath(examSlug)}${segment(setSlug)}/`;
}

export function pyqPaperPath(examSlug: string, paperSlug: string): string {
  return `${examPyqsPath(examSlug)}${segment(paperSlug)}/`;
}

export function chapterPyqPath(examSlug: string, chapterSlug: string): string {
  return `${examPyqsPath(examSlug)}chapter/${segment(chapterSlug)}/`;
}

export function resultPath(testSlug: string): string {
  return `/result/${segment(testSlug)}/`;
}

export function setSlugFromTestSlug(examSlug: string, testSlug: string): string {
  const prefix = `${trimSlashes(examSlug)}-`;
  return testSlug.startsWith(prefix) ? testSlug.slice(prefix.length) : testSlug;
}

export type TestPathInput = {
  examSlug: string;
  slug: string;
  kind: MockTestKind;
  setSlug?: string;
};

/**
 * The one place that turns a DB test into a URL.
 * - full / subject -> /{exam}/mock-test/{set}/
 * - pyq_shift / pyq_subject -> /{exam}/previous-year-question-papers/{set}/
 * - pyq_chapter -> /{exam}/previous-year-question-papers/chapter/{set}/
 */
export function testPath(test: TestPathInput): string {
  const setSlug = test.setSlug ?? setSlugFromTestSlug(test.examSlug, test.slug);
  if (test.kind === 'pyq_chapter') {
    return chapterPyqPath(test.examSlug, setSlug);
  }
  if (test.kind === 'pyq_shift' || test.kind === 'pyq_subject') {
    return pyqPaperPath(test.examSlug, setSlug);
  }
  return mockTestPath(test.examSlug, setSlug);
}
