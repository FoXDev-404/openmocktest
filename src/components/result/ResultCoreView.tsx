'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { GuestSyncBanner } from '@/components/result/GuestSyncBanner';
import { ResultAdSlot } from '@/components/result/ResultAdSlot';
import { ROUTES, examHubPath, resultPath, testPath } from '@/config/routes';
import { SITE_URL } from '@/config/site';
import { SOCIAL_LINKS } from '@/config/social';
import { formatMarkNumber } from '@/lib/cbt';
import { scoreBand } from '@/lib/grading';
import { t } from '@/lib/i18n';
import { buildUtm } from '@/lib/utm';
import type { UnsyncedAttempt } from '@/store/useCbtStore';
import type { ExamPatternSection, GradeResponse, Lang, PartDChoice, ResultPreviews, TestSummary } from '@/types/domain';

import { ChapterTable } from './ChapterTable';
import { ResultDiagnostics } from './ResultDiagnostics';
import { QuestionReview } from './QuestionReview';
import { ScorecardStudio, type StudioActions } from './ScorecardStudio';

export type ResultSource = 'local' | 'cloud' | 'fixture';

type ResultCoreViewProps = {
  test: TestSummary;
  result: GradeResponse;
  sections: ExamPatternSection[];
  previews?: ResultPreviews;
  resultSource: ResultSource;
  submittedAt: string | null;
  lang: Lang;
  hasPartDVariants: boolean;
  partDBusy: boolean;
  userName: string | null;
  isAuthenticated: boolean;
  authLoaded: boolean;
  unsynced: UnsyncedAttempt | null;
  onLanguageChange: (lang: Lang) => void;
  onPartDChange: (choice: PartDChoice) => void;
  onUnsyncedSynced: (attemptId: string) => void;
};

const SCORE_RING_CIRCUMFERENCE = 2 * Math.PI * 28;

function formatDurationMinutesSeconds(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
}

function formatIstTimestamp(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date)} IST`;
}

/**
 * Core scorecard shell ported from the top half of design/result.html:
 * ResultHeader, breadcrumb/print strip, hero + actions, 5 KPI cards,
 * GuestSyncBanner, social loop + UTM inspector, AdSense Slot #1, and footer.
 */
export function ResultCoreView({
  test,
  sections,
  previews,
  result,
  resultSource,
  submittedAt,
  lang,
  hasPartDVariants,
  partDBusy,
  userName,
  isAuthenticated,
  authLoaded,
  unsynced,
  onLanguageChange,
  onPartDChange,
  onUnsyncedSynced,
}: ResultCoreViewProps) {
  const studio = useRef<StudioActions>(null);
  const analysis = {lang,test,result,sections,previews};
  const [utmOpen, setUtmOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function showToast(message: string) {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 2800);
  }

  async function copyText(text: string, toastText: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(toastText);
    } catch {
      showToast(lang === 'hi' ? 'क्लिपबोर्ड उपलब्ध नहीं है' : 'Clipboard copy unavailable');
    }
  }

  const totalMarks = result.totalMarks > 0 ? result.totalMarks : test.totalMarks;
  const totalQuestions =
    result.correct + result.wrong + result.unattempted || test.totalQuestions;
  const durationMinutes = Math.max(1, Math.round(test.durationSec / 60));
  const negativeMarks = Number((result.wrong * test.marksWrong).toFixed(2)) || 0;
  const scorePct =
    totalMarks > 0 ? Math.max(0, Math.min(100, (result.score / totalMarks) * 100)) : 0;
  const dashOffset = (
    SCORE_RING_CIRCUMFERENCE -
    (scorePct / 100) * SCORE_RING_CIRCUMFERENCE
  ).toFixed(2);
  const band = scoreBand(result.score, totalMarks);
  const ringStroke =
    band === 'high' ? '#10B981' : band === 'mid' ? '#1D4ED8' : '#E11D48';

  const accStatusKey: 'statusStrong' | 'statusAverage' | 'statusWeak' =
    result.accuracy >= 80
      ? 'statusStrong'
      : result.accuracy >= 65
        ? 'statusAverage'
        : 'statusWeak';
  const accTagClass =
    result.accuracy >= 80
      ? 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200'
      : result.accuracy >= 65
        ? 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200'
        : 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200';
  const accBarClass =
    result.accuracy >= 80
      ? 'h-full bg-[#10B981] rounded-full bar-transition'
      : result.accuracy >= 65
        ? 'h-full bg-[#F59E0B] rounded-full bar-transition'
        : 'h-full bg-rose-600 rounded-full bar-transition';

  const avgSec =
    result.attempted > 0 ? (result.timeTakenSec / result.attempted).toFixed(1) : '0.0';
  const timeBarPct = Math.min(
    100,
    (result.timeTakenSec / Math.max(1, test.durationSec)) * 100,
  ).toFixed(1);

  const hasCutoff = result.cutoff?.UR != null || result.cutoff?.ur != null;
  const urBenchmark =
    result.cutoff?.UR ?? result.cutoff?.ur ?? Math.round(totalMarks * 0.4);
  const cutoffMargin = result.score - urBenchmark;
  const markerPct =
    totalMarks > 0 ? Math.min(100, (urBenchmark / totalMarks) * 100).toFixed(1) : '40.0';
  const cutoffFillClass =
    cutoffMargin >= 0
      ? 'h-full bg-[#10B981] rounded-full bar-transition'
      : band === 'mid'
        ? 'h-full bg-[#F59E0B] rounded-full bar-transition'
        : 'h-full bg-rose-600 rounded-full bar-transition';

  const canonicalTestPath = testPath({
    examSlug: test.examSlug,
    slug: test.slug,
    kind: test.kind,
    setSlug: test.setSlug,
  });
  const canonicalTestFullUrl = `${SITE_URL}${canonicalTestPath}`;
  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(resultPath(test.slug))}`;

  const examName = lang === 'hi' ? test.examNameHi : test.examNameEn;
  const testTitle = lang === 'hi' ? test.titleHi : test.titleEn;
  const titleAlreadyPrefixed =
    testTitle.toLowerCase().startsWith(examName.toLowerCase()) ||
    testTitle.toLowerCase().startsWith(test.examNameEn.toLowerCase()) ||
    (lang === 'hi' && testTitle.startsWith('आरआरबी एनटीपीसी'));
  const heroTitleBase = titleAlreadyPrefixed ? testTitle : `${examName} — ${testTitle}`;
  const heroTitleText =
    lang === 'hi'
      ? `${heroTitleBase}: परिणाम एवं अध्याय-वार स्कोरकार्ड`
      : `${heroTitleBase}: Result & Chapter-Wise Scorecard`;
  const isFixtureSample = test.slug === 'ssc-gd-full-practice-set-1';
  const showUtmInspector = process.env.NEXT_PUBLIC_ENABLE_UTM_INSPECTOR === '1';

  const ytBaseUrl = test.youtubeUrl ?? SOCIAL_LINKS.youtube;
  const scoreBandYtHref = useMemo(
    () =>
      buildUtm(ytBaseUrl, {
        source: 'openmocktest',
        medium: 'hero_score_band',
        campaign: test.slug,
        content: band,
      }),
    [ytBaseUrl, test.slug, band],
  );
  const scoreBandYtLabel =
    band === 'low'
      ? lang === 'hi'
        ? 'फाउंडेशन फिक्स: स्कोर सुधार रोडमैप (YouTube)'
        : 'Foundation Fix: Score Improvement Roadmap (YouTube)'
      : band === 'mid'
        ? lang === 'hi'
          ? 'नेगेटिव मार्किंग घटाएँ और कटऑफ पार करें (YouTube)'
          : 'Cut Negative Marking & Cross Cutoff (YouTube)'
        : lang === 'hi'
          ? 'फाइनल मेरिट स्पीड पॉलिश रणनीति (YouTube)'
          : 'Final Merit Speed Polish Strategy (YouTube)';

  const waChallengeShareUrl = buildUtm(canonicalTestFullUrl, {
    source: 'whatsapp',
    medium: 'score_share',
    campaign: test.slug,
  });
  const shareTitleEn = test.titleEn.toLowerCase().startsWith(test.examNameEn.toLowerCase())
    ? test.titleEn
    : `${test.examNameEn} ${test.titleEn}`;
  const waMsg = `I just scored ${result.score.toFixed(2)}/${formatMarkNumber(totalMarks)} (${result.accuracy.toFixed(1)}% Accuracy) in ${shareTitleEn} on OpenMockTest.com! Can you beat my score? Attempt 100% Free (Zero Login): ${waChallengeShareUrl}`;
  const waChallengeHref = `https://wa.me/?text=${encodeURIComponent(waMsg)}`;

  const fbCompareHref = buildUtm(SOCIAL_LINKS.facebook, {
    source: 'openmocktest',
    medium: 'result_loop',
    campaign: test.slug,
  });
  const tgPdfHref = buildUtm(SOCIAL_LINKS.telegram, {
    source: 'openmocktest',
    medium: 'result_loop',
    campaign: test.slug,
  });
  const ytFullHref = buildUtm(ytBaseUrl, {
    source: 'openmocktest',
    medium: 'result_loop',
    campaign: test.slug,
  });
  const waChannelHref = buildUtm(SOCIAL_LINKS.whatsapp, {
    source: 'openmocktest',
    medium: 'result_pill',
    campaign: test.slug,
  });
  const igReelsHref = buildUtm(SOCIAL_LINKS.instagram, {
    source: 'openmocktest',
    medium: 'result_pill',
    campaign: test.slug,
  });

  const utmInspectorItems = useMemo(
    () => [
      {
        label: 'Telegram Inbound',
        url: buildUtm(canonicalTestFullUrl, {
          source: 'telegram',
          medium: 'channel_post',
          campaign: test.slug,
        }),
      },
      {
        label: 'WhatsApp Share',
        url: waChallengeShareUrl,
      },
      {
        label: 'Facebook First Comment',
        url: buildUtm(canonicalTestFullUrl, {
          source: 'facebook',
          medium: 'group_comment',
          campaign: test.slug,
        }),
      },
      {
        label: 'YouTube Pinned Comment',
        url: buildUtm(canonicalTestFullUrl, {
          source: 'youtube',
          medium: 'pinned_comment',
          campaign: test.slug,
        }),
      },
    ],
    [canonicalTestFullUrl, test.slug, waChallengeShareUrl],
  );

  const formattedTime = formatIstTimestamp(submittedAt);
  const fbCaption = `${shareTitleEn} Score: ${result.score.toFixed(2)}/${formatMarkNumber(totalMarks)} | Accuracy: ${result.accuracy.toFixed(1)}% | Tried free (Zero-OTP) on OpenMockTest.com: ${canonicalTestFullUrl}`;

  const languageBadgeText =
    test.language === 'en'
      ? lang === 'hi'
        ? 'इंटरफ़ेस: EN / हिंदी • पेपर: English'
        : 'Interface: EN / हिंदी • Paper: English'
      : test.language === 'hi'
        ? lang === 'hi'
          ? 'इंटरफ़ेस: EN / हिंदी • पेपर: हिंदी'
          : 'Interface: EN / हिंदी • Paper: Hindi'
        : t(lang, 'badgeBilingual');

  return (
    <div lang={lang} className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
      <ResultHeader
        lang={lang}
        onLanguageChange={onLanguageChange}
        signInHref={signInHref}
        userName={userName}
        activeNavHref={
          test.kind.startsWith('pyq') ? ROUTES.previousYearQuestionPapers : ROUTES.mockTests
        }
      />

      {/* Breadcrumb + Print Utility Strip */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <nav
            className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500"
            aria-label="Breadcrumb"
          >
            <Link
              href={ROUTES.home}
              className="hover:text-[var(--site-brand)] transition-colors"
              data-i18n="bcHome"
            >
              {t(lang, 'bcHome')}
            </Link>
            <span className="text-slate-300">/</span>
            <Link
              href={examHubPath(test.examSlug)}
              prefetch={false}
              className="hover:text-[var(--site-brand)] transition-colors"
              data-i18n="bcSscGd"
            >
              {examName}
            </Link>
            <span className="text-slate-300">/</span>
            <Link
              href={canonicalTestPath}
              prefetch={false}
              className="hover:text-[var(--site-brand)] transition-colors"
              data-i18n="bcSet1"
            >
              {testTitle}
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-[var(--site-navy)]" data-i18n="bcResult">
              {t(lang, 'bcResult')}
            </span>
          </nav>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <svg
              className="w-3.5 h-3.5 text-[var(--site-brand)]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z"
              />
            </svg>
            <span data-i18n="btnPrint">{t(lang, 'btnPrint')}</span>
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <GuestSyncBanner
          testSlug={test.slug}
          lang={lang}
          isAuthenticated={isAuthenticated}
          authLoaded={authLoaded}
          unsynced={unsynced}
          onSynced={onUnsyncedSynced}
          onToast={showToast}
        />

        {/* 2. SCORECARD HERO, LIVE CONTROLS & 5 KPIs */}
        <section className="site-card overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#0F2544] via-[#1D4ED8] to-[#F59E0B]" />

          <div className="p-5 sm:p-6 lg:p-7 border-b border-slate-200 bg-gradient-to-br from-white via-blue-50/30 to-slate-50">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--site-navy)] text-white">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    <span data-i18n="badgeFree">{t(lang, 'badgeFree')}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                    data-i18n="badgeBilingual"
                  >
                    {languageBadgeText}
                  </span>
                  <span
                    id="localstorage-pill"
                    className={`${
                      resultSource === 'fixture' ? 'hidden ' : ''
                    }inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200`}
                  >
                    {resultSource === 'cloud'
                      ? lang === 'hi'
                        ? 'खाते में सहेजा गया प्रयास'
                        : 'Saved Account Attempt'
                      : lang === 'hi'
                        ? 'सहेजे गए प्रयास से लोड'
                        : 'Loaded from saved attempt'}
                  </span>
                </div>

                <h1
                  className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-[var(--site-navy)]"
                  data-i18n="heroTitle"
                >
                  {heroTitleText}
                </h1>

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                  <span className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200">
                    <span className="text-emerald-700 font-bold" data-i18n="schemeRight">
                      {`+${formatMarkNumber(test.marksCorrect)} ${lang === 'hi' ? 'सही' : 'Right'}`}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-rose-700 font-bold" data-i18n="schemeWrong">
                      {`-${formatMarkNumber(test.marksWrong)} ${lang === 'hi' ? 'गलत' : 'Wrong'}`}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span data-i18n="schemeQs">
                      {`${totalQuestions} ${lang === 'hi' ? 'प्रश्न' : 'Qs'}`}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span data-i18n="schemeMarks">
                      {`${formatMarkNumber(totalMarks)} ${lang === 'hi' ? 'अंक' : 'Marks'}`}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span data-i18n="schemeMins">
                      {`${durationMinutes} ${lang === 'hi' ? 'मिनट' : 'Mins'}`}
                    </span>
                  </span>
                  <span id="attempt-timestamp" className="text-slate-500">
                    {formattedTime}
                  </span>
                </div>
              </div>

              {/* Primary Hero Action Bar */}
              <div className="no-print flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <div className="inline-flex rounded-xl shadow-sm overflow-hidden border border-[var(--site-navy)]">
                  <button
                    type="button"
                    onClick={() => void studio.current?.download()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--site-navy)] hover:bg-[#16335B] text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <svg
                      className="w-4 h-4 text-[#F59E0B]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                      />
                    </svg>
                    <span data-i18n="btnDownloadPng">{t(lang, 'btnDownloadPng')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => studio.current?.open()}
                    title="Customize Name, State & Preview PNG"
                    className="px-3 py-2.5 bg-[#16335B] hover:bg-[#1E4376] text-amber-300 text-xs font-bold border-l border-white/15 transition-colors"
                    data-i18n="btnCustomizePng"
                  >
                    {t(lang, 'btnCustomizePng')}
                  </button>
                </div>

                <a
                  id="score-band-yt-cta"
                  href={scoreBandYtHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                  <span id="score-band-yt-label">{scoreBandYtLabel}</span>
                </a>
              </div>
            </div>

            {/* Control Strip: Re-Attempt / Hub Navigation + Part D Language Switcher */}
            <div className="no-print mt-5 pt-4 border-t border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={canonicalTestPath}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 max-sm:min-h-[44px] rounded-xl text-xs font-bold border transition-all bg-[var(--site-brand)] text-white border-[var(--site-brand)] shadow-sm hover:bg-blue-700"
                >
                  {lang === 'hi' ? 'टेस्ट पुनः दें' : 'Re-Attempt Test'}
                </Link>
                <Link
                  href={examHubPath(test.examSlug)}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 max-sm:min-h-[44px] rounded-xl text-xs font-semibold border transition-all bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50"
                >
                  {lang === 'hi' ? `अन्य ${examName} टेस्ट →` : `More ${examName} Tests →`}
                </Link>
                {result.wrong > 0 ? (
                  <a
                    href="#question-review-section"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 max-sm:min-h-[44px] rounded-xl text-xs font-bold border transition-all bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                  >
                    {lang === 'hi'
                      ? `${result.wrong} गलत प्रश्न समीक्षा करें ↓`
                      : `Review ${result.wrong} Incorrect ↓`}
                  </a>
                ) : null}
              </div>

              {hasPartDVariants ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-xs font-bold uppercase tracking-wider text-slate-500"
                    data-i18n="partDSwitchLabel"
                  >
                    {t(lang, 'partDSwitchLabel')}
                  </span>
                  <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      id="partd-btn-hindi"
                      disabled={partDBusy}
                      onClick={() => onPartDChange('hindi')}
                      className={`px-3 py-1.5 max-sm:min-h-[44px] rounded-lg text-xs font-bold transition-all ${
                        (result.partD ?? 'hindi') === 'hindi'
                          ? 'bg-[var(--site-navy)] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      data-i18n="partDHindiBtn"
                    >
                      {t(lang, 'partDHindiBtn')}
                    </button>
                    <button
                      type="button"
                      id="partd-btn-english"
                      disabled={partDBusy}
                      onClick={() => onPartDChange('english')}
                      className={`px-3 py-1.5 max-sm:min-h-[44px] rounded-lg text-xs font-bold transition-all ${
                        result.partD === 'english'
                          ? 'bg-[var(--site-navy)] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      data-i18n="partDEnglishBtn"
                    >
                      {t(lang, 'partDEnglishBtn')}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* 5 KPI Scorecard Grid */}
          <div className="p-5 sm:p-6 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* KPI 1: Total Score Ring */}
              <div className="print-break-avoid p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-3.5">
                <div className="relative w-16 h-16 shrink-0">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
                    <circle
                      cx="34"
                      cy="34"
                      r="28"
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="6"
                    />
                    <circle
                      id="kpi-score-ring"
                      cx="34"
                      cy="34"
                      r="28"
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={SCORE_RING_CIRCUMFERENCE.toFixed(2)}
                      strokeDashoffset={dashOffset}
                      className="score-ring-progress"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span
                      id="kpi-score-pct"
                      className="text-xs font-extrabold text-[var(--site-navy)]"
                    >
                      {`${scorePct.toFixed(1)}%`}
                    </span>
                  </div>
                </div>
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    data-i18n="kpiTotalScore"
                  >
                    {t(lang, 'kpiTotalScore')}
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-[var(--site-navy)] tabular-nums">
                    <span id="kpi-score-val">{result.score.toFixed(2)}</span>
                    <span className="text-xs font-semibold text-slate-600">
                      {` / ${formatMarkNumber(totalMarks)}`}
                    </span>
                  </p>
                  <p
                    id="kpi-negative-note"
                    className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
                      negativeMarks === 0 ? 'text-slate-600' : 'text-rose-600'
                    }`}
                  >
                    {negativeMarks === 0
                      ? `0.00 ${lang === 'hi' ? 'नेगेटिव' : 'negative'}`
                      : `-${negativeMarks.toFixed(2)} ${lang === 'hi' ? 'नेगेटिव' : 'negative'}`}
                  </p>
                </div>
              </div>

              {/* KPI 2: Accuracy % */}
              <div className="print-break-avoid p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    data-i18n="kpiAccuracy"
                  >
                    {t(lang, 'kpiAccuracy')}
                  </p>
                  <span id="kpi-acc-tag" className={accTagClass}>
                    {t(lang, accStatusKey)}
                  </span>
                </div>
                <div className="my-1.5">
                  <p
                    id="kpi-acc-val"
                    className="text-2xl font-extrabold text-[var(--site-navy)] tabular-nums"
                  >
                    {`${result.accuracy.toFixed(2)}%`}
                  </p>
                  <p id="kpi-acc-sub" className="text-[11px] text-slate-500 font-medium tabular-nums">
                    {lang === 'hi'
                      ? `${result.correct} सही / ${result.attempted} प्रयास`
                      : `${result.correct} Right / ${result.attempted} Attempted`}
                  </p>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    id="kpi-acc-bar"
                    className={accBarClass}
                    style={{ width: `${Math.min(100, result.accuracy).toFixed(2)}%` }}
                  />
                </div>
              </div>

              {/* KPI 3: Attempt Breakdown */}
              <div className="print-break-avoid p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    data-i18n="kpiAttempts"
                  >
                    {t(lang, 'kpiAttempts')}
                  </p>
                  <span className="text-xs font-extrabold text-[var(--site-navy)] tabular-nums">
                    <span id="kpi-att-val">{result.attempted}</span>
                    {`/${totalQuestions}`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  <div className="px-2 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                    <span
                      id="kpi-right-val"
                      className="block text-base font-extrabold text-emerald-700 tabular-nums"
                    >
                      {result.correct}
                    </span>
                    <span
                      className="block text-[10px] font-bold text-emerald-600"
                      data-i18n="lblRight"
                    >
                      {t(lang, 'lblRight')}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-center">
                    <span
                      id="kpi-wrong-val"
                      className="block text-base font-extrabold text-rose-700 tabular-nums"
                    >
                      {result.wrong}
                    </span>
                    <span
                      className="block text-[10px] font-bold text-rose-600"
                      data-i18n="lblWrong"
                    >
                      {t(lang, 'lblWrong')}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-center">
                    <span
                      id="kpi-skip-val"
                      className="block text-base font-extrabold text-slate-700 tabular-nums"
                    >
                      {result.unattempted}
                    </span>
                    <span
                      className="block text-[10px] font-bold text-slate-700"
                      data-i18n="lblSkipped"
                    >
                      {t(lang, 'lblSkipped')}
                    </span>
                  </div>
                </div>
              </div>

              {/* KPI 4: Time Taken */}
              <div className="print-break-avoid p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    data-i18n="kpiTime"
                  >
                    {t(lang, 'kpiTime')}
                  </p>
                  <svg
                    className="w-4 h-4 text-[var(--site-brand)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div className="my-1.5">
                  <p className="text-xl font-extrabold text-[var(--site-navy)] tabular-nums">
                    <span id="kpi-time-val">
                      {formatDurationMinutesSeconds(result.timeTakenSec)}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {` / ${durationMinutes}m`}
                    </span>
                  </p>
                  <p
                    id="kpi-avg-sec"
                    className="text-[11px] font-medium text-slate-600 tabular-nums"
                  >
                    {lang === 'hi'
                      ? `औसत ${avgSec} सेकंड / प्रश्न`
                      : `Avg ${avgSec}s / attempted Q`}
                  </p>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    id="kpi-time-bar"
                    className="h-full bg-[var(--site-brand)] rounded-full bar-transition"
                    style={{ width: `${timeBarPct}%` }}
                  />
                </div>
              </div>

              {/* KPI 5: UR Cutoff / Qualifying Meter */}
              <div className="print-break-avoid p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between sm:col-span-2 lg:col-span-1">
                <div className="flex items-center justify-between gap-1">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-600"
                    data-i18n={hasCutoff ? 'kpiCutoff' : undefined}
                  >
                    {hasCutoff
                      ? t(lang, 'kpiCutoff')
                      : lang === 'hi'
                        ? 'न्यूनतम अर्हता मीटर'
                        : 'Qualifying Meter'}
                  </p>
                  {result.percentile !== null ? (
                    <span
                      id="kpi-percentile"
                      className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-[var(--site-brand)] border border-blue-200 tabular-nums"
                    >
                      {`${result.percentile.toFixed(1)}%ile`}
                    </span>
                  ) : null}
                </div>
                <div className="my-1.5">
                  <p
                    id="kpi-cutoff-badge"
                    className={`text-xs font-bold leading-snug ${
                      cutoffMargin >= 0 ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                  >
                    {hasCutoff
                      ? cutoffMargin >= 0
                        ? lang === 'hi'
                          ? `UR बेंचमार्क (${formatMarkNumber(urBenchmark)}+) से ऊपर!`
                          : `Above UR Benchmark (${formatMarkNumber(urBenchmark)}+)`
                        : lang === 'hi'
                          ? `UR बेंचमार्क (${formatMarkNumber(urBenchmark)}) से ${Math.abs(cutoffMargin).toFixed(2)} अंक कम`
                          : `${Math.abs(cutoffMargin).toFixed(2)} marks shy of UR Benchmark (${formatMarkNumber(urBenchmark)})`
                      : cutoffMargin >= 0
                        ? lang === 'hi'
                          ? `40% न्यूनतम अर्हता (${formatMarkNumber(urBenchmark)}/${formatMarkNumber(totalMarks)}) से ऊपर!`
                          : `Above 40% Qualifying Min (${formatMarkNumber(urBenchmark)}/${formatMarkNumber(totalMarks)})`
                        : lang === 'hi'
                          ? `40% न्यूनतम अर्हता (${formatMarkNumber(urBenchmark)}/${formatMarkNumber(totalMarks)}) से ${Math.abs(cutoffMargin).toFixed(2)} अंक कम`
                          : `${Math.abs(cutoffMargin).toFixed(2)} marks shy of 40% Min (${formatMarkNumber(urBenchmark)}/${formatMarkNumber(totalMarks)})`}
                  </p>
                  <p
                    id="kpi-cutoff-diff"
                    className="text-[11px] text-slate-600 font-medium tabular-nums"
                  >
                    {cutoffMargin >= 0
                      ? lang === 'hi'
                        ? `+${cutoffMargin.toFixed(2)} अंक बढ़त`
                        : `+${cutoffMargin.toFixed(2)} marks safe margin`
                      : lang === 'hi'
                        ? `लक्ष्य: ${urBenchmark.toFixed(2)} / ${formatMarkNumber(totalMarks)}`
                        : `Target: ${urBenchmark.toFixed(2)} / ${formatMarkNumber(totalMarks)}`}
                  </p>
                </div>
                <div className="relative pt-1">
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      id="kpi-cutoff-fill"
                      className={cutoffFillClass}
                      style={{ width: `${scorePct.toFixed(1)}%` }}
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[var(--site-navy)]"
                    style={{ left: `${markerPct}%` }}
                    title={`${hasCutoff ? 'Expected UR Cutoff Benchmark' : 'Minimum Qualifying Benchmark (40%)'}: ${formatMarkNumber(urBenchmark)}/${formatMarkNumber(totalMarks)}`}
                  />
                  <div className="flex justify-between text-[10px] font-semibold text-slate-500 mt-1 tabular-nums">
                    <span>0</span>
                    <span className="text-[var(--site-navy)] font-bold" data-i18n={hasCutoff ? 'cutoffMarkLbl' : undefined}>
                      {hasCutoff
                        ? `UR: ${formatMarkNumber(urBenchmark)}`
                        : lang === 'hi'
                          ? `अर्हता (40%): ${formatMarkNumber(urBenchmark)}`
                          : `Min (40%): ${formatMarkNumber(urBenchmark)}`}
                    </span>
                    <span>{formatMarkNumber(totalMarks)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. INTERLINKED SOCIAL LOOP BAR */}
        <section
          className="no-print site-card p-5 sm:p-6"
          aria-labelledby="social-loop-heading"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 mb-1"
                data-i18n="loopEyebrow"
              >
                {t(lang, 'loopEyebrow')}
              </span>
              <h2
                id="social-loop-heading"
                className="text-base sm:text-lg font-extrabold text-[var(--site-navy)]"
                data-i18n="loopTitle"
              >
                {isFixtureSample
                  ? t(lang, 'loopTitle')
                  : lang === 'hi'
                    ? `अध्ययन लूप जारी रखें: ${testTitle} का स्कोर शेयर करें और कटऑफ चर्चा करें`
                    : `Continue Your Study Loop: Share Score & Discuss ${examName} Cutoffs`}
              </h2>
            </div>
            {showUtmInspector ? (
              <button
                type="button"
                onClick={() => setUtmOpen((open) => !open)}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                <svg
                  className="w-3.5 h-3.5 text-[var(--site-brand)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244"
                  />
                </svg>
                <span data-i18n="btnUtmInspector">{t(lang, 'btnUtmInspector')}</span>
              </button>
            ) : null}
          </div>

          {/* 4 Primary Social Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-7 h-7 rounded-lg bg-[#1877F2] text-white flex items-center justify-center font-extrabold text-sm">
                    f
                  </span>
                  <span
                    className="text-xs font-extrabold text-[var(--site-navy)]"
                    data-i18n="fbCardTitle"
                  >
                    {t(lang, 'fbCardTitle')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed" data-i18n="fbCardDesc">
                  {isFixtureSample
                    ? t(lang, 'fbCardDesc')
                    : lang === 'hi'
                      ? `वास्तविक राज्य-वार प्रतिस्पर्धा देखने के लिए हमारे ${examName} थ्रेड में अपना स्कोर और राज्य पोस्ट करें।`
                      : `Drop your score & state in our ${examName} thread to see real category-wise competition.`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={fbCompareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 text-center px-3 py-2 max-sm:inline-flex max-sm:items-center max-sm:justify-center max-sm:min-h-[44px] rounded-lg bg-[#1877F2] hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                  data-i18n="btnFbCompare"
                >
                  {t(lang, 'btnFbCompare')}
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      fbCaption,
                      lang === 'hi' ? 'फेसबुक कैप्शन कॉपी हो गया!' : 'Facebook score caption copied!',
                    )
                  }
                  title="Copy Pre-Formatted Score Caption"
                  className="px-2.5 py-2 max-sm:min-h-[44px] rounded-lg bg-white hover:bg-blue-100 text-[#1877F2] border border-blue-200 text-xs font-bold transition-colors"
                  data-i18n="btnCopyCaption"
                >
                  {t(lang, 'btnCopyCaption')}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-7 h-7 rounded-lg bg-[#25D366] text-white flex items-center justify-center font-extrabold text-xs">
                    WA
                  </span>
                  <span
                    className="text-xs font-extrabold text-[var(--site-navy)]"
                    data-i18n="waCardTitle"
                  >
                    {t(lang, 'waCardTitle')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed" data-i18n="waCardDesc">
                  {isFixtureSample
                    ? t(lang, 'waCardDesc')
                    : lang === 'hi'
                      ? `अपने दोस्त को ${testTitle} में अपना लाइव स्कोर और सटीकता तोड़ने की चुनौती दें।`
                      : `Challenge your study partner to beat your live score & accuracy in ${examName}.`}
                </p>
              </div>
              <a
                id="wa-challenge-link"
                href={waChallengeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-center px-3 py-2 max-sm:flex max-sm:items-center max-sm:justify-center max-sm:min-h-[44px] rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                data-i18n="btnWaChallenge"
              >
                {t(lang, 'btnWaChallenge')}
              </a>
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-7 h-7 rounded-lg bg-[#229ED9] text-white flex items-center justify-center font-extrabold text-xs">
                    TG
                  </span>
                  <span
                    className="text-xs font-extrabold text-[var(--site-navy)]"
                    data-i18n="tgCardTitle"
                  >
                    {t(lang, 'tgCardTitle')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed" data-i18n="tgCardDesc">
                  {isFixtureSample
                    ? t(lang, 'tgCardDesc')
                    : lang === 'hi'
                      ? `${examName} के 1-पेज गणित सूत्र + टॉप GK नोट्स PDF डाउनलोड करें और नए सेट अलर्ट पाएँ।`
                      : `Download 1-page Quant Formula + Top GK revision PDFs and get new ${examName} alerts first.`}
                </p>
              </div>
              <a
                href={tgPdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-center px-3 py-2 max-sm:flex max-sm:items-center max-sm:justify-center max-sm:min-h-[44px] rounded-lg bg-[#0284C7] hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                data-i18n="btnTgPdf"
              >
                {isFixtureSample
                  ? t(lang, 'btnTgPdf')
                  : lang === 'hi'
                    ? 'फ्री फॉर्मूला PDF पाएँ (Telegram)'
                    : 'Get Free Formula PDFs (Telegram)'}
              </a>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-7 h-7 rounded-lg bg-[#FF0000] text-white flex items-center justify-center font-extrabold text-xs">
                    ▶
                  </span>
                  <span
                    className="text-xs font-extrabold text-[var(--site-navy)]"
                    data-i18n="ytCardTitle"
                  >
                    {t(lang, 'ytCardTitle')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed" data-i18n="ytCardDesc">
                  {isFixtureSample
                    ? t(lang, 'ytCardDesc')
                    : lang === 'hi'
                      ? test.language === null
                        ? `एग्ज़ाम-हॉल शॉर्टकट्स के साथ ${totalQuestions}-प्रश्न द्विभाषी वीडियो हल देखें।`
                        : `एग्ज़ाम-हॉल शॉर्टकट्स के साथ ${totalQuestions}-प्रश्न वीडियो हल देखें।`
                      : `Watch timestamped ${totalQuestions}-question walkthroughs and exam-hall shortcuts on YouTube.`}
                </p>
              </div>
              <a
                href={ytFullHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-center px-3 py-2 max-sm:flex max-sm:items-center max-sm:justify-center max-sm:min-h-[44px] rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                data-i18n="btnYtFull"
              >
                {isFixtureSample
                  ? t(lang, 'btnYtFull')
                  : lang === 'hi'
                    ? `संपूर्ण ${totalQuestions}-प्रश्न हल (YT)`
                    : `Watch ${totalQuestions}-Q Solutions (YT)`}
              </a>
            </div>
          </div>

          {/* Secondary Pill Row */}
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={waChannelHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 max-sm:min-h-[44px] rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span data-i18n="pillWaChannel">{t(lang, 'pillWaChannel')}</span>
              </a>
              <a
                href={igReelsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 max-sm:min-h-[44px] rounded-full bg-pink-50 hover:bg-pink-100 text-pink-800 border border-pink-200 text-xs font-bold transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-pink-600" />
                <span data-i18n="pillIgReels">{t(lang, 'pillIgReels')}</span>
              </a>
            </div>
            <span className="text-[11px] text-slate-500 font-medium" data-i18n="loopNote">
              {t(lang, 'loopNote')}
            </span>
          </div>

          {/* Collapsible UTM Link Inspector (dev / owner only) */}
          {showUtmInspector ? (
            <div
              id="utm-inspector-panel"
              className={`${
                utmOpen ? '' : 'hidden '
              }mt-4 p-4 rounded-xl bg-slate-900 text-slate-200 border border-slate-700 space-y-2.5`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  Site Owner UTM Loop Inspector (Pre-Tagged Inbound URLs)
                </span>
                <button
                  type="button"
                  onClick={() => setUtmOpen(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close ✕
                </button>
              </div>
              <div id="utm-links-list" className="space-y-2 text-xs font-mono">
                {utmInspectorItems.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-800/80 px-3 py-2 rounded-lg border border-slate-700"
                  >
                    <div className="min-w-0">
                      <span className="text-[#F59E0B] font-bold">{`${item.label}:`}</span>
                      <span className="block text-slate-300 truncate">{item.url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(item.url, `${item.label} UTM URL copied!`)}
                      className="shrink-0 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-sans font-bold"
                    >
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* 4. CLS-SAFE ADSENSE SLOT #1 */}
        <ResultAdSlot lang={lang} />
        <ChapterTable {...analysis} onToast={showToast} />
        <ResultDiagnostics {...analysis} />
        <ResultAdSlot lang={lang} slot="2222222222" label="Advertisement Slot 2" />
        <QuestionReview solutions={result.solutions} lang={lang} test={test} authenticated={isAuthenticated} onToast={showToast} />
        <ScorecardStudio {...analysis} ref={studio} authenticated={isAuthenticated} caption={fbCaption}
          copyCaption={text => copyText(text, lang === 'hi' ? 'कैप्शन कॉपी हो गया।' : 'Caption copied.')} onToast={showToast} />
      </main>

      <ResultFooter lang={lang} />

      <div
        id="toast-container"
        className="no-print fixed bottom-5 right-5 z-50 space-y-2 pointer-events-none"
        aria-live="polite"
      >
        {toastMessage ? (
          <div className="toast-animate pointer-events-auto rounded-xl bg-[var(--site-navy)] text-white px-4 py-2.5 text-xs font-bold shadow-lg border border-white/15">
            {toastMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
