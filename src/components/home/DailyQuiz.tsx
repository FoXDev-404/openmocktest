'use client';

import { useState } from 'react';
import { DAILY_QUIZ_QUESTIONS } from '@/config/home';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const INITIAL_SHARE_HREF =
  'https://wa.me/?text=I%20just%20tried%20the%20Daily%203-Question%20Rapid%20Quiz%20on%20OpenMockTest.com!%20Can%20you%20score%206%2F6%3F';

const DEFAULT_HEADLINE = 'Drill Completed!';
const DEFAULT_SUBTEXT = 'Great warm-up. Challenge your study partner to beat your score.';

export function DailyQuiz() {
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [nextLabel, setNextLabel] = useState('Next Question →');

  const question = DAILY_QUIZ_QUESTIONS[index] ?? DAILY_QUIZ_QUESTIONS[0];
  if (!question) return null;
  const answered = selected !== null;
  const correctIndex = question.correctIndex;

  function choose(optionIndex: number) {
    if (answered) return;
    setSelected(optionIndex);
    if (optionIndex === correctIndex) setMarks((value) => value + 2);
    setNextLabel(
      index === DAILY_QUIZ_QUESTIONS.length - 1 ? 'View Final Score →' : 'Next Question →',
    );
  }

  function next() {
    if (index < DAILY_QUIZ_QUESTIONS.length - 1) {
      setIndex((value) => value + 1);
      setSelected(null);
      setNextLabel('Next Question →');
    } else {
      setFinished(true);
    }
  }

  function reset() {
    setIndex(0);
    setMarks(0);
    setSelected(null);
    setFinished(false);
    setNextLabel('Next Question →');
  }

  const finalHeadline = !finished
    ? DEFAULT_HEADLINE
    : marks === 6
      ? 'Perfect 6 / 6! Exam Ready.'
      : marks >= 4
        ? 'Solid Warm-Up!'
        : 'Good Practice Start!';

  const finalSubtext = !finished
    ? DEFAULT_SUBTEXT
    : marks === 6
      ? 'Sharp accuracy across GK, Reasoning, and Quant. Ready for a full CBT mock?'
      : marks >= 4
        ? `You scored ${marks}/6 marks. Keep the momentum going with a full practice set.`
        : `You scored ${marks}/6 marks. Try resetting or jump into chapter drills to sharpen accuracy.`;

  const shareHref = finished
    ? `https://wa.me/?text=${encodeURIComponent(
        `I just scored ${marks}/6 in the Daily Rapid Quiz on OpenMockTest.com! Beat my score here: https://openmocktest.com/#daily-quiz`,
      )}`
    : INITIAL_SHARE_HREF;

  return (
    <div
      id="daily-quiz"
      className="scroll-mt-24 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
              Daily 3-Question Rapid Quiz
            </span>
            <h3 className="font-display font-bold text-xl text-slate-900 mt-1">
              Can You Score 6 / 6 Today?
            </h3>
          </div>

          {/* Progress Dots */}
          <div id="dailyQuizDots" className="flex items-center gap-1.5" aria-label="Quiz progress">
            {DAILY_QUIZ_QUESTIONS.map((item, dotIndex) => {
              let dotClass = 'w-2.5 h-2.5 rounded-full bg-slate-200 transition-all';
              if (finished || dotIndex < index) {
                dotClass = 'w-2.5 h-2.5 rounded-full bg-emerald-500 transition-all';
              } else if (dotIndex === index) {
                dotClass = 'w-6 h-2.5 rounded-full bg-blue-600 transition-all';
              }
              return <span key={item.text} className={dotClass}></span>;
            })}
          </div>
        </div>

        {/* Quiz Active View */}
        <div id="dailyQuizBody" className={finished ? 'hidden' : ''}>
          <div className="flex items-center justify-between text-xs mb-3">
            <span
              id="dailyQTag"
              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold"
            >
              {question.tag}
            </span>
            <span id="dailyQCounter" className="font-mono font-semibold text-slate-500">
              Question {index + 1} of {DAILY_QUIZ_QUESTIONS.length}
            </span>
          </div>

          <p
            id="dailyQText"
            className="text-slate-900 font-semibold text-sm sm:text-base leading-relaxed mb-4 min-h-[3rem]"
          >
            {question.text}
          </p>

          <div id="dailyQOptions" className="space-y-2.5">
            {question.options.map((option, optionIndex) => {
              let classes =
                'w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 text-sm text-slate-800 font-medium flex items-center gap-3 transition-all';
              if (answered) {
                if (optionIndex === question.correctIndex) {
                  classes =
                    'w-full text-left px-3.5 py-2.5 rounded-xl border border-emerald-400 bg-emerald-50 text-emerald-950 text-sm font-semibold flex items-center gap-3';
                } else if (optionIndex === selected) {
                  classes =
                    'w-full text-left px-3.5 py-2.5 rounded-xl border border-rose-400 bg-rose-50 text-rose-950 text-sm font-semibold flex items-center gap-3';
                } else {
                  classes =
                    'w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-400 text-sm font-medium flex items-center gap-3';
                }
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={classes}
                  disabled={answered}
                  onClick={() => choose(optionIndex)}
                >
                  <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {OPTION_LETTERS[optionIndex]}
                  </span>{' '}
                  <span>{option}</span>
                </button>
              );
            })}
          </div>

          <div
            id="dailyQFeedback"
            className={
              answered
                ? selected === question.correctIndex
                  ? 'mt-4 p-3 rounded-xl text-xs leading-relaxed border bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'mt-4 p-3 rounded-xl text-xs leading-relaxed border bg-amber-50 border-amber-200 text-amber-900'
                : 'hidden mt-4 p-3 rounded-xl text-xs leading-relaxed border'
            }
          >
            {answered ? (
              <>
                <strong>
                  {selected === question.correctIndex ? 'Spot on (+2 Marks)!' : 'Explanation:'}
                </strong>{' '}
                {question.explanation}
              </>
            ) : null}
          </div>
        </div>

        {/* Quiz Final Result View */}
        <div
          id="dailyQuizResult"
          className={`${finished ? '' : 'hidden '}text-center py-6 px-4 rounded-2xl bg-slate-50 border border-slate-200`}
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
        </div>
      </div>

      {/* Quiz Footer Actions */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            id="dailyResetBtn"
            type="button"
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
            onClick={reset}
          >
            Reset Quiz
          </button>
          <a
            id="dailyWhatsappShare"
            href={shareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.96.56 3.78 1.54 5.33L2 22l4.84-1.5A9.96 9.96 0 0012.03 22C17.56 22 22 17.52 22 12S17.56 2 12.03 2zm5.82 14.13c-.24.69-1.43 1.32-1.97 1.4-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.32-5.07-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.02 2.1 1.34 2.4 1.49.3.15.47.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.41z" />
            </svg>
            <span>Challenge on WhatsApp</span>
          </a>
        </div>

        <button
          id="dailyNextBtn"
          type="button"
          className={`${answered && !finished ? '' : 'hidden '}px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors`}
          onClick={next}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
