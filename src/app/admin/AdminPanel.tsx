'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { BarChart3, BookOpen, CalendarDays, Keyboard, ChevronRight, GraduationCap, History, LayoutDashboard, PanelsTopLeft, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { ResultHeader } from '@/components/ResultHeader';
import { ResultFooter } from '@/components/ResultFooter';
import { SignOutButton } from '@/components/dashboard/SignOutButton';
import { ROUTES } from '@/config/routes';
import { analyticsCopy, adminCatalogCopy, builderCopy, pageCopy, reportInboxCopy, typingEditorCopy, quizCalendarCopy, faqReviewCopy, staffCopy, questionBankCopy } from '@/lib/i18n';
import { TypingEditor } from './TypingEditor';
import { UsageAnalytics } from './UsageAnalytics';
import { StudentAccounts } from './StudentAccounts';
import { studentCopy } from '@/lib/i18n';
import { QuizCalendar } from './QuizCalendar';
import { PageBuilder } from './PageBuilder';
import { PaperBuilder } from './PaperBuilder';
import { QuestionBank } from './QuestionBank';
import { CatalogEditor } from './CatalogEditor';
import type { CatalogWorkspace } from '@/server/catalog-admin';
import { FaqReview, type FaqWorkspace } from './FaqReview';
import { teamRoles, type ChangeStatus, type StaffChange } from '@/lib/staff';
import type { StaffPageData } from '@/server/staff';
import type { Lang } from '@/types/domain';
import { updateTeam } from './actions';

type Team = NonNullable<StaffPageData['team']>;
const control = 'min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900';
const button = 'min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50';

function TeamAccess({ team, lang }: { team: Team; lang: Lang }) {
  const c = staffCopy[lang];
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<ChangeStatus>();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const date = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  });
  function submit(change: StaffChange, form: HTMLFormElement) {
    setStatus(undefined);
    start(async () => {
      try {
        const result = await updateTeam(change);
        setStatus(result);
        if (result === 'saved') form.reset();
      } catch {
        setStatus('failed');
      }
    });
  }
  function roleSelect(current: typeof teamRoles[number], label: string) {
    return (
      <select className={control} name="role" defaultValue={current} aria-label={label} disabled={pending}>
        {teamRoles.map(role => <option key={role} value={role}>{c.roles[role]}</option>)}
      </select>
    );
  }
  return (
    <>
      <section id="team" className="site-card scroll-mt-24 p-5 sm:p-6">
        <h2 className="text-xl font-extrabold">{c.team}</h2>
        <p className="mt-1 text-sm text-slate-600">{c.hint}</p>
        <form className="my-5 grid gap-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={event => {
          event.preventDefault();
          const form = event.currentTarget;
          const input = new FormData(form);
          const role = teamRoles.find(item => item === input.get('role'));
          if (role) submit({ mode: 'add', email: String(input.get('email')).trim(), role }, form);
        }}>
          <input className={control + ' min-w-0'} name="email" type="email" maxLength={255} autoComplete="off"
            placeholder={c.email} aria-label={c.email} required disabled={pending} />
          {roleSelect('reviewer', c.role)}
          <button className={button} disabled={pending}>{c.add}</button>
        </form>
        <FormFeedback
          tone={status === 'saved' ? 'success' : status ? 'error' : undefined}
          message={status ? c[status] : ''}
          className="font-bold"
        />
        {team.members.map(member => {
          const previous = member.role;
          const name = member.email ?? member.id;
          return (
            <div key={member.id + previous} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4">
              <div className="min-w-0">
                <p className="break-all text-sm font-bold">{name}</p>
                <p className="mt-1 text-sm text-slate-600">{c.roles[previous]}</p>
              </div>
              {previous !== 'super_admin' && (
                <form className="flex flex-wrap gap-2" onSubmit={event => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const selected = new FormData(form).get('role');
                  const role = teamRoles.find(item => item === selected);
                  if (role) submit({ mode: 'edit', id: member.id, previous, role }, form);
                }}>
                  {roleSelect(previous, c.role + ' · ' + name)}
                  <button className={button} disabled={pending}>{c.save}</button>
                  <button type="button" disabled={pending} className="min-h-11 px-2 text-sm font-bold text-rose-700"
                    onClick={async event => {
                      const form = event.currentTarget.form;
                      if (!form) return;
                      const confirmed = await confirm({
                        title: c.remove,
                        message: c.confirm + ' ' + name + '?',
                        confirmLabel: c.remove,
                        tone: 'danger',
                      });
                      if (confirmed) {
                        submit({ mode: 'edit', id: member.id, previous, role: null }, form);
                      }
                    }}>{c.remove}</button>
                </form>
              )}
            </div>
          );
        })}
      </section>
      <section id="activity" className="site-card scroll-mt-24 p-5 sm:p-6">
        <h2 className="mb-3 text-xl font-extrabold">{c.history}</h2>
        {!team.activity.length && <p className="text-sm text-slate-600">{c.empty}</p>}
        {team.activity.map(entry => (
          <div key={entry.id} className="border-t border-slate-200 py-3 text-sm">
            <p className="break-all font-bold">{entry.email ?? c.deleted}</p>
            <div className="my-1 flex items-center gap-2">
              {entry.previous ? c.roles[entry.previous] : c.none}
              <ChevronRight size={16} aria-hidden />
              {entry.next ? c.roles[entry.next] : c.none}
            </div>
            <p className="break-all text-slate-600">{entry.by ?? c.deleted} · {date.format(entry.at)}</p>
          </div>
        ))}
      </section>
      {confirmDialog}
    </>
  );
}

export function AdminPanel({ data, faq, workspace }: {
  data: StaffPageData; faq: FaqWorkspace | null; workspace: CatalogWorkspace | null;
}) {
  const { viewer, team, catalog } = data;
  const [lang, setLang] = useState(viewer.lang);
  const c = staffCopy[lang];
  const analytics = viewer.role === 'admin' || viewer.role === 'super_admin';
  const nav = [
    { href: '#overview', icon: LayoutDashboard, label: c.overview },
    ...(analytics ? [{ href: '#analytics', icon: BarChart3, label: analyticsCopy[lang].title }] : []),
    ...(analytics ? [{ href: '#students', icon: GraduationCap, label: studentCopy[lang].title }] : []),
    ...(workspace ? [{ href: '#catalog', icon: GraduationCap, label: adminCatalogCopy[lang].title }] : []),
    ...(workspace ? [{ href: '#question-reports', icon: MessageSquare, label: reportInboxCopy[lang].title }] : []),
    ...(workspace ? [{ href: '#questions', icon: BookOpen, label: questionBankCopy[lang].title }] : []),
    ...(workspace ? [{ href: '#paper-builder', icon: BookOpen, label: builderCopy[lang].title }] : []),
    ...(workspace ? [{ href: '#quiz-calendar', icon: CalendarDays, label: quizCalendarCopy[lang].title }] : []),
    ...(faq ? [{ href: '#typing-editor', icon: Keyboard, label: typingEditorCopy[lang].title }] : []),
    ...(faq ? [{ href: '#page-builder', icon: PanelsTopLeft, label: pageCopy[lang].title }] : []),
    ...(faq ? [{ href: '#faq-review', icon: MessageSquare, label: faqReviewCopy[lang].title }] : []),
    ...(team ? [{ href: '#team', icon: Users, label: c.team }, { href: '#activity', icon: History, label: c.history }] : []),
  ];
  const stats = [
    { label: c.exams, value: catalog.exams, icon: GraduationCap },
    { label: c.papers, value: catalog.published, icon: BookOpen },
    ...(team ? [{ label: c.people, value: team.members.length, icon: Users }] : []),
  ];
  return (
    <div lang={lang} className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <ResultHeader lang={lang} onLanguageChange={setLang} signInHref={ROUTES.login} userName={viewer.name || c.title} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
          <aside className="site-card mb-5 space-y-3 p-4 lg:sticky lg:top-24">
            <div className="flex items-center gap-3">
              <ShieldCheck className="shrink-0 text-blue-600" aria-hidden />
              <div className="flex-1"><p className="text-xs text-slate-600">{c.access}</p>
                <strong>{c.roles[viewer.role]}</strong></div>
              <SignOutButton compact lang={lang} />
            </div>
            <nav aria-label={c.title} className="flex gap-1 overflow-x-auto lg:flex-col">
              {nav.map(({ href, icon: Icon, label }) => (
                <a key={href} href={href} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-bold hover:bg-slate-100">
                  <Icon size={18} aria-hidden />{label}
                </a>
              ))}
            </nav>
            <Link href={ROUTES.dashboard} className="flex min-h-11 items-center gap-1 border-t border-slate-200 px-3 text-sm font-bold text-blue-700">
              {c.student}<ChevronRight size={16} aria-hidden />
            </Link>
          </aside>
          <div className="min-w-0 space-y-6">
            <h1 id="overview" className="scroll-mt-24 text-2xl font-extrabold">{c.title}</h1>
            <dl className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr">
              {stats.map(({ label, value, icon: Icon }) => (
                <div className="site-card p-5" key={label}>
                  <dt className="flex items-center gap-2 text-sm font-semibold text-slate-600"><Icon size={18} aria-hidden />{label}</dt>
                  <dd className="mt-2 text-3xl font-extrabold tabular-nums">{value.toLocaleString('en-IN')}</dd>
                </div>
              ))}
            </dl>
            {analytics && <UsageAnalytics lang={lang} />}
            {analytics && <StudentAccounts lang={lang} />}
            {workspace && <CatalogEditor workspace={workspace} lang={lang} />}
            {workspace && <QuestionBank workspace={workspace} lang={lang} />}
            {workspace && <PaperBuilder workspace={workspace} lang={lang} />}
            {workspace && <QuizCalendar lang={lang} />}
            {faq && <TypingEditor lang={lang} />}
            {faq && <PageBuilder lang={lang} />}
            {faq && <FaqReview key={faq.history[0]?.event.id ?? 'initial'} workspace={faq} lang={lang} />}
            {team && <TeamAccess team={team} lang={lang} />}
          </div>
        </div>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
