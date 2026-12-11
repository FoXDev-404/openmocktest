import Link from 'next/link';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, examHubPath } from '@/config/routes';
import { t } from '@/lib/i18n';
import type { ExamCategory, Lang } from '@/types/domain';

const groups: { title: 'ftCol1' | 'ftCol2' | 'ftCol3'; categories: ExamCategory[] }[] = [
  { title: 'ftCol1', categories: ['ssc'] },
  { title: 'ftCol2', categories: ['police'] },
  { title: 'ftCol3', categories: ['railways', 'banking'] },
];
const legalAndTools = [
  [ROUTES.about, 'ftAbout'], [ROUTES.privacyPolicy, 'ftPrivacy'], [ROUTES.disclaimer, 'ftDisclaimer'],
  [ROUTES.contact, 'ftContact'], [ROUTES.typingTool, 'ftTyping'],
] as const;

export function ResultFooter({ lang }: { lang: Lang }) {
  return (
    <footer className="no-print mt-12 bg-[#0F2544] text-slate-300 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {groups.map(({ title, categories }) => (
            <div key={title}>
              <h3 className="text-xs font-extrabold text-[#F59E0B] uppercase tracking-wider mb-3.5" data-i18n={title}>{t(lang, title)}</h3>
              <ul className="space-y-2 text-sm">
                {EXAM_HUBS.filter((exam) => categories.includes(exam.category)).map((exam) => (
                  <li key={exam.id}><Link href={examHubPath(exam.id)} prefetch={false} className="hover:text-white transition-colors">{exam.name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h3 className="text-xs font-extrabold text-[#F59E0B] uppercase tracking-wider mb-3.5" data-i18n="ftCol4">{t(lang, 'ftCol4')}</h3>
            <ul className="space-y-2 text-sm">
              {legalAndTools.map(([href, label]) => (
                <li key={href}><Link href={href} prefetch={false} data-i18n={label} className="hover:text-white transition-colors">{t(lang, label)}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {new Date().getUTCFullYear()} <strong className="text-white">OpenMockTest.com</strong> — <span data-i18n="ftTagline">{t(lang, 'ftTagline')}</span></p>
        </div>
      </div>
    </footer>
  );
}
