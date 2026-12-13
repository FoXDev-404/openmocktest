'use client';
import { useState } from 'react';
import { hubCopy as c } from '@/lib/i18n';

function formatDotDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function Notification() {
  const [tab, setTab] = useState('dates'),
    [dob, setDob] = useState(''),
    [checked, setChecked] = useState(false),
    [category, setCategory] = useState('ur');
  const earliest =
    String(
      1993 -
        (category.startsWith('pwbd') ? 10 : 0) -
        (category.endsWith('obc') ? 3 : category.endsWith('scst') ? 5 : 0),
    ) + '-01-02';

  return (
    <section id="notification-hub" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="max-w-3xl">
        <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
          {c.verifiedOfficial2026NotificationData}
        </span>
        <h2 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {c.officialCen062025NotificationHub}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">{c.everyVerifiedDate5810Post}</p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          data-ntab="dates"
          onClick={() => setTab('dates')}
          aria-pressed={tab === 'dates'}
          className={
            tab === 'dates'
              ? 'ntab-btn rounded-xl bg-navy-800 px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white shadow-sm transition'
              : 'ntab-btn rounded-xl border border-slate-200 bg-white px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-600 transition hover:text-slate-900'
          }
        >
          {c.aImportantDates}
        </button>
        <button
          type="button"
          data-ntab="vacancies"
          onClick={() => setTab('vacancies')}
          aria-pressed={tab === 'vacancies'}
          className={
            tab === 'vacancies'
              ? 'ntab-btn rounded-xl bg-navy-800 px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white shadow-sm transition'
              : 'ntab-btn rounded-xl border border-slate-200 bg-white px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-600 transition hover:text-slate-900'
          }
        >
          {c.b5810VacanciesPayMedical}
        </button>
        <button
          type="button"
          data-ntab="changes"
          onClick={() => setTab('changes')}
          aria-pressed={tab === 'changes'}
          className={
            tab === 'changes'
              ? 'ntab-btn rounded-xl bg-navy-800 px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white shadow-sm transition'
              : 'ntab-btn rounded-xl border border-slate-200 bg-white px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-600 transition hover:text-slate-900'
          }
        >
          {c.cWhatChanged}
        </button>
        <button
          type="button"
          data-ntab="eligibility"
          onClick={() => setTab('eligibility')}
          aria-pressed={tab === 'eligibility'}
          className={
            tab === 'eligibility'
              ? 'ntab-btn rounded-xl bg-navy-800 px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white shadow-sm transition'
              : 'ntab-btn rounded-xl border border-slate-200 bg-white px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-600 transition hover:text-slate-900'
          }
        >
          {c.dEligibilityDobCheckerFeeRefund}
        </button>
      </div>
      <div
        id="ntab-dates"
        className={
          tab === 'dates'
            ? 'ntab-panel mt-5 site-card p-5 sm:p-6 shadow-card animate-fade-slide'
            : 'hidden'
        }
      >
        <div className="overflow-x-auto">
          <table className="site-table w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">{c.cen062025Event}</th>
                <th className="px-4 py-3 font-semibold">{c.officialDateWindow}</th>
                <th className="px-4 py-3 font-semibold">{c.status}</th>
              </tr>
            </thead>
            <tbody>
              {c.schedule.map(([name, date]) => (
                <tr key={name} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-semibold">{name}</td>
                  <td className="px-4 py-3">{date}</td>
                  <td className="px-4 py-3 text-emerald-700">{c.complete}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <a
          className="block p-4 text-blue-700"
          href="https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-CBT1_ObjectionTracker.pdf"
        >
          {c.rrbDates}
        </a>
      </div>
      <div
        id="ntab-vacancies"
        className={tab === 'vacancies' ? 'ntab-panel mt-5 space-y-5 animate-fade-slide' : 'hidden'}
      >
        <div className="overflow-x-auto site-card shadow-card">
          <table className="site-table w-full text-left text-sm">
            <thead>
              <tr>
                {c.columns.map((v) => (
                  <th className="px-4 py-3" key={v}>
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.posts.map((row) => (
                <tr key={row[0]} className="border-t">
                  {row.map((v) => (
                    <td key={v} className="px-4 py-3">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div
        id="ntab-changes"
        className={tab === 'changes' ? 'ntab-panel mt-5 space-y-5 animate-fade-slide' : 'hidden'}
      >
        <div className="site-card p-5 shadow-card">
          <p>{c.change}</p>
          <a
            className="text-blue-700"
            href="https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-Corrigendum1.pdf"
          >
            {c.correction}
          </a>
        </div>
      </div>
      <div
        id="ntab-eligibility"
        className={tab === 'eligibility' ? 'ntab-panel mt-5 space-y-5 animate-fade-slide' : 'hidden'}
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 site-card p-5 sm:p-6 shadow-card">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
              {c.cutOffDate01012026}
            </span>
            <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
              {c.interactiveAgeDobEligibilityChecker}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{c.standardAgeLimitIs1833}</p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="dob-input" className="block text-xs font-semibold text-slate-700">
                  {c.yourDateOfBirth}
                </label>
                <input
                  id="dob-input"
                  value={dob}
                  onChange={(e) => {
                    setDob(e.target.value);
                    setChecked(false);
                  }}
                  type="date"
                  className="mt-1 w-full site-field px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="dob-cat" className="block text-xs font-semibold text-slate-700">
                  {c.category}
                </label>
                <select
                  id="dob-cat"
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setChecked(false);
                  }}
                  className="mt-1 w-full site-field px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
                >
                  <option value="ur">{c.urEws1833Yrs}</option>
                  <option value="obc">{c.obcNcl1836Yrs3}</option>
                  <option value="scst">{c.scSt1838Yrs5}</option>
                  <option value="pwbd_ur">{c.pwbdUrEws1843Yrs}</option>
                  <option value="pwbd_obc">{c.pwbdObcNcl1846Yrs}</option>
                  <option value="pwbd_scst">{c.pwbdScSt1848Yrs}</option>
                </select>
              </div>
            </div>

            <button
              id="check-dob-btn"
              disabled={!dob}
              onClick={() => setChecked(true)}
              type="button"
              className="mt-4 w-full rounded-xl bg-navy-800 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {c.checkEligibilityAsOn0101}
            </button>

            <div
              id="dob-result"
              className={
                checked
                  ? `mt-4 flex flex-wrap items-center gap-2 rounded-2xl border p-4 text-xs animate-fade-slide ${
                      dob >= earliest && dob <= '2008-01-01'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`
                  : 'hidden'
              }
            >
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider ${
                  dob >= earliest && dob <= '2008-01-01'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {dob >= earliest && dob <= '2008-01-01' ? 'ELIGIBLE' : 'INELIGIBLE'}
              </span>
              <span>
                {dob >= earliest && dob <= '2008-01-01' ? c.inRange : c.outRange} (
                {formatDotDate(earliest)} – 01.01.2008)
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-slate-700">
              <strong>{c.educationRule}</strong> {c.bachelorSDegreeFromARecognized}{' '}
              <strong>{c.onOrBefore27112025}</strong>
              {c.finalYearStudentsAwaitingResultsAre} <strong>{c.ineligible}</strong>.
            </div>
          </div>

          <div className="lg:col-span-5 site-card p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                {c.cbt1AttendanceRefund}
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                {c.applicationFeeRefundRules}
              </h3>
              <div className="mt-4 space-y-3 text-xs">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{c.generalObcEwsMale}</span>
                    <span className="font-mono text-blue-700">₹500</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    <strong>{c.text400Refunded}</strong> {c.lessBankChargesAfterAppearingIn}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{c.scStExsmPwbdFemaleTransgender}</span>
                    <span className="font-mono text-emerald-700">₹250</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    <strong>{c.text250FullRefund}</strong> {c.lessBankChargesAfterAppearingIn}
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-4 text-[11px] text-slate-500">
              {c.refundsAreCreditedDirectlyToThe} <strong>{c.registeredBankAccount}</strong>{' '}
              {c.afterCbt1AttendanceVerification}
            </p>
          </div>
        </div>
      </div>
      <a
        className="mt-4 inline-block text-sm font-bold text-blue-700"
        href="https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-CEN.pdf"
      >
        {c.notice}
      </a>
    </section>
  );
}
