'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { measureTyping, TYPING_DURATION } from '@/lib/practice';
import { practiceCopy as c } from '@/lib/i18n';
import { usePractice, saveIfSignedIn } from './usePractice';
import { ROUTES, API_ROUTES } from '@/config/routes';

const DEFAULT_STATUS_CLASS = 'text-xs text-slate-600 mt-2';
const FINISHED_STATUS_CLASS = 'text-xs font-semibold text-emerald-700 mt-2';
const DEFAULT_STATUS = 'Target benchmark: 35 WPM for SSC CGL/CHSL & 30 WPM for RRB NTPC.';

export function TypingWidget({ standalone = false }: { standalone?: boolean }) {
  const practice = usePractice();
  const [run, setRun] = useState(0);
  const passage = practice.data?.passage;
  if (!passage)
    return (
      <div
        id="typing"
        className="scroll-mt-24 site-card min-h-[420px] p-6 sm:p-7 flex flex-col justify-between"
        aria-busy={practice.isFetching}
      >
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            SSC CHSL / CGL / RRB NTPC Skill Test
          </span>
          <h3 className="font-display font-bold text-xl text-slate-900 mt-1">{c.typingTitle}</h3>
          <p className="my-4 text-sm text-slate-600" role="status">
            {practice.isFetching ? c.loading : practice.isError ? c.failed : c.noPassage}
          </p>
          {practice.isFetching && (
            <div className="space-y-4 pt-2" aria-hidden="true">
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((cell) => (
                  <div key={cell} className="h-16 animate-pulse rounded-2xl bg-slate-100 border border-slate-200/70" />
                ))}
              </div>
              <div className="h-24 animate-pulse rounded-xl bg-slate-100 border border-slate-200/70" />
              <div className="h-20 animate-pulse rounded-xl bg-slate-100 border border-slate-200/70" />
            </div>
          )}
          {!practice.isFetching && (
            <button type="button" className="text-blue-700 font-bold" onClick={() => void practice.refetch()}>
              {c.retry}
            </button>
          )}
        </div>
        <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500">
          {c.timed}
        </div>
      </div>
    );
  return (
    <TypingRun
      key={passage.id + '-' + run}
      passage={passage.text}
      id={passage.id}
      standalone={standalone}
      restart={() => setRun((n) => n + 1)}
      focus={run > 0}
    />
  );
}

const LIMIT = TYPING_DURATION * 1000;
function TypingRun({
  passage,
  id,
  standalone,
  restart,
  focus,
}: {
  passage: string;
  id: string;
  standalone: boolean;
  restart: () => void;
  focus: boolean;
}) {
  const [text, setText] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = useRef<number | null>(null);
  const textRef = useRef('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const metrics = measureTyping(passage, text, elapsed);
  const timeLeft = Math.ceil((LIMIT - elapsed) / 1000);
  const statusClass = finished ? FINISHED_STATUS_CLASS : DEFAULT_STATUS_CLASS;
  const status = !finished
    ? DEFAULT_STATUS
    : text.length === passage.length
      ? `Passage completed! Final Speed: ${metrics.wpm} WPM at ${metrics.accuracy}% accuracy.`
      : `Time's up! Final Speed: ${metrics.wpm} WPM at ${metrics.accuracy}% accuracy. Click Restart to try again.`;

  const finish = useCallback(
    (value: string, elapsedMs: number) => {
      if (start.current === null) return;
      start.current = null;
      setFinished(true);
      setElapsed(elapsedMs);
      void saveIfSignedIn(API_ROUTES.typingScore, {
        passageId: id,
        text: value,
        elapsedMs: Math.max(1000, elapsedMs),
      }).catch(() => setFailed(true));
    },
    [id],
  );

  useEffect(() => {
    if (focus) inputRef.current?.focus();
  }, [focus]);
  useEffect(() => {
    if (!started || finished) return;
    const timer = setInterval(() => {
      if (start.current === null) return;
      const ms = Date.now() - start.current;
      if (ms >= LIMIT) finish(textRef.current, LIMIT);
      else setElapsed(ms);
    }, 200);
    return () => clearInterval(timer);
  }, [started, finished, finish]);

  function handleInput(event: ChangeEvent<HTMLTextAreaElement>) {
    if (finished) return;
    const value = event.target.value.slice(0, passage.length);
    if (start.current === null) {
      if (!value) return;
      start.current = Date.now();
      setStarted(true);
    }
    const ms = Date.now() - start.current;
    if (ms >= LIMIT) {
      finish(textRef.current, LIMIT);
      return;
    }
    textRef.current = value;
    setText(value);
    setElapsed(ms);
    if (value.length === passage.length) finish(value, ms);
  }
  return (
    <div
      id="typing"
      className="scroll-mt-24 site-card p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              SSC CHSL / CGL / RRB NTPC Skill Test
            </span>
            <h3 className="font-display font-bold text-xl text-slate-900 mt-1">{c.typingTitle}</h3>
          </div>
          <button
            id="typingRestartBtn"
            type="button"
            className="px-3 py-1.5 max-sm:min-h-[44px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            onClick={restart}
          >
            {c.restart}
          </button>
        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Speed</div>
            <div className="font-mono font-bold text-xl text-blue-600 mt-0.5">
              <span id="typingWpm">{metrics.wpm}</span>{' '}
              <span className="text-xs font-medium text-slate-600">WPM</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Accuracy</div>
            <div className="font-mono font-bold text-xl text-emerald-600 mt-0.5">
              <span id="typingAccuracy">{metrics.accuracy}</span>
              <span className="text-xs font-medium text-slate-600">%</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Time Left</div>
            <div className="font-mono font-bold text-xl text-slate-900 mt-0.5">
              <span id="typingTimer">{timeLeft}</span>
              <span className="text-xs font-medium text-slate-600">s</span>
            </div>
          </div>
        </div>

        {/* Displayed Exam Passage */}
        <div
          id="typingPassageDisplay"
          className="whitespace-pre-wrap break-words p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-600 select-none mb-3.5"
          aria-label="Typing test passage"
        >
          {passage.split('').map((character, index) => {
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
                {character}
              </span>
            );
          })}
        </div>

        {/* Live Typing Input Box */}
        <textarea
          id="typingInputArea"
          ref={inputRef}
          rows={3}
          maxLength={passage.length}
          placeholder={c.start}
          spellCheck="false"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          className="w-full p-3.5 site-field focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-xs sm:text-sm text-slate-900 placeholder-slate-500 outline-none resize-none transition-all"
          aria-label="Type passage here"
          value={text}
          disabled={finished}
          onChange={handleInput}
        ></textarea>

        <p id="typingStatusMsg" className={statusClass}>
          {status} {failed && c.notSaved}
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-600">{c.timed}</span>
        <a
          href={standalone ? ROUTES.home : ROUTES.typingTool}
          className="inline-flex items-center gap-1.5 px-4 py-2 max-sm:min-h-[44px] site-button text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <span>{standalone ? c.home : 'Open Full Typing Portal'}</span>{' '}
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </div>
  );
}
