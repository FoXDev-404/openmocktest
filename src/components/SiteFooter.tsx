import Link from 'next/link';
import { BrandLockup } from '@/components/BrandLockup';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, SOCIAL_ROUTES, examHubPath, type SocialRouteKey } from '@/config/routes';
import { t } from '@/lib/i18n';
import type { ExamCategory, Lang } from '@/types/domain';

const groups: { title: 'ftCol1' | 'ftCol2' | 'ftCol3'; categories: ExamCategory[] }[] = [
  { title: 'ftCol1', categories: ['ssc'] },
  { title: 'ftCol2', categories: ['police'] },
  { title: 'ftCol3', categories: ['railways', 'banking'] },
];
const legalAndTools = [
  [ROUTES.about, 'ftAbout'],
  [ROUTES.privacyPolicy, 'ftPrivacy'],
  [ROUTES.disclaimer, 'ftDisclaimer'],
  [ROUTES.contact, 'ftContact'],
  [ROUTES.typingTool, 'ftTyping'],
  [ROUTES.dailyQuiz, 'navDailyQuiz'],
  [ROUTES.revision, 'navRevision'],
] as const;
const SOCIAL_LABELS: Record<SocialRouteKey, string> = {
  telegram: 'Telegram',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

export function SiteFooter({
  lang = 'en',
  examCategory,
}: {
  lang?: Lang;
  examCategory?: ExamCategory;
}) {
  const examGroups = examCategory
    ? groups.filter(({ categories }) => categories.includes(examCategory))
    : groups;
  return (
    <footer className="site-footer no-print border-t">
      <div className="site-container py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {examGroups.map(({ title, categories }, index) => (
            <div key={title}>
              {index === 0 && (
                <div className="mb-3">
                  <BrandLockup href={ROUTES.home} size="footer" />
                </div>
              )}
              <h3 className="mb-3.5" data-i18n={title}>
                {t(lang, title)}
              </h3>
              <ul className="space-y-2 text-sm">
                {EXAM_HUBS.filter((exam) => examCategory
                  ? exam.category === examCategory
                  : categories.includes(exam.category)).map((exam) => (
                  <li key={exam.id}>
                    <Link href={examHubPath(exam.id)} prefetch={false}>
                      {exam.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h3 className="mb-3.5" data-i18n="ftCol4">
              {t(lang, 'ftCol4')}
            </h3>
            <ul className="space-y-2 text-sm">
              {legalAndTools.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} prefetch={false} data-i18n={label}>
                    {t(lang, label)}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={ROUTES.terms} prefetch={false}>
                  {lang === 'hi' ? 'सेवा की शर्तें' : 'Terms of Service'}
                </Link>
              </li>
            </ul>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Social channels">
              {(Object.entries(SOCIAL_ROUTES) as [SocialRouteKey, string][]).map(([key, href]) => (
                <li key={href}>
                  <Link href={href} prefetch={false}>
                    {SOCIAL_LABELS[key]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="site-footer-bottom mt-10 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p>
            © {new Date().getUTCFullYear()} <strong className="text-white">OpenMockTest.com</strong> —{' '}
            <span data-i18n="ftTagline">{t(lang, 'ftTagline')}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
