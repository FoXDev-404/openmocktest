import type { MetadataRoute } from 'next';
import { EXAM_HUBS } from '@/config/exams';
import {
  ROUTES,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
  ntpcTrackMockDetailPath,
  ntpcTrackPyqDetailPath,
  sscCglPyqDetailPath,
  sscGdPyqDetailPath,
} from '@/config/routes';
import { SITE_URL } from '@/config/site';
import { legalLinks } from '@/lib/i18n';
import { getExamPublishedCounts } from '@/server/catalog';
import { loadTrackCatalogData } from '@/server/ntpc-graduate';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import { loadSscGdHubData } from '@/server/ssc-gd-hub';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const counts = await getExamPublishedCounts();
  const hasDbCounts = Object.keys(counts).length > 0;
  const graduateCatalog = await loadTrackCatalogData('graduate');
  const undergraduateCatalog = await loadTrackCatalogData('undergraduate');
  const sscCglCatalog = await loadSscCglHubData();
  const sscGdCatalog = await loadSscGdHubData();

  const otherExamPaths = EXAM_HUBS.filter(
    ({ id }) => id !== 'rrb-ntpc-graduate' && id !== 'rrb-ntpc-undergraduate',
  ).flatMap(({ id }) => {
    if (!hasDbCounts) {
      if (id === 'ssc-cgl') return [ROUTES.sscCgl, ROUTES.sscCglMockTest];
      if (id === 'ssc-gd') return [ROUTES.sscGd, ROUTES.sscGdMockTest];
      return [examHubPath(id), examMockTestsPath(id), examPyqsPath(id)];
    }
    const stat = counts[id];
    if (!stat || stat.mocks + stat.pyqs + stat.drills === 0) return [];
    const paths = [examHubPath(id)];
    if (stat.mocks > 0) paths.push(examMockTestsPath(id));
    if (id !== 'ssc-cgl' && id !== 'ssc-gd' && stat.pyqs + stat.drills > 0) paths.push(examPyqsPath(id));
    return paths;
  });

  const graduatePaths = [
    ROUTES.rrbNtpcGraduate,
    ...(graduateCatalog.shifts.length > 0 || !hasDbCounts ? [ROUTES.rrbNtpcGraduatePyq] : []),
    ...(graduateCatalog.mocks.length > 0 ? [ROUTES.rrbNtpcGraduateMockTest] : []),
    ...graduateCatalog.shifts.map((shift) => ntpcTrackPyqDetailPath('graduate', shift.baseSlug)),
    ...graduateCatalog.mocks.map((mock) => ntpcTrackMockDetailPath('graduate', mock.baseSlug)),
  ];

  const undergraduatePaths = [
    ROUTES.rrbNtpcUndergraduate,
    ...(undergraduateCatalog.shifts.length > 0 || !hasDbCounts
      ? [ROUTES.rrbNtpcUndergraduatePyq]
      : []),
    ...(undergraduateCatalog.mocks.length > 0 ? [ROUTES.rrbNtpcUndergraduateMockTest] : []),
    ...undergraduateCatalog.shifts.map((shift) =>
      ntpcTrackPyqDetailPath('undergraduate', shift.baseSlug),
    ),
    ...undergraduateCatalog.mocks.map((mock) =>
      ntpcTrackMockDetailPath('undergraduate', mock.baseSlug),
    ),
  ];

  return [
    ROUTES.home,
    ROUTES.dailyQuiz,
    ROUTES.typingTool,
    ROUTES.mockTests,
    ...legalLinks.map(([, href]) => href),
    ...otherExamPaths,
    ...graduatePaths,
    ...undergraduatePaths,
    ...(sscCglCatalog.shifts.length > 0 ? [ROUTES.sscCglPyq] : []),
    ...sscCglCatalog.shifts.map((shift) => sscCglPyqDetailPath(shift.baseSlug)),
    ...(sscGdCatalog.shifts.length > 0 ? [ROUTES.sscGdPyq] : []),
    ...sscGdCatalog.shifts.map((shift) => sscGdPyqDetailPath(shift.baseSlug)),
  ].map((path) => ({
    url: new URL(path, SITE_URL).href,
  }));
}
