'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { TYPING_PASSAGE } from '@/config/home';
import { ROUTES } from '@/config/routes';

const TYPING_DURATION = 30;
const DEFAULT_STATUS_CLASS = 'text-xs text-slate-500 mt-2';
const FINISHED_STATUS_CLASS = 'text-xs font-semibold text-emerald-700 mt-2';
const DEFAULT_STATUS = 'Target benchmark: 35 WPM for SSC CGL/CHSL & 30 WPM for RRB NTPC.';

type TypingMetrics = {
  wpm: number;
  accuracy: number;
};

function calculateMetrics(value: string, elapsedSeconds: number): TypingMetrics {
  let correctChars = 0;
  for (let index = 0; index < value.length; index++) {
    if (value[index] === TYPING_PASSAGE[index]) correctChars++;
  }
  const accuracy = value.length > 0 ? Math.round((correctChars / value.length) * 100) : 100;
  const wpm = value.length > 0 ? Math.round(correctChars / 5 / (elapsedSeconds / 60)) : 0;
  return { wpm, accuracy };
}

export function TypingWidget() {
  const [text, setText] = useState('');
  const [metrics, setMetrics] = useState<TypingMetrics>({ wpm: 0, accuracy: 100 });
  const [timeLeft, setTimeLeft] = useState(TYPING_DURATION);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [statusClass, setStatusClass] = useState(DEFAULT_STATUS_CLASS);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef('');
  const startRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const finishTyping = useCallback((completed: boolean, value: string) => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsedSeconds = startRef.current
      ? Math.max(1, (Date.now() - startRef.current) / 1000)
      : 1;
    const finalMetrics = calculateMetrics(value, elapsedSeconds);
    setMetrics(finalMetrics);
    setFinished(true);
    setStatusClass(FINISHED_STATUS_CLASS);
    setStatus(
      completed
        ? `Passage completed! Final Speed: ${finalMetrics.wpm} WPM at ${finalMetrics.accuracy}% accuracy.`
        : `Time's up! Final Speed: ${finalMetrics.wpm} WPM at ${finalMetrics.accuracy}% accuracy. Click Restart to try again.`,
    );
  }, []);

  useEffect(() => {
    if (!started || finished) return;

    timerRef.current = setInterval(() => {
      const value = textRef.current;
      if (startRef.current !== null) {
        const elapsedSeconds = Math.max(1, (Date.now() - startRef.current) / 1000);
        setMetrics(calculateMetrics(value, elapsedSeconds));
      }
      setTimeLeft((remaining) => Math.max(0, remaining - 1));
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [started, finished]);

  useEffect(() => {
    if (started && !finished && timeLeft === 0) {
      finishTyping(false, textRef.current);
    }
  }, [finishTyping, started, finished, timeLeft]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearInterval(timerRef.current);
    };
  }, []);

  function handleInput(event: ChangeEvent<HTMLTextAreaElement>) {
    if (finished) return;
    const value = event.target.value;

    if (!started && value.length > 0) {
      startRef.current = Date.now();
      setStarted(true);
    }

    textRef.current = value;
    setText(value);
    const elapsedSeconds = startRef.current
      ? Math.max(1, (Date.now() - startRef.current) / 1000)
      : 1;
    setMetrics(calculateMetrics(value, elapsedSeconds));

    if (value.length >= TYPING_PASSAGE.length) {
      finishTyping(true, value);
    }
  }

  function resetTyping() {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setText('');
    textRef.current = '';
    setMetrics({ wpm: 0, accuracy: 100 });
    setTimeLeft(TYPING_DURATION);
    setStarted(false);
    setFinished(false);
    setStatus(DEFAULT_STATUS);
    setStatusClass(DEFAULT_STATUS_CLASS);
    startRef.current = null;
    inputRef.current?.focus();
  }

  return (
    <div
      id="typing"
      className="scroll-mt-24 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              SSC CHSL / CGL / RRB NTPC Skill Test
            </span>
            <h3 className="font-display font-bold text-xl text-slate-900 mt-1">
              Free Exam Typing Speed Test
            </h3>
          </div>
          <button
            id="typingRestartBtn"
            type="button"
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            onClick={resetTyping}
          >
            Restart
          </button>
        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Speed</div>
            <div className="font-mono font-bold text-xl text-blue-600 mt-0.5">
              <span id="typingWpm">{metrics.wpm}</span>{' '}
              <span className="text-xs font-medium text-slate-400">WPM</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              Accuracy
            </div>
            <div className="font-mono font-bold text-xl text-emerald-600 mt-0.5">
              <span id="typingAccuracy">{metrics.accuracy}</span>
              <span className="text-xs font-medium text-slate-400">%</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              Time Left
            </div>
            <div className="font-mono font-bold text-xl text-slate-900 mt-0.5">
              <span id="typingTimer">{timeLeft}</span>
              <span className="text-xs font-medium text-slate-400">s</span>
            </div>
          </div>
        </div>

        {/* Displayed Exam Passage */}
        <div
          id="typingPassageDisplay"
          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-500 select-none mb-3.5"
          aria-label="Typing test passage"
        >
          {TYPING_PASSAGE.split('').map((character, index) => {
            const typedCharacter = text[index];
            let spanClass: string | undefined;
            if (typedCharacter !== undefined) {
              spanClass =
                typedCharacter === character
                  ? 'text-emerald-600 font-semibold'
                  : 'text-rose-600 bg-rose-100 rounded-sm font-semibold';
            } else if (index === text.length && !finished) {
              spanClass = 'char-current';
            }
            return (
              <span key={index} className={spanClass}>
                {character === ' ' ? '\u00A0' : character}
              </span>
            );
          })}
        </div>

        {/* Live Typing Input Box */}
        <textarea
          id="typingInputArea"
          ref={inputRef}
          rows={3}
          placeholder="Start typing the passage above — timer begins on your first keystroke..."
          spellCheck="false"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          className="w-full p-3.5 rounded-2xl bg-white border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-xs sm:text-sm text-slate-900 placeholder-slate-400 outline-none resize-none transition-all"
          aria-label="Type passage here"
          value={text}
          disabled={finished}
          onChange={handleInput}
        ></textarea>

        <p id="typingStatusMsg" className={statusClass}>
          {status}
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500">Includes 10-min &amp; 15-min exam modes</span>
        <a
          href={ROUTES.typingTool}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <span>Open Full Typing Portal</span>{' '}
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </div>
  );
}
