import type { MetadataRoute } from 'next';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, examHubPath, examMockTestsPath, examPyqsPath } from '@/config/routes';
import { SITE_URL } from '@/config/site';
import { legalLinks } from '@/lib/i18n';
import { getExamPublishedCounts } from '@/server/catalog';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const counts = await getExamPublishedCounts();
  const hasDbCounts = Object.keys(counts).length > 0;

  const examPaths = EXAM_HUBS.flatMap(({ id }) => {
    if (!hasDbCounts) {
      return [examHubPath(id), examMockTestsPath(id), examPyqsPath(id)];
    }
    const stat = counts[id];
    if (!stat || stat.mocks + stat.pyqs + stat.drills === 0) return [];
    const paths = [examHubPath(id)];
    if (stat.mocks > 0 || id === 'rrb-ntpc') paths.push(examMockTestsPath(id));
    if (stat.pyqs + stat.drills > 0) paths.push(examPyqsPath(id));
    return paths;
  });

  return [
    ROUTES.home,
    ROUTES.dailyQuiz,
    ROUTES.typingTool,
    ROUTES.mockTests,
    ROUTES.previousYearQuestionPapers,
    ...legalLinks.map(([, href]) => href),
    ...examPaths,
  ].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
