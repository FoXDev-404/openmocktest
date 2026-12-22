import {
  detectNtpcTrackFromSlug,
  normalizeNtpcMockBaseSlug,
  parseNtpcShiftSlug,
  type NtpcTrack,
} from '@/lib/ntpc-slugs';
import type { Lang, MockTestKind } from '@/types/domain';

export const ROUTES = {
  home: '/',
  mockTests: '/mock-tests/',
  rrbNtpcGraduate: '/rrb-ntpc-graduate/',
  rrbNtpcGraduatePyq: '/rrb-ntpc-graduate/pyq/',
  rrbNtpcGraduateMockTest: '/rrb-ntpc-graduate/mock-test/',
  rrbNtpcUndergraduate: '/rrb-ntpc-undergraduate/',
  rrbNtpcUndergraduatePyq: '/rrb-ntpc-undergraduate/pyq/',
  rrbNtpcUndergraduateMockTest: '/rrb-ntpc-undergraduate/mock-test/',
  sscCgl: '/ssc-cgl/',
  sscCglPyq: '/ssc-cgl/pyq/',
  sscCglMockTest: '/ssc-cgl/mock-test/',
  sscGd: '/ssc-gd/',
  sscGdPyq: '/ssc-gd/pyq/',
  sscGdMockTest: '/ssc-gd/mock-test/',
  dailyQuiz: '/daily-quiz/',
  revision: '/revision/',
  typingTool: '/typing-tool/',
  login: '/login/',
  admin: '/admin/',
  dashboard: '/dashboard/',
  dashboardTests: '/dashboard/tests/',
  dashboardProgress: '/dashboard/progress/',
  dashboardProfile: '/dashboard/profile/',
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
  revision: '/api/revision/',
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
  questionReports: '/api/question-reports/',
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

function buildAttemptQuery(lang?: Lang, start?: boolean): string {
  const params = new URLSearchParams();
  if (lang) params.set('lang', lang);
  if (start) params.set('start', '1');
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function resolveNtpcTrackFromSlugs(examSlug: string, testOrSetSlug?: string): NtpcTrack | null {
  if (examSlug === 'rrb-ntpc-undergraduate') return 'undergraduate';
  if (examSlug === 'rrb-ntpc-graduate') return 'graduate';
  if (examSlug === 'rrb-ntpc') {
    return testOrSetSlug ? detectNtpcTrackFromSlug(testOrSetSlug) : 'graduate';
  }
  return null;
}

export function resolvePublicExamHubSlug(examSlug: string, testOrSetSlug?: string): string {
  const track = resolveNtpcTrackFromSlugs(examSlug, testOrSetSlug);
  if (track === 'undergraduate') return 'rrb-ntpc-undergraduate';
  if (track === 'graduate') return 'rrb-ntpc-graduate';
  return examSlug;
}

export function ntpcTrackHubPath(track: NtpcTrack): string {
  return track === 'undergraduate' ? ROUTES.rrbNtpcUndergraduate : ROUTES.rrbNtpcGraduate;
}

export function ntpcTrackPyqListPath(track: NtpcTrack): string {
  return track === 'undergraduate' ? ROUTES.rrbNtpcUndergraduatePyq : ROUTES.rrbNtpcGraduatePyq;
}

export function ntpcTrackMockListPath(track: NtpcTrack): string {
  return track === 'undergraduate'
    ? ROUTES.rrbNtpcUndergraduateMockTest
    : ROUTES.rrbNtpcGraduateMockTest;
}

export function ntpcTrackPyqDetailPath(track: NtpcTrack, slug: string): string {
  return `${ntpcTrackPyqListPath(track)}${segment(slug)}/`;
}

export function ntpcTrackPyqAttemptPath(
  track: NtpcTrack,
  slug: string,
  lang?: Lang,
  start?: boolean,
): string {
  return `${ntpcTrackPyqDetailPath(track, slug)}attempt/${buildAttemptQuery(lang, start)}`;
}

export function ntpcTrackMockDetailPath(track: NtpcTrack, slug: string): string {
  return `${ntpcTrackMockListPath(track)}${segment(slug)}/`;
}

export function ntpcTrackMockAttemptPath(
  track: NtpcTrack,
  slug: string,
  lang?: Lang,
  start?: boolean,
): string {
  return `${ntpcTrackMockDetailPath(track, slug)}attempt/${buildAttemptQuery(lang, start)}`;
}

export function ntpcTrackChapterPath(track: NtpcTrack, chapterSlug: string): string {
  return `${ntpcTrackHubPath(track)}chapter/${segment(chapterSlug)}/`;
}

export function parseSscCglPaperSlug(slug: string) {
  const match = /^(?:ssc-cgl-)?(\d{4}-\d{2}-\d{2}-shift-\d+)(?:-(en|hi))?$/.exec(
    trimSlashes(slug.trim().toLowerCase()),
  );
  const baseSlug = match?.[1];
  if (!baseSlug) return null;
  const lang = match[2] === 'hi' ? 'hi' : match[2] === 'en' ? 'en' : null;
  return { baseSlug, lang } as const;
}

export function sscCglPyqDetailPath(setSlug: string): string {
  const baseSlug = parseSscCglPaperSlug(setSlug)?.baseSlug ?? setSlug;
  return `${ROUTES.sscCglPyq}${segment(baseSlug)}/`;
}

export function sscCglPyqAttemptPath(setSlug: string, lang?: Lang, start?: boolean): string {
  return `${sscCglPyqDetailPath(setSlug)}attempt/${buildAttemptQuery(lang, start)}`;
}

export function parseSscGdPaperSlug(slug: string) {
  const match = /^(?:ssc-gd-)?(\d{4}-\d{2}-\d{2}-shift-\d+)(?:-(en|hi))?$/.exec(
    trimSlashes(slug.trim().toLowerCase()),
  );
  const baseSlug = match?.[1];
  if (!baseSlug) return null;
  const lang = match[2] === 'hi' ? 'hi' : match[2] === 'en' ? 'en' : null;
  return { baseSlug, lang } as const;
}

export function sscGdPyqDetailPath(setSlug: string): string {
  const baseSlug = parseSscGdPaperSlug(setSlug)?.baseSlug ?? setSlug;
  return `${ROUTES.sscGdPyq}${segment(baseSlug)}/`;
}

export function sscGdPyqAttemptPath(setSlug: string, lang?: Lang, start?: boolean): string {
  return `${sscGdPyqDetailPath(setSlug)}attempt/${buildAttemptQuery(lang, start)}`;
}

export function examHubPath(examSlug: string, testOrSetSlug?: string): string {
  return `/${segment(resolvePublicExamHubSlug(examSlug, testOrSetSlug))}/`;
}

export function examMockTestsPath(examSlug: string, testOrSetSlug?: string): string {
  const track = resolveNtpcTrackFromSlugs(examSlug, testOrSetSlug);
  if (track) return ntpcTrackMockListPath(track);
  return `${examHubPath(examSlug)}mock-test/`;
}

export function examMockTestsSubjectWisePath(examSlug: string, testOrSetSlug?: string): string {
  return `${examMockTestsPath(examSlug, testOrSetSlug)}#subject-wise`;
}

export function examPyqsPath(examSlug: string, testOrSetSlug?: string): string {
  const track = resolveNtpcTrackFromSlugs(examSlug, testOrSetSlug);
  if (track) return ntpcTrackPyqListPath(track);
  return `${examHubPath(examSlug)}pyq/`;
}

export function examPyqsSubjectWisePath(examSlug: string, testOrSetSlug?: string): string {
  return `${examPyqsPath(examSlug, testOrSetSlug)}#subject-wise`;
}

export function mockTestPath(examSlug: string, setSlug: string): string {
  const track = resolveNtpcTrackFromSlugs(examSlug, setSlug);
  if (track) {
    const parsed = normalizeNtpcMockBaseSlug(setSlug);
    return ntpcTrackMockAttemptPath(
      parsed.track ?? track,
      parsed.baseSlug || setSlug,
      parsed.langSuffix ?? undefined,
    );
  }
  return `${examMockTestsPath(examSlug)}${segment(setSlug)}/`;
}

export function pyqPaperPath(examSlug: string, paperSlug: string): string {
  if (examSlug === 'ssc-cgl') return sscCglPyqDetailPath(paperSlug);
  if (examSlug === 'ssc-gd' && parseSscGdPaperSlug(paperSlug)) return sscGdPyqDetailPath(paperSlug);
  const track = resolveNtpcTrackFromSlugs(examSlug, paperSlug);
  if (track) {
    const parsed = parseNtpcShiftSlug(paperSlug);
    if (parsed) {
      return ntpcTrackPyqAttemptPath(
        parsed.track ?? track,
        parsed.canonicalBaseSlug,
        parsed.lang ?? undefined,
      );
    }
    const clean = paperSlug.replace(/-(en|hi)$/, '');
    const lang = paperSlug.endsWith('-hi') ? 'hi' : paperSlug.endsWith('-en') ? 'en' : undefined;
    return ntpcTrackPyqAttemptPath(track, clean, lang);
  }
  return `${examPyqsPath(examSlug)}${segment(paperSlug)}/`;
}

export function chapterPyqPath(examSlug: string, chapterSlug: string): string {
  const track = resolveNtpcTrackFromSlugs(examSlug);
  if (track) return ntpcTrackChapterPath(track, chapterSlug);
  return `${examHubPath(examSlug)}chapter/${segment(chapterSlug)}/`;
}

export function resultPath(testSlug: string): string {
  return `/result/${segment(testSlug)}/`;
}

export function reportPath(attemptId: string): string {
  return `/dashboard/reports/${segment(attemptId)}/`;
}

export function graduatePyqDetailPath(slug: string): string {
  return ntpcTrackPyqDetailPath('graduate', slug);
}

export function graduateMockDetailPath(slug: string): string {
  return ntpcTrackMockDetailPath('graduate', slug);
}

export function cbtDirectLaunchHref(cbtPath: string, lang?: Lang): string {
  const baseUrl = new URL(cbtPath, 'https://openmocktest.local');
  if (lang) baseUrl.searchParams.set('lang', lang);
  baseUrl.searchParams.set('start', '1');
  return `${baseUrl.pathname}${baseUrl.search}${baseUrl.hash}`;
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
 * The one place that turns a DB test into a CBT route URL.
 * - NTPC full / subject -> /rrb-ntpc-{graduate|undergraduate}/mock-test/{slug}/attempt/?lang=
 * - NTPC pyq_shift / pyq_subject -> /rrb-ntpc-{graduate|undergraduate}/pyq/{slug}/attempt/?lang=
 * - NTPC pyq_chapter -> /rrb-ntpc-{graduate|undergraduate}/chapter/{set}/
 * - SSC CGL pyq_shift / pyq_subject -> /ssc-cgl/pyq/{slug}/attempt/?lang=
 * - SSC GD pyq_shift / pyq_subject -> /ssc-gd/pyq/{slug}/attempt/?lang=
 * - Other exams -> /{exam}/mock-test/{set}/, /{exam}/pyq/{set}/, /{exam}/chapter/{set}/
 */
export function testPath(test: TestPathInput): string {
  const setSlug = test.setSlug ?? setSlugFromTestSlug(test.examSlug, test.slug);
  const track = resolveNtpcTrackFromSlugs(test.examSlug, test.slug);
  if (test.kind === 'pyq_chapter') {
    return track ? ntpcTrackChapterPath(track, setSlug) : chapterPyqPath(test.examSlug, setSlug);
  }
  if (test.kind === 'pyq_shift' || test.kind === 'pyq_subject') {
    if (test.examSlug === 'ssc-cgl') {
      const paper = parseSscCglPaperSlug(setSlug);
      if (paper) return sscCglPyqAttemptPath(paper.baseSlug, paper.lang ?? undefined);
    }
    if (test.examSlug === 'ssc-gd') {
      const paper = parseSscGdPaperSlug(setSlug);
      if (paper) return sscGdPyqAttemptPath(paper.baseSlug, paper.lang ?? undefined);
    }
    return pyqPaperPath(track ? `rrb-ntpc-${track}` : test.examSlug, setSlug);
  }
  return mockTestPath(track ? `rrb-ntpc-${track}` : test.examSlug, setSlug);
}
