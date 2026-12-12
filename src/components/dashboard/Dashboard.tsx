'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ResultHeader } from '@/components/ResultHeader';
import { ResultFooter } from '@/components/ResultFooter';
import { RichText } from '@/components/RichText';
import { EXAM_HUBS } from '@/config/exams';
import { API_ROUTES, ROUTES, resultPath } from '@/config/routes';
import { dashboardCopy } from '@/lib/i18n';
import type { DashboardData } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';

type Overview = Extract<DashboardData, { view: 'dashboard' }>;
type Bookmark = Extract<DashboardData, { view: 'bookmarks' }>['bookmarks'][number];
const card = 'bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden p-5 space-y-4';
const field = 'block w-full mt-1.5 rounded-lg border border-slate-300 bg-white p-2.5 font-normal';
const button =
  'rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-50';
const heading = 'text-lg font-extrabold text-slate-900';
const tabs = ['dashboard', 'weakChapters', 'bookmarks', 'settings'] as const;

function History({ data, lang }: { data: Overview; lang: Lang }) {
  const c = dashboardCopy[lang];
  const latest = data.attempts[0];
  const scores = data.attempts
    .slice()
    .reverse()
    .map((row) => (100 * row.score) / row.mock_tests.total_marks);
  const floor = Math.floor(Math.min(0, ...scores) / 25) * 25;
  const points = scores.map((score, i) => ({
    x: scores.length === 1 ? 315 : 42 + (553 * i) / (scores.length - 1),
    y: 12 + (130 * (100 - score)) / (100 - floor),
    score,
  }));
  const dates = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
  return (
    <>
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          [c.attempts, data.count],
          [c.accuracy, data.accuracy === null ? '—' : data.accuracy + '%'],
          [c.latest, latest ? latest.score + ' / ' + latest.mock_tests.total_marks : '—'],
        ].map(([label, value]) => (
          <div key={label} className={card}>
            <p className="text-sm font-bold text-slate-600">{label}</p>
            <p className="text-2xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      {latest && (
        <section className={card}>
          <h2 className={heading}>{c.trend}</h2>
          <svg
            role="img"
            aria-label={c.trend + ' ' + scores.map((s) => s.toFixed(1) + '%').join(', ')}
            viewBox="0 0 610 160"
            className="w-full max-h-60"
          >
            {[100, 50, 0, ...(floor < 0 ? [floor] : [])].map((n) => (
              <g key={n} transform={'translate(0 ' + (12 + (130 * (100 - n)) / (100 - floor)) + ')'}>
                <text y="5" fill="#475569" fontSize="14">
                  {n}
                </text>
                <path d="M42 0 H595" stroke="#cbd5e1" />
              </g>
            ))}
            <polyline
              points={points.map((p) => p.x + ',' + p.y).join(' ')}
              fill="none"
              stroke="#0f766e"
              strokeWidth="3"
            />
            {points.map((p) => (
              <circle key={p.x} cx={p.x} cy={p.y} r="4" fill="#0f766e">
                <title>{p.score.toFixed(1)}%</title>
              </circle>
            ))}
          </svg>
        </section>
      )}
      <section className={card}>
        <h2 className={heading}>{c.recent}</h2>
        {!latest && <p>{c.empty}</p>}
        {data.attempts.map(({ id, mock_tests: test, submitted_at, score, delta }) => (
          <Link
            key={id}
            href={resultPath(test.slug) + '?attempt=' + encodeURIComponent(id)}
            className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 hover:text-teal-700"
          >
            <div>
              <strong>{lang === 'hi' ? test.title_hi : test.title_en}</strong>
              <time className="block text-sm text-slate-500" dateTime={submitted_at}>
                {dates.format(new Date(submitted_at))}
              </time>
            </div>
            <div className="sm:text-right">
              <strong>
                {score} / {test.total_marks}
              </strong>
              {delta !== null && (
                <p className={delta < 0 ? 'text-sm text-rose-700' : 'text-sm text-teal-700'}>
                  {c.delta} {delta > 0 ? '+' : ''}
                  {delta}
                </p>
              )}
            </div>
          </Link>
        ))}
      </section>
    </>
  );
}

function useSave(lang: Lang) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<'saved' | 'error' | null>(null);
  async function save(url: string, method: string, body: object) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      if (method === 'DELETE') {
        window.location.replace(ROUTES.home);
        return;
      }
      setMessage('saved');
      router.refresh();
    } catch {
      setMessage('error');
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    save,
    status: (
      <span className="text-sm font-semibold" role="status">
        {message && dashboardCopy[lang][message]}
      </span>
    ),
  };
}

function SavedQuestion({ item, lang }: { item: Bookmark; lang: Lang }) {
  const { question: q } = item;
  const c = dashboardCopy[lang];
  const { busy, save, status } = useSave(lang);
  if (!q)
    return (
      <article className={card}>
        {c.missing}
        <p>{item.note}</p>
      </article>
    );
  const hi = lang === 'hi' && Boolean(q.textHi);
  const passage = hi ? (q.passageHi ?? q.passageEn) : q.passageEn ?? q.passageHi;
  const questionText = hi ? q.textHi ?? q.textEn : q.textEn ?? q.textHi;
  const options = hi ? (q.optionsHi ?? q.optionsEn) : q.optionsEn ?? q.optionsHi;
  return (
    <article className={card}>
      {passage && <RichText html={passage} />}
      <RichText html={questionText ?? ''} className="font-bold" />
      {q.imageUrl && (
        <Image
          unoptimized
          width={480}
          height={270}
          className="max-w-full h-auto"
          src={q.imageUrl}
          alt={c.image}
        />
      )}
      <ol className="list-decimal pl-6 space-y-2">
        {(options ?? []).map((option, i) => (
          <li key={i}>
            <RichText html={option} />
          </li>
        ))}
      </ol>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save(API_ROUTES.bookmarks, 'POST', {
            questionId: item.question_id,
            note: new FormData(event.currentTarget).get('note') || null,
          });
        }}
      >
        <label className="block text-sm font-bold">
          {c.note}
          <textarea name="note" maxLength={500} className={field} defaultValue={item.note ?? ''} />
        </label>
        <button disabled={busy} className={button}>
          {c.save}
        </button>{' '}
        {status}
      </form>
    </article>
  );
}

function Settings({ profile, lang }: { profile: DashboardData['profile']; lang: Lang }) {
  const c = dashboardCopy[lang];
  const { busy, save, status } = useSave(lang);
  const choices = {
    category: ['UR', 'OBC', 'EWS', 'SC', 'ST'].map((value) => [value, value]),
    target_exam_slug: EXAM_HUBS.map((exam) => [exam.id, exam.name]),
    preferred_lang: [
      ['en', c.english],
      ['hi', c.hindi],
    ],
    part_d_choice: [
      ['english', c.english],
      ['hindi', c.hindi],
    ],
  };
  return (
    <section className={card}>
      <form
        className="grid sm:grid-cols-2 gap-5 text-sm font-bold"
        onSubmit={(event) => {
          event.preventDefault();
          const body = Object.fromEntries(
            Array.from(new FormData(event.currentTarget), ([key, value]) => [
              key,
              String(value).trim() || null,
            ]),
          );
          void save(API_ROUTES.profile, 'PATCH', body);
        }}
      >
        {(['display_name', 'state'] as const).map((name) => (
          <label key={name}>
            {c[name]}
            <input
              className={field}
              name={name}
              maxLength={name === 'state' ? 60 : 80}
              defaultValue={profile[name] ?? ''}
            />
          </label>
        ))}
        {(Object.keys(choices) as (keyof typeof choices)[]).map((name) => (
          <label key={name}>
            {c[name]}
            <select className={field} name={name} defaultValue={profile[name] ?? ''}>
              {name !== 'preferred_lang' && <option value="">—</option>}
              {choices[name].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div>
          <button disabled={busy} className={button}>
            {c.save}
          </button>{' '}
          {status}
        </div>
      </form>
      <div className="border-t pt-4">
        <button
          disabled={busy}
          className="text-rose-700 font-bold hover:underline"
          onClick={() => {
            if (window.confirm(c.confirm)) void save(API_ROUTES.profile, 'DELETE', { confirm: true });
          }}
        >
          {c.deleteAccount}
        </button>
      </div>
    </section>
  );
}

export function Dashboard({ data }: { data: DashboardData }) {
  const [override, setLang] = useState<Lang>();
  const lang = override ?? data.profile.preferred_lang ?? 'en';
  const c = dashboardCopy[lang];
  return (
    <div lang={lang} className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <ResultHeader
        lang={lang}
        onLanguageChange={setLang}
        signInHref={ROUTES.login}
        userName={data.profile.display_name || c.dashboard}
      />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <nav aria-label={c.dashboard} className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link
              key={tab}
              href={ROUTES[tab]}
              aria-current={tab === data.view ? 'page' : undefined}
              className={
                tab === data.view ? button : 'rounded-xl px-4 py-2.5 text-sm font-bold hover:bg-slate-200'
              }
            >
              {c[tab]}
            </Link>
          ))}
        </nav>
        <h1 className="text-2xl font-extrabold">{c[data.view]}</h1>
        {data.view === 'dashboard' && <History lang={lang} data={data} />}
        {data.view === 'weakChapters' && (
          <section className={card}>
            <p>{c.minimum}</p>
            {!data.chapters.length && <p>{c.none}</p>}
            {data.chapters.map((row) => (
              <div key={row.chapter_id} className="flex flex-wrap justify-between gap-3 border-t pt-4">
                <strong>{lang === 'hi' ? row.chapters.name_hi : row.chapters.name_en}</strong>
                <span>
                  {c.attempted} {row.attempted} · {c.wrong} {row.wrong} · {c.skipped} {row.unattempted}
                </span>
              </div>
            ))}
          </section>
        )}
        {data.view === 'bookmarks' &&
          (data.bookmarks.length ? (
            data.bookmarks.map((item) => <SavedQuestion key={item.question_id} item={item} lang={lang} />)
          ) : (
            <p className={card}>{c.noBookmarks}</p>
          ))}
        {data.view === 'settings' && <Settings lang={lang} profile={data.profile} />}
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
