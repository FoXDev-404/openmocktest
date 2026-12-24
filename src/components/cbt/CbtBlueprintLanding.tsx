'use client';

import { AlertTriangle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { CbtPaletteMarker } from '@/components/status/StatusIndicators';
import { ROUTES, examHubPath } from '@/config/routes';
import {
  buildSectionBreakdownRows,
  formatMarkNumber,
  type SectionBreakdownRow,
} from '@/lib/cbt';
import { cbtCopy, questionSourceCopy, rrbGroupDSubjectCopy, t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import type { StoredResultPayload } from '@/store/useCbtStore';
import type { Lang, PaperPayload, PartDChoice, PublicQuestion } from '@/types/domain';

type CbtBlueprintLandingProps = {
  paper: PaperPayload;
  activeQuestions: readonly PublicQuestion[];
  lang: Lang;
  partD: PartDChoice | null;
  hasPartDVariants: boolean;
  hasInProgressAttempt: boolean;
  inProgressExpired?: boolean;
  paperMismatch: boolean;
  previousResult: StoredResultPayload | null;
  isLaunching?: boolean;
  launchError?: string | null;
  onDismissLaunchError?: () => void;
  onToggleLang: () => void;
  onChangePartD: (variant: PartDChoice) => void;
  onLaunchCbt: (startIndex?: number) => void;
  onRestartFresh: () => void;
};

type ChipFilter = 'all' | 'high' | 'multi';

const SPLIT_BAR_COLORS = [
  'bg-[var(--site-navy)]',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-blue-600',
] as const;

const SPLIT_DOT_COLORS = [
  { dot: 'bg-[var(--site-navy)]', text: 'text-[var(--site-navy)]' },
  { dot: 'bg-amber-500', text: 'text-amber-700' },
  { dot: 'bg-emerald-500', text: 'text-emerald-700' },
  { dot: 'bg-blue-600', text: 'text-blue-700' },
] as const;

function subjectBadgeClass(subjectKey: SectionBreakdownRow['subjectKey']): string {
  if (subjectKey === 'gk') return 'bg-[var(--site-navy)]/10 text-[var(--site-navy)]';
  if (subjectKey === 'maths') return 'bg-amber-100 text-amber-900';
  if (subjectKey === 'reasoning') return 'bg-emerald-100 text-emerald-800';
  return 'bg-blue-100 text-blue-800';
}

function subjectBadgeLabel(subjectKey: SectionBreakdownRow['subjectKey'], lang: Lang): string {
  if (subjectKey === 'science') return rrbGroupDSubjectCopy[lang].science;
  if (lang === 'en') return subjectKey;
  if (subjectKey === 'gk') return 'सामान्य ज्ञान';
  if (subjectKey === 'maths') return 'गणित';
  if (subjectKey === 'reasoning') return 'तर्कशक्ति';
  if (subjectKey === 'hindi') return 'हिंदी';
  if (subjectKey === 'english') return 'अंग्रेज़ी';
  return subjectKey;
}

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

export function CbtBlueprintLanding({
  paper,
  activeQuestions,
  lang,
  partD,
  hasPartDVariants,
  hasInProgressAttempt,
  inProgressExpired = false,
  paperMismatch,
  previousResult,
  isLaunching = false,
  launchError = null,
  onDismissLaunchError,
  onToggleLang,
  onChangePartD,
  onLaunchCbt,
  onRestartFresh,
}: CbtBlueprintLandingProps) {
  const { test, sections } = paper;
  const copy = cbtCopy[lang];
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [chipFilter, setChipFilter] = useState<ChipFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCode, setExpandedCode] = useState<string | null>(sections[0]?.code ?? null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const jsonDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = jsonDialogRef.current;
    if (!dialog) return;
    if (jsonModalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [jsonModalOpen]);

  const hi = lang === 'hi';
  const showBlueprintJson = process.env.NEXT_PUBLIC_ENABLE_BLUEPRINT_JSON === '1';
  const breakdownRows = useMemo(
    () =>
      buildSectionBreakdownRows(sections, activeQuestions, test.durationSec, lang).map((row) => ({
        ...row,
        topics: lang === 'en' ? formatTopicTitleEn(row.topics) : row.topics,
      })),
    [sections, activeQuestions, test.durationSec, lang],
  );

  const totalQs = useMemo(
    () => breakdownRows.reduce((sum, row) => sum + row.qs, 0) || test.totalQuestions,
    [breakdownRows, test.totalQuestions],
  );
  const maxQsPerRow = useMemo(
    () => Math.max(1, ...breakdownRows.map((row) => row.qs)),
    [breakdownRows],
  );
  const avgQsPerRow = useMemo(
    () => (breakdownRows.length > 0 ? totalQs / breakdownRows.length : 0),
    [breakdownRows.length, totalQs],
  );

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return breakdownRows.filter((row) => {
      if (sectionFilter !== 'all' && row.code !== sectionFilter) return false;
      if (chipFilter === 'high' && row.qs < avgQsPerRow) return false;
      if (chipFilter === 'multi' && row.topics.split(',').length < 2) return false;
      if (
        query &&
        !(
          row.name.toLowerCase().includes(query) ||
          row.topics.toLowerCase().includes(query) ||
          row.subjectKey.toLowerCase().includes(query)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [breakdownRows, sectionFilter, chipFilter, avgQsPerRow, searchQuery]);

  const filteredTotalQs = filteredRows.reduce((sum, row) => sum + row.qs, 0);
  const filteredTotalMin = filteredRows.reduce((sum, row) => sum + row.idealMin, 0);

  const durationMin = Math.max(1, Math.round(test.durationSec / 60));
  const mcLabel = formatMarkNumber(test.marksCorrect);
  const mwLabel = formatMarkNumber(test.marksWrong);
  const examName = lang === 'hi' ? test.examNameHi : test.examNameEn;
  const testTitle = lang === 'hi' ? test.titleHi : test.titleEn;
  const titleAlreadyPrefixed =
    testTitle.toLowerCase().startsWith(examName.toLowerCase()) ||
    testTitle.toLowerCase().startsWith(test.examNameEn.toLowerCase()) ||
    (lang === 'hi' && testTitle.startsWith('आरआरबी एनटीपीसी'));
  const fixedLanguageLabel = test.language
    ? t(lang, test.language === 'hi' ? 'cbtHindiOnly' : 'cbtEnglishOnly')
    : null;

  const blueprintJson = useMemo(
    () =>
      JSON.stringify(
        {
          testSlug: test.slug,
          exam: test.examNameEn,
          title: test.titleEn,
          totalQuestions: totalQs,
          durationMinutes: durationMin,
          marking: {
            correct: test.marksCorrect,
            wrong: -test.marksWrong,
            unattempted: 0,
          },
          sections: breakdownRows.map((row) => ({
            code: row.code,
            name: row.name,
            questions: row.qs,
            qRange: row.qRange,
            idealTimeMin: row.idealMin,
            topics: row.topics,
          })),
        },
        null,
        2,
      ),
    [test, totalQs, durationMin, breakdownRows],
  );

  const faqs = useMemo(
    () =>
      hi
        ? [
            {
              q: `${testTitle} का अनुभाग-वार पैटर्न क्या है?`,
              a: `इस प्रश्नपत्र में ${breakdownRows.length} अनुभाग, कुल ${totalQs} प्रश्न (${formatMarkNumber(test.totalMarks)} अंक) और ${durationMin} मिनट का समय है: ${breakdownRows.map((r) => `${r.name} (${r.qs} प्रश्न)`).join(', ')}।`,
            },
            {
              q: `${examName} में नकारात्मक अंकन (Negative Marking) कैसे लागू होता है?`,
              a: `प्रत्येक सही उत्तर पर +${mcLabel} अंक मिलता है, प्रत्येक गलत उत्तर पर ${mwLabel} अंक कटता है, और छोड़े गए प्रश्नों पर शून्य अंक मिलते हैं।`,
            },
            {
              q: fixedLanguageLabel ? copy.fixedLanguageQuestion : copy.switchLanguageQuestion,
              a: fixedLanguageLabel ?? copy.switchLanguageAnswer,
            },
            {
              q: 'क्या इस मॉक टेस्ट को देने के लिए पंजीकरण या ओटीपी (OTP) ज़रूरी है?',
              a: 'नहीं। OpenMockTest.com पूरी तरह निःशुल्क और बिना ओटीपी का प्लेटफॉर्म है। आपके उत्तर ब्राउज़र में अपने आप सहेजे जाते हैं ताकि पेज रीलोड करने पर प्रगति सुरक्षित रहे।',
            },
          ]
        : [
            {
              q: `What is the section-wise breakdown for ${test.titleEn}?`,
              a: `This test covers ${breakdownRows.length} sections totaling ${totalQs} questions (${formatMarkNumber(test.totalMarks)} marks) in ${durationMin} minutes: ${breakdownRows.map((r) => `${r.name} (${r.qs} Qs)`).join(', ')}.`,
            },
            {
              q: `How is negative marking calculated in ${test.examNameEn}?`,
              a: `Each correct answer awards +${mcLabel} mark${test.marksCorrect === 1 ? '' : 's'}, each wrong answer deducts ${mwLabel} mark${test.marksWrong === 1 ? '' : 's'}, and unattempted questions carry zero penalty.`,
            },
            {
              q: fixedLanguageLabel ? copy.fixedLanguageQuestion : copy.switchLanguageQuestion,
              a: fixedLanguageLabel ?? copy.switchLanguageAnswer,
            },
            {
              q: 'Do I need to register or verify an OTP to attempt this mock test?',
              a: 'No. OpenMockTest.com is 100% Free and Zero-OTP. Your in-progress attempt auto-saves locally in your browser so a page reload never loses your answers.',
            },
          ],
    [hi, testTitle, examName, test, breakdownRows, totalQs, durationMin, mcLabel, mwLabel, copy, fixedLanguageLabel],
  );

  async function copyBlueprintJson() {
    try {
      await navigator.clipboard.writeText(blueprintJson);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Clipboard write unavailable in headless contexts without permissions.
    }
  }

  return (
    <div lang={lang} className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-0 selection:bg-amber-400 selection:text-slate-950">
      {/* 1. TOP NAVIGATION BAR */}
      <SiteHeader
        brandHref={ROUTES.home}
        tagline={hi ? 'निःशुल्क • बिना ओटीपी CBT' : 'Zero-OTP Free CBT'}
        lang={lang}
        onLanguageChange={(nextLang) => {
          if (nextLang !== lang) onToggleLang();
        }}
        activeNavHref={
          test.kind.startsWith('pyq') ? ROUTES.rrbNtpcGraduatePyq : ROUTES.mockTests
        }
        action={
          <button
            type="button"
            data-launch-cbt
            disabled={isLaunching}
            aria-busy={isLaunching}
            onClick={() => onLaunchCbt()}
            className="site-header-cta hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-75"
          >
            {isLaunching ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>{copy.startingCbt}</span>
              </>
            ) : (
              <>
                <span>{hasInProgressAttempt ? copy.resume : copy.startFree}</span>{' '}
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        }
        mobileAction={
          <button
            type="button"
            data-launch-cbt
            disabled={isLaunching}
            aria-busy={isLaunching}
            onClick={() => onLaunchCbt()}
            className="site-header-cta flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-75"
          >
            {isLaunching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>{copy.startingCbt}</span>
              </>
            ) : (
              <>
                <span>{hasInProgressAttempt ? copy.resume : copy.startFree}</span>{' '}
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        }
        mobileSubNav={
          <>
            <a href="#blueprint-overview" className="site-header-nav-link is-block">
              {hi ? 'ब्लूप्रिंट' : 'Blueprint'}
            </a>
            <a href="#chapter-breakdown" className="site-header-nav-link is-block">
              {hi ? 'अनुभाग विवरण' : 'Section Breakdown'}
            </a>
            <a href="#instructions" className="site-header-nav-link is-block">
              {hi ? 'निर्देश' : 'Instructions'}
            </a>
            <a href="#faqs" className="site-header-nav-link is-block">
              {hi ? 'सामान्य प्रश्न' : 'FAQs'}
            </a>
          </>
        }
        below={
          <div className="site-header-panel border-t">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 text-xs text-slate-300 sm:px-6 lg:px-8">
              <nav
                aria-label={hi ? 'ब्रेडक्रंब' : 'Breadcrumb'}
                className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 leading-snug"
              >
                <Link href={ROUTES.home} prefetch={false} className="shrink-0 hover:text-white transition">
                  {hi ? 'होम' : 'Home'}
                </Link>
                <span className="shrink-0 text-slate-500" aria-hidden="true">›</span>
                <Link
                  href={examHubPath(test.examSlug, test.slug)}
                  prefetch={false}
                  className="shrink-0 hover:text-white transition"
                >
                  {examName}
                </Link>
                <span className="shrink-0 text-slate-500" aria-hidden="true">›</span>
                <span className="min-w-0 break-words font-semibold text-blue-200" aria-current="page">
                  {testTitle}
                </span>
              </nav>
              <nav className="hidden md:flex shrink-0 items-center gap-3 text-[11px] font-semibold" aria-label={hi ? 'परीक्षा अनुभाग लिंक' : 'Test Page Sections'}>
                <a href="#blueprint-overview" className="text-slate-300 hover:text-white transition">
                  {hi ? 'ब्लूप्रिंट' : 'Blueprint'}
                </a>
                <a href="#chapter-breakdown" className="text-slate-300 hover:text-white transition">
                  {hi ? 'अनुभाग विवरण' : 'Section Breakdown'}
                </a>
                <a href="#instructions" className="text-slate-300 hover:text-white transition">
                  {hi ? 'निर्देश' : 'Instructions'}
                </a>
                <a href="#faqs" className="text-slate-300 hover:text-white transition">
                  {hi ? 'सामान्य प्रश्न' : 'FAQs'}
                </a>
              </nav>
            </div>
          </div>
        }
      />

      <main id="main-content">
        {/* 2. GLASSMORPHIC HERO & TEST SUMMARY CARD */}
        <section
          id="blueprint-overview"
          className="hero-bg relative overflow-hidden pt-8 pb-12 sm:pt-11 sm:pb-16"
        >
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-60" />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    lang={hi && test.sourceLabel && !hasDevanagari(test.sourceLabel) ? 'en' : undefined}
                    className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300"
                  >
                    {test.sourceLabel ?? (hi ? `${examName} पैटर्न` : `${examName} Pattern`)}
                  </span>
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    {hi ? '100% निःशुल्क • बिना ओटीपी' : '100% Free • Zero OTP'}
                  </span>
                  <span className="rounded-full border border-blue-400/35 bg-blue-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-200">
                    {fixedLanguageLabel ?? (lang === 'en' ? 'Bilingual EN / HI' : copy.bilingual)}
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200">
                    {test.startsAt ?? (hi ? 'कोई अनुभाग लॉक नहीं' : 'No Sectional Lock')}
                  </span>
                </div>

                <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
                  {!titleAlreadyPrefixed ? <>{examName} —{' '}</> : null}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-blue-300 bg-clip-text text-transparent">
                    {testTitle}
                  </span>
                </h1>

                {test.kind === 'pyq_shift' && test.examSlug === 'rrb-ntpc' && (
                  <p className="mt-3 text-sm text-slate-300">{questionSourceCopy[lang].paper}</p>
                )}

                <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-slate-300">
                  {hi ? (
                    <>
                      वास्तविक <span lang="en">TCS-iON</span> CBT पैटर्न पर आधारित (
                      <strong>
                        {totalQs} प्रश्न, {durationMin} मिनट, +{mcLabel} / -{mwLabel}, कोई अनुभाग समय सीमा नहीं
                      </strong>
                      )। इस प्रश्नपत्र के सभी अनुभाग और पाठ्यक्रम विषय नीचे दिए गए हैं ताकि आप अपनी तैयारी और अध्याय-वार सटीकता ट्रैक कर सकें।
                    </>
                  ) : (
                    <>
                      Mirrors the exact TCS-iON CBT pattern (
                      <strong>
                        {totalQs} Qs, {durationMin} Min, +{mcLabel} / -{mwLabel}, no sectional timer
                      </strong>
                      ). Every section and syllabus topic tested in this paper is listed below so you
                      can plan your attempt and track chapter-level accuracy.
                    </>
                  )}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'प्रश्न' : 'Questions'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white tabular">
                      {hi ? `${totalQs} प्रश्न` : `${totalQs} Questions`}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'अधिकतम अंक' : 'Max Marks'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white tabular">
                      {formatMarkNumber(test.totalMarks)} {hi ? 'अंक' : 'Marks'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'समय' : 'Duration'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-amber-300 tabular">
                      {hi ? `${durationMin} मिनट` : `${durationMin} Minutes`}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'अंकन योजना' : 'Marking Scheme'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-emerald-300 tabular">
                      +{mcLabel} / -{mwLabel}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'ब्लूप्रिंट' : 'Blueprint'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-blue-300 tabular">
                      {breakdownRows.length} {hi ? 'अनुभाग' : 'Sections'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hi ? 'माध्यम' : 'Interface'}
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white">
                      {fixedLanguageLabel ?? 'EN / हिंदी'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Readiness Card */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-white/15 bg-slate-900/80 p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                        {hi ? 'लाइव तैयारी कार्ड' : 'Live Readiness Card'}
                      </span>
                      <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                        {hi ? 'आपकी प्रयास स्थिति' : 'Your Attempt Status'}
                      </h2>
                    </div>
                    <span
                      id="hero-attempt-badge"
                      className={
                        hasInProgressAttempt
                          ? 'rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300 tabular'
                          : previousResult
                            ? 'rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 tabular'
                            : 'rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200'
                      }
                    >
                      {hasInProgressAttempt
                        ? hi ? 'प्रगति पर' : 'In Progress'
                        : previousResult
                          ? hi ? 'पूर्ण' : 'Completed'
                          : hi ? 'बिना ओटीपी' : 'Zero-OTP'}
                    </span>
                  </div>

                  <div
                    id="hero-saved-box"
                    className="mt-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4"
                  >
                    {paperMismatch ? (
                      <div>
                        <div className="text-xs font-bold text-amber-300">
                          {hi ? 'पिछले प्रयास के बाद प्रश्नपत्र अपडेट हुआ' : 'Paper Updated Since Your Saved Attempt'}
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          {hi
                            ? 'इस प्रश्नपत्र के प्रश्न या समय बदल गए हैं। नवीनतम संस्करण लोड करने के लिए नया प्रयास शुरू करें।'
                            : "This paper's questions or timing changed. Start fresh to load the latest version cleanly."}
                        </p>
                        <button
                          type="button"
                          disabled={isLaunching}
                          aria-busy={isLaunching}
                          onClick={onRestartFresh}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-75"
                        >
                          {isLaunching ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                              <span>{copy.startingCbt}</span>
                            </>
                          ) : (
                            copy.restart
                          )}
                        </button>
                      </div>
                    ) : hasInProgressAttempt ? (
                      <div>
                        <div className="text-xs font-bold text-amber-300">
                          {inProgressExpired
                            ? hi
                              ? 'समय समाप्त — उत्तर जमा करने के लिए तैयार'
                              : 'Time Expired — Saved Attempt Ready to Submit'
                            : copy.savedTitle}
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          {inProgressExpired
                            ? hi
                              ? 'इस प्रयास का निर्धारित समय समाप्त हो चुका है। अपने सहेजे गए उत्तरों का स्कोर देखने के लिए नीचे क्लिक करें।'
                              : 'Your allotted exam clock reached 00:00. Resume to grade and view your saved responses immediately.'
                            : copy.savedBody}
                        </p>
                      </div>
                    ) : previousResult ? (
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-emerald-300">
                            {hi ? 'पिछला स्कोर' : 'Last Score'}: {previousResult.score.toFixed(2)} /{' '}
                            {formatMarkNumber(previousResult.totalMarks)}
                          </span>
                          <span className="font-semibold text-amber-300 tabular">
                            {hi ? 'सटीकता' : 'Accuracy'}: {previousResult.accuracy}%
                          </span>
                        </div>
                        <div className="mt-1.5 text-[11px] text-slate-300 tabular">
                          {hi ? 'सही' : 'Correct'}: <strong>{previousResult.correct}</strong> •{' '}
                          {hi ? 'गलत' : 'Wrong'}: <strong>{previousResult.wrong}</strong> •{' '}
                          {hi ? 'छोड़े गए' : 'Skipped'}: <strong>{previousResult.unattempted}</strong>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-xs font-semibold text-emerald-300">
                          {hi ? 'अभी तक प्रयास नहीं — बिना ओटीपी तुरंत शुरू करें' : 'Not Attempted Yet — Zero OTP Instant Start'}
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          {fixedLanguageLabel ? copy.fixedLanguageLaunch : copy.bilingualLaunch}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Language Toggle */}
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-slate-300">
                      {copy.examLanguage}:{' '}
                      <strong id="hero-lang-label" className="text-white">
                        {fixedLanguageLabel ?? copy.bilingual}
                      </strong>
                    </span>
                    <button
                      id="hero-lang-toggle"
                      type="button"
                      disabled={test.language !== null}
                      onClick={onToggleLang}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {fixedLanguageLabel ?? (lang === 'en' ? 'Default: EN ⇄ HI' : 'डिफ़ॉल्ट: हिंदी ⇄ अंग्रेज़ी')}
                    </button>
                  </div>

                  {hasPartDVariants && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                      <span className="font-medium text-slate-300">{hi ? 'भाग D विषय:' : 'Part D Subject:'}</span>
                      <div className="flex gap-1.5" role="group" aria-label="Part D language choice">
                        {(['hindi', 'english'] as const).map((choice) => {
                          const active = (partD ?? 'hindi') === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onChangePartD(choice)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                active
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {choice === 'hindi' ? (hi ? 'हिंदी' : 'Hindi') : (hi ? 'अंग्रेज़ी' : 'English')}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {launchError ? (
                    <div
                      role="alert"
                      data-launch-error-alert
                      className="mt-4 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3.5"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-rose-200">
                          {copy.launchFailedTitle}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-rose-200/85">
                          {launchError}
                        </p>
                        <div className="mt-2.5 flex items-center gap-3">
                          <button
                            type="button"
                            disabled={isLaunching}
                            aria-busy={isLaunching}
                            onClick={() => onLaunchCbt()}
                            className="rounded-md border border-rose-400/30 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {copy.retry}
                          </button>
                          <button
                            type="button"
                            disabled={isLaunching}
                            onClick={() => onDismissLaunchError?.()}
                            className="text-[11px] font-medium text-rose-300/85 transition hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {copy.dismiss}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-5 space-y-2.5">
                    <button
                      type="button"
                      data-launch-cbt
                      disabled={isLaunching}
                      aria-busy={isLaunching}
                      onClick={() => onLaunchCbt()}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 transition hover:-translate-y-0.5 hover:from-amber-400 hover:to-amber-500 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:translate-y-0"
                    >
                      {isLaunching ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          <span>{copy.startingCbt}</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {hasInProgressAttempt
                              ? copy.resumeLive
                              : `${copy.startLive} (${totalQs} ${copy.questionCount})`}
                          </span>
                          <span aria-hidden="true">→</span>
                        </>
                      )}
                    </button>
                    <a
                      href="#chapter-breakdown"
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
                    >
                      <span>{hi ? 'अनुभाग और पाठ्यक्रम विवरण देखें' : 'View Section & Syllabus Breakdown'}</span>
                      <span aria-hidden="true">↓</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. SECTION & SYLLABUS BREAKDOWN */}
        <section
          id="chapter-breakdown"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-24"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                {hi
                  ? `100% पारदर्शी टेस्ट ब्लूप्रिंट • ${breakdownRows.length} अनुभाग`
                  : `100% Transparent Test Blueprint • ${breakdownRows.length} Sections`}
              </span>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {hi ? 'अनुभाग-वार पैटर्न एवं पाठ्यक्रम विवरण' : 'Section-Wise Pattern & Syllabus Breakdown'}
              </h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-600">
                {hi ? (
                  <>
                    सभी <strong>{totalQs} प्रश्नों</strong> और <strong>{durationMin} मिनटों</strong> का {breakdownRows.length} अनुभागों में सटीक विभाजन ({breakdownRows.map((row) => row.name).join(', ')})। पाठ्यक्रम विषय देखने के लिए किसी भी अनुभाग पर क्लिक करें।
                  </>
                ) : (
                  <>
                    Exact distribution of all <strong>{totalQs} questions</strong> and{' '}
                    <strong>{durationMin} minutes</strong> across {breakdownRows.length} sections (
                    {breakdownRows.map((row) => row.name).join(', ')}). Click any section row below to
                    inspect covered syllabus topics.
                  </>
                )}
              </p>
            </div>

            {showBlueprintJson ? (
              <button
                id="open-json-btn"
                type="button"
                onClick={() => setJsonModalOpen(true)}
                className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm transition hover:border-navy-900 hover:bg-slate-50"
              >
                <span className="font-mono text-amber-600">&lt;/&gt;</span>{' '}
                <span>View Test Blueprint JSON</span>
              </button>
            ) : null}
          </div>

          {/* Visual Section Split Bar & Palette Rules Strip */}
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 site-card p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>
                  {hi
                    ? `अनुभाग-वार प्रश्न विभाजन (${totalQs} प्रश्न / ${durationMin} मिनट)`
                    : `Section-Wise Question Split (${totalQs} Qs / ${durationMin} Min)`}
                </span>
                <span className="tabular text-slate-500">{hi ? 'कोई अनुभाग लॉक नहीं' : 'No Sectional Lock'}</span>
              </div>
              <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                {breakdownRows.map((row, idx) => (
                  <div
                    key={row.code}
                    className={`${SPLIT_BAR_COLORS[idx % SPLIT_BAR_COLORS.length]} h-full`}
                    style={{ width: `${row.pct}%` }}
                    title={`${row.name}: ${row.pct}%`}
                  />
                ))}
              </div>
              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                {breakdownRows.map((row, idx) => {
                  const style = SPLIT_DOT_COLORS[idx % SPLIT_DOT_COLORS.length]!;
                  return (
                    <div
                      key={row.code}
                      className="rounded-xl bg-slate-50 p-2.5 border border-slate-200"
                    >
                      <div className={`flex items-center gap-1.5 font-bold ${style.text}`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                        <span className="truncate">{row.name}</span>
                      </div>
                      <div className="mt-1 font-semibold text-slate-700 tabular">
                        {row.qs} {hi ? 'प्रश्न' : 'Qs'} ({row.pct}%) • {row.idealMin} {hi ? 'मिनट' : 'min'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5-State Palette Legend Card */}
            <div className="lg:col-span-5 site-card p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>{hi ? 'CBT प्रश्न सूची प्रतीक' : 'CBT Question Palette Symbols'}</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-800">
                  {hi ? '5 लाइव स्थितियाँ' : '5 Live States'}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-700">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <CbtPaletteMarker status="answered" value={1} size="legend" />
                  <span>{copy.answered}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <CbtPaletteMarker status="not_answered" value={2} size="legend" />
                  <span>{copy.not_answered}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <CbtPaletteMarker status="not_visited" value={3} size="legend" />
                  <span>{copy.not_visited}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <CbtPaletteMarker status="marked" value={4} size="legend" />
                  <span>{copy.marked}</span>
                </div>
                <div className="col-span-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <CbtPaletteMarker status="answered_marked" value={5} size="legend" />
                  <span>{hi ? 'उत्तर दिया और समीक्षा के लिए चिह्नित (मूल्यांकित)' : 'Answered & Marked for Review (evaluated)'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Filter Toolbar */}
          <div className="mt-6 site-card p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label={hi ? 'अनुभाग के अनुसार फ़िल्टर' : 'Filter by section'}
                onKeyDown={(event) => {
                  const keys = ['all', ...breakdownRows.map((row) => row.code)];
                  const cur = keys.indexOf(sectionFilter);
                  let next = -1;
                  if (event.key === 'ArrowRight') next = (cur + 1) % keys.length;
                  else if (event.key === 'ArrowLeft') next = (cur - 1 + keys.length) % keys.length;
                  else if (event.key === 'Home') next = 0;
                  else if (event.key === 'End') next = keys.length - 1;
                  if (next < 0) return;
                  event.preventDefault();
                  const nextKey = keys[next]!;
                  setSectionFilter(nextKey);
                  const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                  tabs[next]?.focus();
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={sectionFilter === 'all'}
                  tabIndex={sectionFilter === 'all' ? 0 : -1}
                  data-subj-tab="all"
                  onClick={() => setSectionFilter('all')}
                  className={
                    sectionFilter === 'all'
                      ? 'subj-tab-btn rounded-xl bg-[var(--site-navy)] px-3.5 py-2 text-xs font-bold text-white shadow-sm'
                      : 'subj-tab-btn rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900'
                  }
                >
                  {hi ? `सभी अनुभाग (${totalQs} प्रश्न)` : `All Sections (${totalQs} Qs)`}
                </button>
                {breakdownRows.map((row) => (
                  <button
                    key={row.code}
                    type="button"
                    role="tab"
                    aria-selected={sectionFilter === row.code}
                    tabIndex={sectionFilter === row.code ? 0 : -1}
                    data-subj-tab={row.code}
                    onClick={() => setSectionFilter(row.code)}
                    className={
                      sectionFilter === row.code
                        ? 'subj-tab-btn rounded-xl bg-[var(--site-navy)] px-3.5 py-2 text-xs font-bold text-white shadow-sm'
                        : 'subj-tab-btn rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900'
                    }
                  >
                    {row.name} ({row.qs})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="chap-search"
                  type="text"
                  aria-label={hi ? 'अनुभाग या पाठ्यक्रम विषय खोजें' : 'Search section or syllabus topic'}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={hi ? 'अनुभाग या विषय खोजें...' : 'Search section or syllabus topic...'}
                  className="w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-amber-500 focus:bg-white"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    data-chip="all"
                    aria-pressed={chipFilter === 'all'}
                    onClick={() => setChipFilter('all')}
                    className={
                      chipFilter === 'all'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    {hi ? 'सभी' : 'All'}
                  </button>
                  <button
                    type="button"
                    data-chip="high"
                    aria-pressed={chipFilter === 'high'}
                    onClick={() => setChipFilter('high')}
                    className={
                      chipFilter === 'high'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    {hi ? 'अधिक वेटेज' : 'High Weightage'}
                  </button>
                  <button
                    type="button"
                    data-chip="multi"
                    aria-pressed={chipFilter === 'multi'}
                    onClick={() => setChipFilter('multi')}
                    className={
                      chipFilter === 'multi'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    {hi ? 'बहु-विषय' : 'Multi-Topic'}
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="mt-5 hidden md:block overflow-x-auto">
              <table className="site-table w-full text-left text-xs">
                <thead className="border-y border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3 font-bold">{hi ? 'अनुभाग और भाग' : 'Section & Part'}</th>
                    <th className="px-3 py-3 font-bold">{hi ? 'प्रश्न' : 'Qs Taken'}</th>
                    <th className="px-3 py-3 font-bold">{hi ? 'प्रश्न क्र.' : 'Q. Nos'}</th>
                    <th className="px-3 py-3 font-bold">{hi ? 'अधिकतम अंक' : 'Max Marks'}</th>
                    <th className="px-3 py-3 font-bold">{hi ? 'आदर्श समय' : 'Ideal Time'}</th>
                    <th className="px-3 py-3 font-bold">{hi ? 'वेटेज' : 'Weightage'}</th>
                    <th className="px-3 py-3 font-bold text-right">{hi ? 'विवरण' : 'Details'}</th>
                  </tr>
                </thead>
                <tbody id="chapter-tbody" className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        {hi ? 'आपके फ़िल्टर से कोई अनुभाग मेल नहीं खाता।' : 'No sections match your filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isOpen = expandedCode === row.code;
                      const barPct = Math.min(100, Math.round((row.qs / maxQsPerRow) * 100));
                      return (
                        <tr
                          key={row.code}
                          className="transition hover:bg-slate-50/90"
                        >
                          <td className="px-3 py-3">
                            <div className="font-bold text-slate-900">
                              {hi ? `भाग ${row.code}. ${row.name}` : `Part ${row.code}. ${row.name}`}
                            </div>
                            <span
                              className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${subjectBadgeClass(row.subjectKey)}`}
                            >
                              {subjectBadgeLabel(row.subjectKey, lang)}
                            </span>
                            {isOpen && (
                              <div
                                id={`section-topics-${row.code}`}
                                className="mt-2.5 flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center"
                              >
                                <div className="text-xs text-slate-800">
                                  <strong className="text-[var(--site-navy)]">
                                    {hi ? 'पाठ्यक्रम विषय: ' : 'Syllabus Topics: '}
                                  </strong>
                                  <span lang={hi && !hasDevanagari(row.topics) ? 'en' : undefined}>
                                    {row.topics}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={isLaunching}
                                  aria-busy={isLaunching}
                                  onClick={() => onLaunchCbt(row.firstQuestionIndex)}
                                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--site-navy)] px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 hover:text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-75"
                                >
                                  {isLaunching ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                      <span>{copy.startingCbt}</span>
                                    </>
                                  ) : (
                                    hi ? `प्रश्न ${row.firstQuestionIndex + 1} से शुरू करें →` : `Start at Q${row.firstQuestionIndex + 1} →`
                                  )}
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 tabular">
                            <div className="font-extrabold text-slate-900">
                              {hi ? `${row.qs} प्रश्न` : `${row.qs} Q${row.qs === 1 ? '' : 's'}`}
                            </div>
                            <div className="mt-1 h-1.5 w-16 rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-amber-500"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-[11px] font-semibold text-slate-600">
                            {row.qRange}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold text-slate-800 tabular">
                            {formatMarkNumber(row.qs * test.marksCorrect)} {hi ? 'अंक' : 'M'}
                          </td>
                          <td className="px-3 py-3 font-semibold text-slate-700 tabular">
                            {row.idealMin} {hi ? 'मिनट' : 'min'}
                          </td>
                          <td className="px-3 py-3">
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              {row.pct}%
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-controls={`section-topics-${row.code}`}
                              onClick={() => setExpandedCode(isOpen ? null : row.code)}
                              className="inline-flex items-center rounded-lg px-2 py-1 font-bold text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                            >
                              {isOpen ? (hi ? 'छिपाएँ ▲' : 'Hide ▲') : (hi ? 'विषय ▼' : 'Topics ▼')}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot
                  id="chapter-tfoot"
                  className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900 tabular"
                >
                  <tr>
                    <td className="px-3 py-3">
                      {hi ? `फ़िल्टर किए गए अनुभाग: ${filteredRows.length} / ${breakdownRows.length}` : `Filtered Sections: ${filteredRows.length} / ${breakdownRows.length}`}
                    </td>
                    <td className="px-3 py-3 text-[var(--site-navy)]">{filteredTotalQs} {hi ? 'प्रश्न' : 'Qs'}</td>
                    <td className="px-3 py-3">—</td>
                    <td className="px-3 py-3">
                      {formatMarkNumber(filteredTotalQs * test.marksCorrect)} {hi ? 'अंक' : 'M'}
                    </td>
                    <td className="px-3 py-3">{filteredTotalMin} {hi ? 'मिनट' : 'min'}</td>
                    <td colSpan={2} className="px-3 py-3 text-right text-emerald-700">
                      {hi ? '100% सत्यापित ब्लूप्रिंट' : '100% Blueprint Verified'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Cards */}
            <div id="chapter-mobile-cards" className="mt-4 space-y-3 md:hidden">
              {filteredRows.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                  {hi ? 'आपके फ़िल्टर से कोई अनुभाग मेल नहीं खाता।' : 'No sections match your filter.'}
                </div>
              ) : (
                filteredRows.map((row) => (
                  <div
                    key={row.code}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${subjectBadgeClass(row.subjectKey)}`}
                        >
                          {subjectBadgeLabel(row.subjectKey, lang)}
                        </span>
                        <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                          {hi ? `भाग ${row.code}. ${row.name}` : `Part ${row.code}. ${row.name}`}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[var(--site-navy)] px-2.5 py-1 text-xs font-extrabold text-amber-300 tabular">
                        {row.qs} {hi ? 'प्रश्न' : 'Qs'}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] tabular">
                      <span className="font-mono text-slate-500">{row.qRange}</span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                        {formatMarkNumber(row.qs * test.marksCorrect)} {hi ? 'अंक' : 'M'}
                      </span>
                      <span className="text-slate-600 font-semibold">⏱ {row.idealMin}{hi ? 'मि' : 'm'}</span>
                    </div>
                    <div className="mt-2.5 border-t border-slate-200 pt-2 text-xs text-slate-700">
                      <strong>{hi ? 'पाठ्यक्रम विषय:' : 'Syllabus Topics:'}</strong> {row.topics}
                    </div>
                    <button
                      type="button"
                      disabled={isLaunching}
                      aria-busy={isLaunching}
                      onClick={() => onLaunchCbt(row.firstQuestionIndex)}
                      className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--site-navy)] py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-75"
                    >
                      {isLaunching ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          <span>{copy.startingCbt}</span>
                        </>
                      ) : (
                        hi ? `प्रश्न ${row.firstQuestionIndex + 1} से शुरू करें →` : `Start at Q${row.firstQuestionIndex + 1} in CBT →`
                      )}
                    </button>
                  </div>
                ))
              )}
            </div>
            <div
              id="chapter-mobile-totals"
              className="mt-4 rounded-2xl bg-[var(--site-navy)] p-4 text-xs text-white md:hidden tabular"
            >
              <div className="flex justify-between font-bold">
                <span>{hi ? `फ़िल्टर: ${filteredRows.length} अनुभाग` : `Filtered: ${filteredRows.length} Sections`}</span>
                <span className="text-amber-300">
                  {filteredTotalQs} {hi ? 'प्रश्न' : 'Qs'} • {filteredTotalMin} {hi ? 'मिनट' : 'min'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. OFFICIAL INSTRUCTIONS & SCORING STRATEGY PANEL */}
        <section
          id="instructions"
          className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 scroll-mt-24"
        >
          <div className="site-card p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  {hi ? 'CBT परीक्षा नियम' : 'CBT Exam Rules'}
                </span>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                  {hi ? 'परीक्षा निर्देश एवं अंकन रणनीति' : 'CBT Instructions & Scoring Strategy'}
                </h2>
              </div>
              <button
                type="button"
                data-launch-cbt
                disabled={isLaunching}
                aria-busy={isLaunching}
                onClick={() => onLaunchCbt()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--site-navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-500 hover:text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-75"
              >
                {isLaunching ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>{copy.startingCbt}</span>
                  </>
                ) : (
                  hi ? 'CBT इंटरफ़ेस शुरू करें →' : 'Launch CBT Interface →'
                )}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs leading-relaxed text-slate-600">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  {hi ? '1. अंकन एवं नकारात्मक अंकन' : '1. Marking & Penalty'}
                </div>
                <p className="mt-1.5">
                  {hi ? (
                    <>
                      प्रत्येक सही उत्तर के लिए <strong>+{mcLabel} अंक</strong>, प्रत्येक गलत उत्तर पर{' '}
                      <strong>-{mwLabel} अंक</strong> की कटौती और अनुत्तरित प्रश्नों पर{' '}
                      <strong>0 अंक</strong>।
                    </>
                  ) : (
                    <>
                      <strong>+{mcLabel} mark</strong> for every correct answer,{' '}
                      <strong>-{mwLabel} mark</strong> deducted for each wrong answer, and{' '}
                      <strong>0 marks</strong> for unattempted questions.
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  {hi ? '2. समय अवधि और मुक्त नेविगेशन' : '2. Duration & Free Navigation'}
                </div>
                <p className="mt-1.5">
                  {hi ? (
                    <>
                      कुल अवधि <strong>{durationMin} मिनट</strong> है। इसमें{' '}
                      <strong>कोई अनुभाग समय सीमा नहीं</strong> है—आप परीक्षा के दौरान किसी भी समय सभी अनुभागों के बीच स्वतंत्र रूप से जा सकते हैं।
                    </>
                  ) : (
                    <>
                      Total duration is <strong>{durationMin} minutes</strong>. There is{' '}
                      <strong>no sectional timer</strong>—switch freely between all sections at any
                      point during the exam.
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  {hi ? '3. ऑटो-सेव एवं समीक्षा नियम' : '3. Auto-Save & Review Rules'}
                </div>
                <p className="mt-1.5">
                  {hi ? (
                    <>
                      प्रत्येक क्लिक पर उत्तर आपके डिवाइस पर अपने आप सहेजे जाते हैं।{' '}
                      <strong>उत्तर दिया और समीक्षा के लिए चिह्नित</strong> प्रश्नों को अंतिम स्कोर में जोड़ा जाता है।
                    </>
                  ) : (
                    <>
                      Responses save locally on every click. Questions marked as{' '}
                      <strong>Answered &amp; Marked for Review</strong> are included in your final score.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. SEO FAQ ACCORDION */}
        <section id="faqs" className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-24">
          <div className="text-center">
            <span className="rounded-full bg-slate-200/70 px-3 py-1 text-xs font-bold text-slate-700">
              {hi ? 'त्वरित उत्तर' : 'Quick Answers'}
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {hi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'Frequently Asked Questions'}
            </h2>
          </div>
          <div id="faq-container" className="mt-7 space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden site-card shadow-sm"
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-bold text-slate-900"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                  >
                    <span>{faq.q}</span>
                    <span className="font-mono text-lg text-slate-500">{isOpen ? '−' : '+'}</span>
                  </button>
                  <div
                    className={`${isOpen ? '' : 'hidden '}px-5 pb-4 text-xs sm:text-sm leading-relaxed text-slate-600`}
                  >
                    {faq.a}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <SiteFooter lang={lang} />

      {/* Sticky Mobile Bottom CTA Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-md md:hidden">
        <button
          type="button"
          data-launch-cbt
          disabled={isLaunching}
          aria-busy={isLaunching}
          onClick={() => onLaunchCbt()}
          className="site-header-cta flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-75"
        >
          {isLaunching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <span>{copy.startingCbt}</span>
            </>
          ) : (
            <>
              <span>{hasInProgressAttempt ? copy.resumeCbt : `${copy.startFreeCbt} (${totalQs} ${copy.questionCount})`}</span>
              <span aria-hidden="true">→</span>
            </>
          )}
        </button>
      </div>

      {/* MODAL: BLUEPRINT JSON VIEWER */}
      {showBlueprintJson ? (
        <dialog
          id="json-modal"
          ref={jsonDialogRef}
          onClose={() => setJsonModalOpen(false)}
          onCancel={() => setJsonModalOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setJsonModalOpen(false);
          }}
          className="fixed inset-0 m-0 h-dvh w-screen max-w-none max-h-none z-50 hidden open:flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          aria-modal="true"
          aria-label="Test Blueprint JSON"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden site-card shadow-2xl fade-in">
            <div className="flex items-center justify-between bg-[var(--site-navy)] px-5 py-3.5 text-white">
              <div className="font-display text-sm font-bold">
                OpenMockTest Blueprint JSON ({breakdownRows.length} Sections • {totalQs} Qs)
              </div>
              <div className="flex items-center gap-2">
                <button
                  id="copy-json-btn"
                  type="button"
                  onClick={copyBlueprintJson}
                  className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {copiedJson ? 'Copied!' : 'Copy JSON'}
                </button>
                <button
                  id="close-json-btn"
                  type="button"
                  aria-label="Close Blueprint JSON"
                  onClick={() => setJsonModalOpen(false)}
                  className="rounded-lg border border-white/20 px-2.5 py-1 text-xs font-bold hover:bg-white/10"
                >
                  ✕
                </button>
              </div>
            </div>
            <pre
              id="json-code-box"
              className="flex-1 overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-emerald-300 thin-scroll"
            >
              {blueprintJson}
            </pre>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
