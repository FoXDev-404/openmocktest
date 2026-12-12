import type { MetadataRoute } from 'next';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, examHubPath, examMockTestsPath, examPyqsPath } from '@/config/routes';
import { legalLinks } from '@/lib/i18n';
export const revalidate = 3600;
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ROUTES.home,
    ROUTES.dailyQuiz,
    ROUTES.typingTool,
    ROUTES.mockTests,
    ROUTES.previousYearQuestionPapers,
    ...legalLinks.map(([, href]) => href),
    ...EXAM_HUBS.flatMap(({ id }) => [examHubPath(id), examMockTestsPath(id), examPyqsPath(id)]),
  ].map((path) => ({
    url: new URL(path, process.env.NEXT_PUBLIC_SITE_URL || 'https://openmocktest.com').href,
  }));
}
