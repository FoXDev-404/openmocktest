'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ResultHeader } from '@/components/ResultHeader';
import { ResultFooter } from '@/components/ResultFooter';
import { RichText } from '@/components/RichText';
import { EXAM_HUBS } from '@/config/exams';
import { API_ROUTES, ROUTES } from '@/config/routes';
import { dashboardCopy } from '@/lib/i18n';
import type { DashboardData } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';
import { AttemptsTable } from './AttemptsTable';
import { DashboardSidebar } from './DashboardSidebar';
import { Overview } from './Overview';

type Bookmark = Extract<DashboardData, { view: 'bookmarks' }>['bookmarks'][number];
const card = 'site-card overflow-hidden p-5 space-y-4';
const field = 'block w-full mt-1.5 site-field p-2.5 font-normal';
const button = 'site-button px-5 py-2.5 text-sm font-bold disabled:opacity-50';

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
      <RichText html={questionText ?? ''} questionProse className="font-bold" />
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
            <RichText html={option} questionProse />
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
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);
  const c = dashboardCopy[lang];
  const userName = data.profile.display_name?.trim() || c.personalWorkspace;
  const viewHeading =
    data.view === 'weakChapters'
      ? c.weakChapters
      : data.view === 'bookmarks'
        ? c.bookmarks
        : data.view === 'settings'
          ? c.settings
          : c.dashboard;
  return (
    <div lang={lang} className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <ResultHeader
        lang={lang}
        onLanguageChange={setLang}
        signInHref={ROUTES.login}
        userName={data.profile.display_name || c.dashboard}
      />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
          <DashboardSidebar lang={lang} userName={userName} view={data.view} />
          <div className="min-w-0 space-y-6">
            {data.view === 'dashboard' && <Overview data={data} lang={lang} />}
            {data.view === 'tests' && (
              <>
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">{c.myTests}</h1>
                  <p className="mt-1 text-slate-600">{c.myTestsIntro}</p>
                </div>
                <AttemptsTable attempts={data.attempts} lang={lang} title={null} />
              </>
            )}
            {data.view === 'weakChapters' && (
              <>
                <h1 className="text-2xl font-extrabold text-slate-900">{viewHeading}</h1>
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
              </>
            )}
            {data.view === 'bookmarks' && (
              <>
                <h1 className="text-2xl font-extrabold text-slate-900">{viewHeading}</h1>
                {data.bookmarks.length ? (
                  data.bookmarks.map((item) => <SavedQuestion key={item.question_id} item={item} lang={lang} />)
                ) : (
                  <p className={card}>{c.noBookmarks}</p>
                )}
              </>
            )}
            {data.view === 'settings' && (
              <>
                <h1 className="text-2xl font-extrabold text-slate-900">{viewHeading}</h1>
                <Settings lang={lang} profile={data.profile} />
              </>
            )}
          </div>
        </div>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
