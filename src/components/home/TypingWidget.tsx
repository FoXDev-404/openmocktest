'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { typingCharacters, typingCounts, TYPING_DURATION, TYPING_DURATIONS } from '@/lib/practice';
import { typingResult } from '@/lib/grading';
import { typingCopy as copy } from '@/lib/typing-copy';
import { practiceCopy as c, typingEditorCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';
import { usePractice, saveIfSignedIn } from './usePractice';
import { ROUTES, API_ROUTES } from '@/config/routes';

const DEFAULT_STATUS_CLASS = 'text-xs text-slate-600';
const FINISHED_STATUS_CLASS = 'text-xs font-semibold text-emerald-700';

const EXAM_BENCHMARKS = [
  { label: 'SSC CGL / CHSL', targetWpm: 35 },
  { label: 'RRB NTPC', targetWpm: 30 },
] as const;

export function TypingWidget({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? 'h2' : 'h3';
  const practice = usePractice();
  const [run, setRun] = useState(0);
  const [duration, setDuration] = useState<number>(TYPING_DURATION);
  const [language, setLanguage] = useState<Lang>('en');
  const [active, setActive] = useState<{ lang: Lang; passage: { id: string; text: string } } | null>(null);
  const english = practice.data?.passage, hindi = practice.data?.passageHi;
  const lang = active?.lang ?? (english && hindi ? language : hindi ? 'hi' : 'en');
  const passage = active?.passage ?? (lang === 'hi' ? hindi : english);
  if (!passage)
    return (
      <div
        id="typing"
        className="scroll-mt-24 site-card min-h-[380px] p-5 sm:p-7 lg:p-8 flex flex-col justify-between"
        aria-busy={practice.isFetching}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                SSC CHSL / CGL / RRB NTPC Skill Test
              </span>
              <Heading className="font-display font-bold text-xl sm:text-2xl text-slate-900 mt-1">{c.typingTitle}</Heading>
            </div>
          </div>
          <p className="my-4 text-sm text-slate-600" role="status">
            {practice.isFetching ? c.loading : practice.isError ? c.failed : c.noPassage}
          </p>
          {practice.isFetching && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2" aria-hidden="true">
              <div className="lg:col-span-8 space-y-4">
                <div className="h-32 animate-pulse rounded-2xl bg-slate-100 border border-slate-200" />
                <div className="h-28 animate-pulse rounded-2xl bg-slate-100 border border-slate-200" />
              </div>
              <div className="lg:col-span-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((cell) => (
                    <div key={cell} className="h-20 animate-pulse rounded-2xl bg-slate-100 border border-slate-200" />
                  ))}
                </div>
                <div className="h-36 animate-pulse rounded-2xl bg-slate-100 border border-slate-200" />
              </div>
            </div>
          )}
          {!practice.isFetching && (
            <button type="button" className="text-blue-700 font-bold min-h-[44px]" onClick={() => void practice.refetch()}>
              {c.retry}
            </button>
          )}
        </div>
        <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
          {c.timed}
        </div>
      </div>
    );
  return (
    <TypingRun
      key={passage.id + '-' + run}
      passage={passage.text}
      id={passage.id}
      lang={lang}
      onLanguage={english && hindi ? setLanguage : undefined}
      onStart={() => setActive({ lang, passage })}
      standalone={standalone}
      duration={duration}
      onDurationChange={setDuration}
      restart={() => { setActive(null); setRun((n) => n + 1); }}
      focus={run > 0}
    />
  );
}

function TypingRun({
  lang, onLanguage, onStart,
  passage,
  id,
  standalone,
  restart,
  focus,
  duration,
  onDurationChange,
}: {
  lang: Lang;
  onLanguage?: (language: Lang) => void;
  onStart: () => void;
  passage: string;
  id: string;
  standalone: boolean;
  restart: () => void;
  focus: boolean;
  duration: number;
  onDurationChange: (seconds: number) => void;
}) {
  const Heading = standalone ? 'h2' : 'h3';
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
  const completionPct = characters.length > 0 ? Math.min(100, Math.round((typed.length / characters.length) * 100)) : 0;
  const durationLabel =
    duration === 30 ? c.timed : duration / 60 === 1 ? copy.minute : duration / 60 + ' ' + copy.minutes;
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
      onStart();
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
      className="scroll-mt-24 site-card p-5 sm:p-7 lg:p-8 flex flex-col justify-between"
    >
      {/* Workbench Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-100">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            SSC CHSL / CGL / RRB NTPC Skill Test
          </span>
          <Heading className="font-display font-bold text-xl sm:text-2xl text-slate-900 mt-1">{c.typingTitle}</Heading>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onLanguage && <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span>{typingEditorCopy.en.lang}</span>
            <select id="typingLanguage" className="site-field min-h-[44px] px-3 text-sm font-semibold"
              value={lang} disabled={started} onChange={event => onLanguage(event.target.value === 'hi' ? 'hi' : 'en')}>
              <option value="en">{typingEditorCopy.en.en}</option>
              <option value="hi">{typingEditorCopy.en.hi}</option>
            </select>
          </label>}
          {standalone && (
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
              <span>{copy.duration}</span>
              <select
                id="typingDuration"
                className="site-field min-h-[44px] px-3 text-sm font-semibold"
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
          <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
            {typed.length} / {characters.length} chars
          </span>
          <button
            id="typingRestartBtn"
            type="button"
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold transition-colors"
            onClick={restart}
          >
            {c.restart}
          </button>
        </div>
      </div>

      {/* Main 12-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-5 lg:gap-6 mt-6 items-stretch">
        {/* Live Metrics (top on mobile, top-right on desktop) */}
        <div className="order-1 lg:col-span-4 lg:col-start-9 lg:row-start-1 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Speed</div>
            <div className="font-mono font-bold tabular-nums text-2xl text-blue-600 mt-1">
              <span id="typingWpm">{metrics.wpm}</span>{' '}
              <span className="text-xs font-medium text-slate-600">WPM</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Accuracy</div>
            <div className="font-mono font-bold tabular-nums text-2xl text-[var(--status-success-text)] mt-1">
              <span id="typingAccuracy">{metrics.accuracy}</span>
              <span className="text-xs font-medium text-slate-600">%</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Time Left</div>
            <div className="font-mono font-bold tabular-nums text-2xl text-slate-900 mt-1">
              <span id="typingTimer">{timeLeft}</span>
              <span className="text-xs font-medium text-slate-600">s</span>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-center">
            <div className="text-[11px] font-medium text-slate-600 uppercase tracking-wide">Progress</div>
            <div className="font-mono font-bold tabular-nums text-2xl text-slate-900 mt-1">
              {completionPct}
              <span className="text-xs font-medium text-slate-600">%</span>
            </div>
          </div>
        </div>

        {/* Passage Display & Editor (center on mobile, 8-col workspace on desktop) */}
        <div className="order-2 lg:col-span-8 lg:col-start-1 lg:row-start-1 lg:row-span-2 flex flex-col gap-3.5">
          <div
            id="typingPassageDisplay"
            lang={lang}
            onClick={() => inputRef.current?.focus()}
            className="whitespace-pre-wrap break-words p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-sm sm:text-[15px] leading-[1.8] text-slate-600 select-none cursor-text"
            aria-label="Typing test passage"
          >
            {characters.map((character, index) => {
              const typedCharacter = typed[index];
              let spanClass: string | undefined;
              if (typedCharacter !== undefined) {
                spanClass =
                  typedCharacter === character
                    ? 'text-[var(--status-success-text)] font-semibold'
                    : 'text-[var(--status-danger-text)] bg-rose-100 rounded-sm font-semibold';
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

          <textarea
            id="typingInputArea"
            lang={lang}
            ref={inputRef}
            rows={4}
            maxLength={2000}
            placeholder={c.start}
            spellCheck="false"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            className="w-full flex-1 min-h-[124px] p-4 site-field focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-sm sm:text-[15px] leading-relaxed text-slate-900 placeholder-slate-500 outline-none resize-none transition-all"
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
        </div>

        {/* Qualifying Benchmarks & Keystroke Breakdown (bottom on mobile, bottom-right on desktop) */}
        <div className="order-3 lg:col-span-4 lg:col-start-9 lg:row-start-2 rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Qualifying Benchmarks
            </div>
            {EXAM_BENCHMARKS.map((benchmark) => {
              const pct = Math.min(100, Math.round((metrics.wpm / benchmark.targetWpm) * 100));
              const met = metrics.wpm >= benchmark.targetWpm;
              return (
                <div key={benchmark.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{benchmark.label}</span>
                    <span
                      className={`font-mono font-semibold ${met ? 'text-[var(--status-success-text)]' : 'text-slate-600'}`}
                    >
                      {metrics.wpm} / {benchmark.targetWpm} WPM
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${met ? 'bg-[var(--status-success-fill)]' : 'bg-blue-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-600">
              {[
                [copy.gross, gross],
                [copy.correct, counts.correctChars],
                [copy.errors, counts.typedChars - counts.correctChars],
                [copy.backspaces, backspaces],
              ].map(([name, value]) => (
                <div key={name} className="flex items-center justify-between gap-2">
                  <dt>{name}</dt>
                  <dd className="font-mono font-bold tabular-nums text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
            {standalone && <p className="text-xs leading-relaxed text-slate-600">{copy.method}</p>}
          </div>
        </div>
      </div>

      {/* Footer Strip */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-600">
          {durationLabel} &bull; {copy.instructions}
        </span>
        <a
          href={standalone ? ROUTES.home : ROUTES.typingTool}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] site-button text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <span>{standalone ? c.home : 'Open Full Typing Portal'}</span>{' '}
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </div>
  );
}
