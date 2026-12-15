'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { typingCharacters, typingCounts, TYPING_DURATION, TYPING_DURATIONS } from '@/lib/practice';
import { typingResult } from '@/lib/grading';
import { typingCopy as copy } from '@/lib/typing-copy';
import { practiceCopy as c } from '@/lib/i18n';
import { usePractice, saveIfSignedIn } from './usePractice';
import { ROUTES, API_ROUTES } from '@/config/routes';

const DEFAULT_STATUS_CLASS = 'text-xs text-slate-600 mt-2';
const FINISHED_STATUS_CLASS = 'text-xs font-semibold text-emerald-700 mt-2';

export function TypingWidget({ standalone = false }: { standalone?: boolean }) {
  const practice = usePractice();
  const [run, setRun] = useState(0);
  const [duration, setDuration] = useState<number>(TYPING_DURATION);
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
      duration={duration}
      onDurationChange={setDuration}
      restart={() => setRun((n) => n + 1)}
      focus={run > 0}
    />
  );
}

function TypingRun({
  passage,
  id,
  standalone,
  restart,
  focus,
  duration,
  onDurationChange,
}: {
  passage: string;
  id: string;
  standalone: boolean;
  restart: () => void;
  focus: boolean;
  duration: number;
  onDurationChange: (seconds: number) => void;
}) {
  const limit = duration * 1000;
  const [blocked, setBlocked] = useState(false);
  const [backspaces, setBackspaces] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const composing = useRef(false);
  const ended = useRef(false);
  const [text, setText] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = useRef<number | null>(null);
  const textRef = useRef('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const characters = useMemo(() => typingCharacters(passage), [passage]);
  const typed = useMemo(() => typingCharacters(text), [text]);
  const counts = typingCounts(characters, typed);
  const metrics = typingResult({ ...counts, elapsedSec: elapsed / 1000 });
  const gross = typingResult({ ...counts, correctChars: counts.typedChars, elapsedSec: elapsed / 1000 }).wpm;
  const timeLeft = Math.ceil((limit - elapsed) / 1000);
  const statusClass = finished ? FINISHED_STATUS_CLASS : DEFAULT_STATUS_CLASS;
  const status = !finished
    ? blocked ? copy.blocked : standalone ? copy.instructions : copy.homeInstructions
    : typed.length === characters.length
      ? `Passage completed! Final Speed: ${metrics.wpm} WPM at ${metrics.accuracy}% accuracy.`
      : `Time's up! Final Speed: ${metrics.wpm} WPM at ${metrics.accuracy}% accuracy. Click Restart to try again.`;

  const finish = useCallback(
    (value: string, elapsedMs: number) => {
      if (start.current === null) return;
      ended.current = true;
      setDraft(null);
      start.current = null;
      setFinished(true);
      setElapsed(elapsedMs);
      void saveIfSignedIn(API_ROUTES.typingScore, {
        passageId: id,
        text: value,
        elapsedMs: Math.max(1000, elapsedMs),
        ...(duration === TYPING_DURATION ? {} : { durationSec: duration }),
      }).catch(() => setFailed(true));
    },
    [id, duration],
  );

  useEffect(() => {
    if (focus) inputRef.current?.focus();
  }, [focus]);
  useEffect(() => {
    if (!started || finished) return;
    const timer = setInterval(() => {
      if (start.current === null) return;
      const ms = Math.max(0, Date.now() - start.current);
      if (ms >= limit) finish(textRef.current, limit);
      else setElapsed(ms);
    }, 200);
    return () => clearInterval(timer);
  }, [started, finished, finish, limit]);

  function handleInput(raw: string) {
    if (ended.current) return;
    setBlocked(false);
    if (composing.current) {
      setDraft(raw);
      return;
    }
    const next = typingCharacters(raw).slice(0, characters.length);
    const value = next.join('');
    if (start.current === null) {
      if (!value) return;
      start.current = Date.now();
      setStarted(true);
    }
    const ms = Math.max(0, Date.now() - start.current);
    if (ms >= limit) {
      finish(textRef.current, limit);
      return;
    }
    textRef.current = value;
    setText(value);
    setElapsed(ms);
    if (next.length === characters.length) finish(value, ms);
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

        {standalone && (
          <label className="mb-4 flex items-center justify-between text-sm font-semibold text-slate-700">
            {copy.duration}
            <select
              id="typingDuration"
              className="site-field min-h-[44px] px-3"
              disabled={started}
              value={duration}
              onChange={(event) => onDurationChange(Number(event.target.value))}
            >
              {TYPING_DURATIONS.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds === 30 ? copy.seconds : seconds === 60 ? copy.minute : seconds / 60 + ' ' + copy.minutes}
                </option>
              ))}
            </select>
          </label>
        )}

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
          {characters.map((character, index) => {
            const typedCharacter = typed[index];
            let spanClass: string | undefined;
            if (typedCharacter !== undefined) {
              spanClass =
                typedCharacter === character
                  ? 'text-emerald-600 font-semibold'
                  : 'text-rose-600 bg-rose-100 rounded-sm font-semibold';
            } else if (index === typed.length && !finished) {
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
          maxLength={2000}
          placeholder={c.start}
          spellCheck="false"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          className="w-full p-3.5 site-field focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-xs sm:text-sm text-slate-900 placeholder-slate-500 outline-none resize-none transition-all"
          aria-label="Type passage here"
          value={draft ?? text}
          disabled={finished}
          onPaste={(event) => { event.preventDefault(); setBlocked(true); }}
          onDrop={(event) => { event.preventDefault(); setBlocked(true); }}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && !composing.current && event.currentTarget.selectionEnd > 0)
              setBackspaces((count) => count + 1);
          }}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={(event) => {
            composing.current = false;
            setDraft(null);
            handleInput(event.currentTarget.value);
          }}
          onChange={(event) => handleInput(event.currentTarget.value)}
        ></textarea>

        <p id="typingStatusMsg" role="status" className={statusClass}>
          {status} {failed && c.notSaved}
        </p>
        {standalone && (
          <div className="mt-4 text-xs text-slate-600">
            <dl className="flex flex-wrap gap-x-5 gap-y-2">
              {[[copy.gross, gross], [copy.net, metrics.wpm], [copy.correct, counts.correctChars],
                [copy.errors, counts.typedChars - counts.correctChars], [copy.backspaces, backspaces]]
                .map(([name, value]) => (
                  <div key={name}><dt>{name}</dt><dd className="font-bold text-slate-900">{value}</dd></div>
                ))}
            </dl>
            <p className="mt-3">{copy.method}</p>
          </div>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-600">{duration === 30 ? c.timed : duration / 60 === 1 ? copy.minute : duration / 60 + ' ' + copy.minutes}</span>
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
