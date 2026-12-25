'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { accessibilityCopy, practiceCopy as c, statusIndicatorCopy } from '@/lib/i18n';
import { LangToggle } from '@/components/LangToggle';
import { RichText } from '@/components/RichText';
import { LiveRegion } from '@/components/a11y';
import { AnswerStatusBadge, LiveStatusRegion } from '@/components/status/StatusIndicators';
import { API_ROUTES, ROUTES } from '@/config/routes';
import { SITE_URL } from '@/config/site';
import type { DailyQuizPayload, DailyQuizRecordResult, DailyQuizCheckResult, Lang } from '@/types/domain';
import { requestData, saveIfSignedIn } from './usePractice';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const INITIAL_SHARE_HREF = `https://wa.me/?text=${encodeURIComponent(
  `I just tried the Daily 3-Question Rapid Quiz (2 marks/Q) on OpenMockTest.com! Can you score 6/6? ${SITE_URL}${ROUTES.dailyQuiz}`,
)}`;

const DEFAULT_HEADLINE = 'Drill Completed!';
const DEFAULT_HEADLINE_HI = 'अभ्यास पूर्ण हुआ!';
const DEFAULT_SUBTEXT = 'Great warm-up. Challenge your study partner to beat your score.';
const DEFAULT_SUBTEXT_HI = 'शानदार अभ्यास! अपने दोस्त को अपना स्कोर तोड़ने की चुनौती दें।';

export function DailyQuiz({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? 'h2' : 'h3';
  const quiz = useQuery({
    queryKey: ['daily-quiz'],
    queryFn: async () => {
      try {
        return await requestData<DailyQuizPayload>(API_ROUTES.dailyQuiz);
      } catch (error) {
        if (error instanceof Error && error.message === '404') return null;
        throw error;
      }
    },
    retry: (failureCount, error) =>
      failureCount < 2 && !(error instanceof Error && error.message === '404'),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [attempt, setAttempt] = useState(0);
  const [hi, setHi] = useState(false);
  useEffect(() => {
    if (!standalone) return;
    document.documentElement.lang = hi ? 'hi' : 'en';
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [hi, standalone]);
  if (!quiz.data || quiz.data.questions.length !== 3)
    return (
      <div
        id="daily-quiz"
        className="scroll-mt-24 site-card min-h-[420px] p-6 sm:p-7 flex flex-col justify-between"
        aria-busy={quiz.isFetching}
      >
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            3 Questions &bull; 2 Marks Each (6 Marks)
          </span>
          <Heading className="font-display font-bold text-xl text-slate-900 mt-1">{c.quizTitle}</Heading>
          <p role="status" className="my-4 text-sm text-slate-600">
            {quiz.isFetching ? c.loading : quiz.isError ? c.failed : c.noQuiz}
          </p>
          {quiz.isFetching && (
            <div className="space-y-3 pt-2" aria-hidden="true">
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="space-y-2.5 pt-3">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="h-11 animate-pulse rounded-xl bg-slate-100 border border-slate-200/70" />
                ))}
              </div>
            </div>
          )}
          {!quiz.isFetching && (
            <button
              type="button"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-full border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-sm font-bold transition-colors"
              onClick={() => void quiz.refetch()}
            >
              {c.retry}
            </button>
          )}
        </div>
        <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
          {c.quizSchedule}
        </div>
      </div>
    );
  return (
    <QuizAttempt
      key={quiz.data.quizDate + '-' + quiz.data.questions.map((item) => item.id).join('-') + '-' + attempt}
      quizDate={quiz.data.quizDate}
      questions={quiz.data.questions}
      standalone={standalone}
      hi={hi}
      onToggleHi={() => setHi((prev) => !prev)}
      reset={() => setAttempt((n) => n + 1)}
      reload={() => void quiz.refetch()}
    />
  );
}

function QuizAttempt({
  quizDate,
  questions,
  standalone,
  hi,
  onToggleHi,
  reset,
  reload,
}: {
  quizDate: string;
  questions: DailyQuizPayload['questions'];
  standalone: boolean;
  hi: boolean;
  onToggleHi: () => void;
  reset: () => void;
  reload: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<DailyQuizCheckResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState('');
  const Heading = standalone ? 'h2' : 'h3';
  const question = questions[index];
  if (!question) return null;
  const result = answers[index];
  const answered = !!result;
  const selected = result?.selected;
  const marks = answers.filter((answer) => answer.isCorrect).length * 2;
  const nextLabel =
    index === questions.length - 1
      ? hi
        ? 'अंतिम स्कोर देखें →'
        : c.finish
      : hi
        ? 'अगला प्रश्न →'
        : c.next;
  const hindi = hi && Boolean(question.textHi && question.optionsHi);
  const passageLang: Lang = hindi
    ? question.passageHi ? 'hi' : 'en'
    : question.passageEn ? 'en' : 'hi';
  const passage = passageLang === 'hi' ? question.passageHi : question.passageEn;
  const questionTextLang: Lang = hindi
    ? question.textHi ? 'hi' : 'en'
    : question.textEn ? 'en' : 'hi';
  const questionTextHtml = (questionTextLang === 'hi' ? question.textHi : question.textEn) ?? '';
  const optionsLang: Lang = hindi
    ? question.optionsHi ? 'hi' : 'en'
    : question.optionsEn ? 'en' : 'hi';
  const optionsList = (optionsLang === 'hi' ? question.optionsHi : question.optionsEn) ?? [];
  const explanationLang: Lang = hi
    ? result?.explanationHi ? 'hi' : 'en'
    : result?.explanationEn ? 'en' : 'hi';
  const explanation = explanationLang === 'hi' ? result?.explanationHi : result?.explanationEn;
  const tagLang: Lang = hi && question.chapterNameHi ? 'hi' : 'en';
  const statusLang = hi ? 'hi' : 'en';
  const statusCopy = statusIndicatorCopy[statusLang];
  const isCorrectAnswer = answered && Boolean(result?.isCorrect);
  const correctLetter =
    result && result.correctIndex >= 0 && result.correctIndex < OPTION_LETTERS.length
      ? OPTION_LETTERS[result.correctIndex]
      : '';

  async function choose(questionId: string, optionIndex: number) {
    if (answered || busy) return;
    setBusy(true);
    setPendingIndex(optionIndex);
    setMessage('');
    try {
      const check = await requestData<DailyQuizCheckResult>(API_ROUTES.dailyQuizCheck, {
        questionId,
        selected: optionIndex,
      });
      if (check.questionId !== questionId || check.selected !== optionIndex) throw new Error();
      setAnswers([...answers, check]);
    } catch (error) {
      setMessage(c.checkFailed);
      if (error instanceof Error && error.message === '404') reload();
    } finally {
      setBusy(false);
      setPendingIndex(null);
    }
  }
  async function next() {
    if (!answered || finished) return;
    if (index < questions.length - 1) {
      setIndex(index + 1);
      return;
    }
    setFinished(true);
    try {
      const saved = await saveIfSignedIn<DailyQuizRecordResult>(API_ROUTES.dailyQuizRecord, {
        answers: Object.fromEntries(answers.map((a) => [a.questionId, a.selected])),
      });
      if (saved?.alreadyRecorded) setMessage(c.already);
    } catch {
      setMessage(c.notSaved);
    }
  }

  const finalHeadline = !finished
    ? hi
      ? DEFAULT_HEADLINE_HI
      : DEFAULT_HEADLINE
    : marks === 6
      ? hi
        ? 'शानदार 6 / 6! परीक्षा के लिए तैयार।'
        : 'Perfect 6 / 6! Exam Ready.'
      : marks >= 4
        ? hi
          ? 'मज़बूत शुरुआत!'
          : 'Solid Warm-Up!'
        : hi
          ? 'अच्छा अभ्यास प्रारंभ!'
          : 'Good Practice Start!';

  const finalSubtext = !finished
    ? hi
      ? DEFAULT_SUBTEXT_HI
      : DEFAULT_SUBTEXT
    : marks === 6
      ? hi
        ? 'GK, तर्कशक्ति और गणित में सटीक प्रदर्शन। क्या अब फुल CBT मॉक के लिए तैयार हैं?'
        : 'Sharp accuracy across GK, Reasoning, and Quant. Ready for a full CBT mock?'
      : marks >= 4
        ? hi
          ? `आपने ${marks}/6 अंक प्राप्त किए। फुल प्रैक्टिस सेट के साथ लय बनाए रखें।`
          : `You scored ${marks}/6 marks. Keep the momentum going with a full practice set.`
        : hi
          ? `आपने ${marks}/6 अंक प्राप्त किए। दोबारा प्रयास करें या अध्याय अभ्यास से सटीकता बढ़ाएँ।`
          : `You scored ${marks}/6 marks. Try resetting or jump into chapter drills to sharpen accuracy.`;

  const shareHref = finished
    ? `https://wa.me/?text=${encodeURIComponent(
        hi
          ? `मैंने OpenMockTest.com की Daily Rapid Quiz में ${marks}/6 अंक हासिल किए! मेरा स्कोर तोड़कर दिखाएं: ${SITE_URL}${ROUTES.dailyQuiz}`
          : `I just scored ${marks}/6 in the Daily Rapid Quiz on OpenMockTest.com! Beat my score here: ${SITE_URL}${ROUTES.dailyQuiz}`,
      )}`
    : hi
      ? `https://wa.me/?text=${encodeURIComponent(
          `मैंने OpenMockTest.com पर Daily 3-प्रश्न Rapid Quiz (2 अंक/प्रश्न) हल की! क्या आप 6/6 स्कोर कर सकते हैं? ${SITE_URL}${ROUTES.dailyQuiz}`,
        )}`
      : INITIAL_SHARE_HREF;

  return (
    <div
      id="daily-quiz"
      className="scroll-mt-24 site-card p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
              {hi ? 'दैनिक 3-प्रश्न रैपिड क्विज़' : c.quizTitle}
            </span>
            <Heading className="font-display font-bold text-xl text-slate-900 mt-1">
              {hi ? 'क्या आप 6 / 6 स्कोर कर सकते हैं? (3 प्रश्न)' : 'Can You Score 6 / 6? (3 Qs)'}
            </Heading>
            {standalone && (
              <time dateTime={quizDate} className="text-xs text-slate-600">
                {new Date(quizDate + 'T00:00:00+05:30').toLocaleDateString(hi ? 'hi-IN' : 'en-IN', {
                  dateStyle: 'long', timeZone: 'Asia/Kolkata',
                })}
              </time>
            )}
          </div>

          {/* Progress Dots */}
          <div
            id="dailyQuizDots"
            className="flex items-center gap-1.5"
            role="progressbar"
            aria-label={accessibilityCopy[hi ? 'hi' : 'en'].quizProgress}
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={answers.length}
          >
            {questions.map((item, dotIndex) => {
              let dotClass = 'w-2.5 h-2.5 rounded-full bg-slate-200 transition-all';
              if (finished || dotIndex < index) {
                dotClass = 'w-2.5 h-2.5 rounded-full bg-emerald-500 transition-all';
              } else if (dotIndex === index) {
                dotClass = 'w-6 h-2.5 rounded-full bg-blue-600 transition-all';
              }
              return <span key={item.id} className={dotClass}></span>;
            })}
          </div>
        </div>

        {standalone && (
          <LangToggle
            mode="toggle"
            ariaPressed={hi}
            onToggle={onToggleHi}
            className="mb-3 rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 max-sm:min-h-[44px] text-sm font-bold text-slate-800"
            label={hi ? 'हिंदी (EN में बदलें)' : 'EN / हिंदी'}
          />
        )}
        {message && (
          <p className="mb-3 text-sm text-amber-800" role="status">
            {message}
          </p>
        )}
        {/* Quiz Active View */}
        <div id="dailyQuizBody" className={finished ? 'hidden' : ''}>
          <div className="flex items-center justify-between text-xs mb-3">
            <span
              id="dailyQTag"
              lang={tagLang}
              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold"
            >
              {hi
                ? (question.chapterNameHi ?? question.chapterNameEn ?? question.subjectKey ?? c.quiz)
                : (question.chapterNameEn ?? question.subjectKey ?? c.quiz)}
            </span>
            <span id="dailyQCounter" className="font-mono font-semibold text-slate-600">
              {hi ? `प्रश्न ${index + 1} / ${questions.length}` : `Question ${index + 1} of ${questions.length}`}
            </span>
          </div>

          {passage && <RichText html={passage} lang={passageLang} className="mb-3 text-sm" />}
          {question.imageUrl && (
            <Image
              src={question.imageUrl}
              alt={c.diagram}
              width={480}
              height={270}
              unoptimized
              className="mb-3 h-auto max-w-full"
            />
          )}
          <div
            id="dailyQText"
            className="text-slate-900 font-semibold text-sm sm:text-base leading-relaxed mb-4 min-h-[3rem]"
          >
            <RichText
              questionProse
              lang={questionTextLang}
              html={questionTextHtml}
            />
          </div>

          <div id="dailyQOptions" className="space-y-2.5" aria-busy={busy}>
            {optionsList.map(
              (option, optionIndex) => {
                const isOptionPending = busy && pendingIndex === optionIndex;
                const isOptionCorrect = answered && optionIndex === result?.correctIndex;
                const isOptionIncorrect = answered && optionIndex === selected && !isOptionCorrect;
                let classes =
                  'w-full text-left px-3.5 py-2.5 max-sm:min-h-[44px] rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 text-sm text-slate-800 font-medium flex items-center gap-3 transition-all';
                if (isOptionPending) {
                  classes =
                    'w-full text-left px-3.5 py-2.5 max-sm:min-h-[44px] rounded-xl border border-blue-500 bg-blue-50/70 text-slate-900 text-sm font-semibold flex items-center gap-3 transition-all';
                } else if (answered) {
                  if (isOptionCorrect) {
                    classes =
                      'w-full text-left px-3.5 py-2.5 max-sm:min-h-[44px] rounded-xl border border-emerald-400 bg-emerald-50 text-emerald-950 text-sm font-semibold flex items-center gap-3';
                  } else if (isOptionIncorrect) {
                    classes =
                      'w-full text-left px-3.5 py-2.5 max-sm:min-h-[44px] rounded-xl border border-dashed border-rose-400 bg-rose-50 text-rose-950 text-sm font-semibold flex items-center gap-3';
                  } else {
                    classes =
                      'w-full text-left px-3.5 py-2.5 max-sm:min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/60 text-slate-600 text-sm font-medium flex items-center gap-3';
                  }
                }
                const letterBadgeClass = isOptionPending
                  ? 'w-6 h-6 rounded-lg bg-blue-100 border border-blue-200 text-blue-700 font-mono text-xs font-bold flex items-center justify-center shrink-0'
                  : 'w-6 h-6 rounded-lg bg-slate-100 text-slate-600 font-mono text-xs font-bold flex items-center justify-center shrink-0';
                return (
                  <button
                    key={optionIndex}
                    type="button"
                    className={classes}
                    disabled={answered || busy}
                    onClick={() => choose(question.id, optionIndex)}
                  >
                    <span className={letterBadgeClass}>
                      {OPTION_LETTERS[optionIndex]}
                    </span>{' '}
                    <RichText html={option} lang={optionsLang} questionProse className="min-w-0 flex-1" />
                    {isOptionPending ? (
                      <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-blue-700">
                        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0" />
                        <span>{hi ? 'जाँच रहा है…' : 'Checking…'}</span>
                      </span>
                    ) : isOptionCorrect ? (
                      <AnswerStatusBadge status="correct" lang={statusLang} className="ml-auto" />
                    ) : isOptionIncorrect ? (
                      <AnswerStatusBadge status="incorrect" lang={statusLang} className="ml-auto" />
                    ) : null}
                  </button>
                );
              },
            )}
          </div>

          <LiveStatusRegion
            id="dailyQFeedback"
            active={answered}
            tone={isCorrectAnswer ? 'success' : 'warning'}
          >
            <div className="flex items-start gap-2">
              {isCorrectAnswer ? (
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <XCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
              )}
              <div className="min-w-0 flex-1">
                {isCorrectAnswer ? (
                  <>
                    <strong>{statusCopy.spotOn}</strong>{' '}
                    {explanation && <RichText questionProse lang={explanationLang} html={explanation} className="inline" />}
                  </>
                ) : (
                  <>
                    <strong>
                      {statusCopy.incorrectFeedback}{' '}
                      {correctLetter ? `${statusCopy.correctAnswerOption} ${correctLetter}.` : ''}
                    </strong>{' '}
                    {explanation ? (
                      <>
                        <strong>{statusCopy.explanation}</strong>{' '}
                        <RichText questionProse lang={explanationLang} html={explanation} className="inline" />
                      </>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </LiveStatusRegion>
        </div>

        {/* Quiz Final Result View */}
        <LiveRegion
          id="dailyQuizResult"
          active={finished}
          activeClassName="text-center py-6 px-4 rounded-2xl bg-slate-50 border border-slate-200"
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-mono font-bold text-xl shadow-lg shadow-blue-600/20 mb-3">
            <span id="dailyFinalScoreNum">{marks}</span>/6
          </div>
          <h4 id="dailyFinalHeadline" className="font-display font-bold text-lg text-slate-900">
            {finalHeadline}
          </h4>
          <p id="dailyFinalSubtext" className="text-slate-600 text-sm mt-1">
            {finalSubtext}
          </p>
        </LiveRegion>
      </div>

      {/* Quiz Footer Actions */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            id="dailyResetBtn"
            type="button"
            className="px-3.5 py-2 max-sm:min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            onClick={reset}
          >
            {hi ? 'क्विज़ रीसेट करें' : 'Reset Quiz'}
          </button>
          <a
            id="dailyWhatsappShare"
            href={shareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 max-sm:min-h-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.96.56 3.78 1.54 5.33L2 22l4.84-1.5A9.96 9.96 0 0012.03 22C17.56 22 22 17.52 22 12S17.56 2 12.03 2zm5.82 14.13c-.24.69-1.43 1.32-1.97 1.4-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.32-5.07-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.02 2.1 1.34 2.4 1.49.3.15.47.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.41z" />
            </svg>
            <span>{hi ? 'WhatsApp पर चैलेंज करें' : 'Challenge on WhatsApp'}</span>
          </a>
        </div>

        <button
          id="dailyNextBtn"
          type="button"
          className={`${answered && !finished ? '' : 'hidden '}px-4 py-2 max-sm:min-h-[44px] site-button text-xs font-semibold transition-colors`}
          onClick={next}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
