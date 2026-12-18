import {
  ROUTES,
  chapterPyqPath,
  examHubPath,
  examMockTestsPath,
  examMockTestsSubjectWisePath,
  examPyqsPath,
  resolvePublicExamHubSlug,
  testPath,
} from '@/config/routes';
import { topStrongest, topWeakest } from '@/lib/grading';
import { t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import { buildYoutubeLink } from '@/lib/result-analysis';
import { buildUtm } from '@/lib/utm';
import type { ChapterSummary, PaperPreview } from '@/types/domain';
import { partLabel, type AnalysisProps } from './ChapterTable';

export function ResultDiagnostics({ result, test, lang, sections, previews }: AnalysisProps) {
  const hi = lang === 'hi';
  const examName = (hi ? test.examNameHi : test.examNameEn).replace(/ Constable$| कांस्टेबल$/, '');
  const strongest = topStrongest(result.chapters.filter((row) => row.right > 0 && row.netMarks > 0));
  const weak = topWeakest(result.chapters);
  const w1 = weak[0];
  const name = (row: ChapterSummary) => (hi ? row.nameHi : formatTopicTitleEn(row.nameEn));
  const publicHubSlug = resolvePublicExamHubSlug(test.examSlug, test.slug);
  const practice = (row: ChapterSummary) =>
    result.chapterLinks?.[row.chapterSlug]?.drill_url ?? chapterPyqPath(publicHubSlug, row.chapterSlug);
  const pyqUrl = w1 && chapterPyqPath(publicHubSlug, w1.chapterSlug);
  const wName = w1 && name(w1);
  const recoverable = w1 ? (w1.maxMarks - w1.netMarks).toFixed(2) : '0';
  const seconds = w1 && result.chapterLinks?.[w1.chapterSlug]?.yt_t;
  const ytShort =
    test.youtubeUrl && seconds !== undefined
      ? buildUtm(buildYoutubeLink(test.youtubeUrl, seconds), {
          source: 'openmocktest',
          medium: 'diagnostic_banner',
        })
      : null;
  const totals = new Map<string, number>();
  for (const row of result.chapters)
    totals.set(row.sectionCode, (totals.get(row.sectionCode) ?? 0) + row.netMarks);
  const weakestCode = [...totals].sort((a, b) => a[1] - b[1])[0]?.[0];
  const subject = sections.find((s) => s.code === weakestCode);
  const drill = topWeakest(
    result.chapters.filter((r) => r.sectionCode === weakestCode),
    1,
  )[0];
  const full = previews?.full;
  const nextSet = full?.titleEn.match(/Practice Set \d+$/)?.[0] ?? 'your next practice set';
  const shift = previews?.shift;
  const drillPaper = weakestCode ? previews?.subjects[weakestCode] : undefined;
  const paperTitle = (paper: PaperPreview) => (hi ? paper.titleHi : paper.titleEn);
  const paperUrl = (paper: PaperPreview) => testPath({ ...paper, examSlug: test.examSlug });
  const paperMeta = (paper: PaperPreview) =>
    hi
      ? `${paper.totalQuestions} प्रश्न • ${paper.totalMarks} अंक • ${Math.round(paper.durationSec / 60)} मिनट`
      : `${paper.totalQuestions} Qs • ${paper.totalMarks} Marks • ${Math.round(paper.durationSec / 60)} Mins`;
  const cards = [
    {
      tag: hi ? 'अगला फुल मॉक' : 'Next Full Mock',
      tagCls: 'bg-blue-50 text-[var(--site-brand)] border-blue-200',
      title: full ? paperTitle(full) : examName + ' ' + t(lang, 'navMocks'),
      meta: full ? paperMeta(full) : hi ? 'अगला सेट चुनें' : 'Choose a practice set',
      url: full ? paperUrl(full) : examMockTestsPath(test.examSlug, test.slug),
    },
    {
      tag: hi ? 'कमज़ोर विषय सेक्शनल' : 'Weakest Subject Drill',
      tagCls: 'bg-rose-50 text-rose-700 border-rose-200',
      title: drillPaper
        ? paperTitle(drillPaper)
        : subject
          ? hi
            ? subject.nameHi
            : subject.nameEn
          : t(lang, 'practiceBtn'),
      meta: drillPaper ? paperMeta(drillPaper) : drill ? name(drill) : examName,
      url: drillPaper
        ? paperUrl(drillPaper)
        : drill
          ? practice(drill)
          : examMockTestsSubjectWisePath(test.examSlug, test.slug),
    },
    {
      tag: hi ? 'आधिकारिक शिफ्ट PYQ' : 'Official Shift PYQ',
      tagCls: 'bg-amber-50 text-amber-800 border-amber-200',
      title: shift ? paperTitle(shift) : examName + ' ' + t(lang, 'navPyqs'),
      meta: shift ? paperMeta(shift) : hi ? 'शिफ्ट का पेपर चुनें' : 'Choose a shift paper',
      url: shift ? paperUrl(shift) : examPyqsPath(test.examSlug, test.slug),
    },
    {
      tag: hi ? 'दैनिक अभ्यास' : 'Daily Habit',
      tagCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      title: t(lang, 'navDailyQuiz'),
      meta: hi ? 'तीन प्रश्न' : 'Three questions',
      url: ROUTES.dailyQuiz,
    },
  ];
  return (
    <section className="space-y-5" aria-label="Diagnostics and Next Steps">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="print-break-avoid site-card overflow-hidden">
          <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--site-navy)]" data-i18n="topChaptersTitle">
              {t(lang, 'topChaptersTitle')}
            </h3>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-emerald-700 border border-emerald-200"
              data-i18n="badgeStrengths"
            >
              {t(lang, 'badgeStrengths')}
            </span>
          </div>
          <div id="top-chapters-list" className="divide-y divide-slate-100 p-2">
            {strongest.length === 0 ? (
              <p className="px-3.5 py-4 text-xs text-slate-500">
                {hi
                  ? 'इस प्रयास में किसी अध्याय का शुद्ध अंक धनात्मक नहीं है।'
                  : 'No chapters earned positive marks in this attempt.'}
              </p>
            ) : (
              strongest.map((r) => (
                <div
                  key={r.chapterId}
                  className="px-3.5 py-3 flex items-center justify-between gap-3 rounded-xl hover:bg-emerald-50/40"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[var(--site-navy)] max-[375px]:break-words min-[376px]:truncate">
                      {name(r)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {partLabel(lang, r.sectionCode)} • ✓ {r.right}/{r.total} • {r.accuracy.toFixed(0)}%
                      {r.attempted === 1 ? (hi ? ' (1 प्रयास)' : ' (1 Q sample)') : ''}
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold tabular-nums">
                    {(r.netMarks > 0 ? '+' : '') + r.netMarks.toFixed(2)}/{r.maxMarks}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="print-break-avoid site-card overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--site-navy)]" data-i18n="weakChaptersTitle">
              {t(lang, 'weakChaptersTitle')}
            </h3>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-rose-700 border border-rose-200"
              data-i18n="badgePriority"
            >
              {t(lang, 'badgePriority')}
            </span>
          </div>
          <div id="weak-chapters-list" className="divide-y divide-slate-100 p-2">
            {weak.length === 0 ? (
              <p className="px-3.5 py-4 text-xs text-slate-500">
                {hi ? 'इस प्रयास में कोई कमज़ोर अध्याय नहीं मिला।' : 'No priority revision chapters recorded yet.'}
              </p>
            ) : (
              weak.map((r) => (
                <div
                  key={r.chapterId}
                  className="px-3.5 py-3 flex items-center justify-between gap-3 rounded-xl hover:bg-rose-50/40"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[var(--site-navy)] max-[375px]:break-words min-[376px]:truncate">
                      {name(r)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {partLabel(lang, r.sectionCode)} •{' '}
                      <span className="text-rose-700 font-bold">✗ {r.wrong}</span> • – {r.unattempted}
                    </p>
                  </div>
                  <a
                    href={practice(r)}
                    data-internal-route={practice(r)}
                    className="no-print shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
                  >
                    {t(lang, 'practiceBtn')} →
                  </a>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div
        id="weakest-diagnostic-banner"
        className="no-print rounded-2xl bg-gradient-to-r from-[#0F2544] via-[#16335B] to-[#1D4ED8] text-white p-5 sm:p-6 shadow-md"
      >
        {w1 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F59E0B] text-[var(--site-navy)]">
                {lang === 'hi' ? '#1 सुधार प्राथमिकता' : '#1 Priority Diagnostic'}
              </span>
              <h3 className="text-base sm:text-lg font-extrabold">
                {lang === 'hi'
                  ? `आपका सबसे कमज़ोर अध्याय: ${wName} (${w1.wrong} गलत, ${w1.unattempted} छोड़े गए)`
                  : `Your #1 Priority Fix: ${wName} (${w1.wrong} Wrong, ${w1.unattempted} Skipped)`}
              </h3>
              <p className="text-xs sm:text-sm text-blue-100">
                {hi
                  ? `अगला सेट देने से पहले इस अध्याय का अभ्यास करें। इसमें ${recoverable} अंकों का सुधार संभव है।`
                  : `Fixing this single chapter can immediately recover +${recoverable} marks before you attempt ${nextSet}.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={practice(w1)}
                data-internal-route={practice(w1)}
                className="px-3.5 py-2 rounded-xl bg-white text-[var(--site-navy)] hover:bg-blue-50 text-xs font-extrabold transition-colors"
              >
                {lang === 'hi' ? 'अध्याय मॉक प्रीव्यू' : 'Chapter Mock Preview'} →
              </a>
              <a
                href={pyqUrl}
                data-internal-route={pyqUrl}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition-colors"
              >
                {lang === 'hi' ? 'अध्याय PYQs देखें' : 'Chapter PYQs'}
              </a>
              {ytShort && (
                <a
                  href={ytShort}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                >
                  ▶ {lang === 'hi' ? 'वीडियो ट्रिक देखें' : 'Watch YT Trick'}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="no-print site-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 mb-1"
              data-i18n="streakEyebrow"
            >
              {t(lang, 'streakEyebrow')}
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--site-navy)]" data-i18n="streakTitle">
              {t(lang, 'streakTitle')}
            </h2>
          </div>
          <a
            href={examHubPath(test.examSlug, test.slug)}
            className="text-xs font-bold text-[var(--site-brand)] hover:underline"
            data-i18n="streakHubLink"
          >
            {t(lang, 'streakHubLink').replace('SSC GD', examName).replace('एसएससी जीडी', examName)}
          </a>
        </div>
        <div id="continue-streak-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <a
              key={c.tag}
              href={c.url}
              data-internal-route={c.url}
              className="group rounded-xl border border-slate-200 hover:border-[var(--site-brand)] bg-slate-50/60 hover:bg-white p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md"
            >
              <div>
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border mb-2 ${c.tagCls}`}
                >
                  {c.tag}
                </span>{' '}
                <h3 className="text-sm font-extrabold text-[var(--site-navy)] group-hover:text-[var(--site-brand)] leading-snug">
                  {c.title}
                </h3>{' '}
                <p className="text-[11px] text-slate-500 mt-1">{c.meta}</p>{' '}
              </div>
              <span className="text-xs font-bold text-[var(--site-brand)] inline-flex items-center gap-1">
                {lang === 'hi' ? 'प्रीव्यू खोलें' : 'Open Preview'}{' '}
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
