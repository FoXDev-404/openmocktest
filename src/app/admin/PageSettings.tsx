'use client';

import { FormField } from '@/components/FormField';
import { formErrorCopy, pageCopy, questionBankCopy } from '@/lib/i18n';
import { isStudentPage, type Layout } from '@/lib/page-builder';
import type { Lang } from '@/types/domain';

const field = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal';
const blank = { badge: '', heading: '', highlight: '', intro: '', searchButton: '' };
const limits = { badge: 80, heading: 80, highlight: 60, intro: 300, searchButton: 24 };
const heroKeys = ['badge', 'heading', 'highlight', 'intro', 'searchButton'] as const;

export function PageSettings({ value, lang, editable, change, showErrors = false }: {
  value: Layout; lang: Lang; editable: boolean; change: (next: Layout) => void; showErrors?: boolean;
}) {
  const c = pageCopy[lang];
  const errCopy = formErrorCopy[lang];
  const { page, hero, seo } = value;
  const fieldErrors: Record<string, string> = {};
  if (showErrors && seo) {
    if (!seo.title.trim()) fieldErrors['seo.title'] = errCopy.required;
    if (!seo.description.trim()) fieldErrors['seo.description'] = errCopy.required;
  }
  if (showErrors && hero) {
    for (const l of ['en', 'hi'] as const) {
      for (const key of heroKeys) {
        if (!hero[l][key].trim()) fieldErrors[`hero.${l}.${key}`] = errCopy.required;
      }
    }
  }
  const firstErrorField = Object.keys(fieldErrors)[0] ?? null;

  if (page === 'login') {
    return (
      <FormField label={c.loginTheme} labelClassName="text-sm font-semibold">
        {(controlProps) => (
          <select {...controlProps} className={field} disabled={!editable} value={value.loginTheme ?? 'classic'}
            onChange={event => change({ ...value, loginTheme: event.target.value === 'ocean' ? 'ocean' : 'classic' })}>
            <option value="classic">{c.classic}</option>
            <option value="ocean">{c.ocean}</option>
          </select>
        )}
      </FormField>
    );
  }
  if (isStudentPage(page)) {
    const style = value.studentStyle ?? { compact: false, accent: false };
    return <fieldset disabled={!editable} className="flex flex-wrap gap-4 rounded-xl border bg-slate-50 p-4 text-sm font-semibold">
      {(['compact', 'accent'] as const).map(key => <label key={key} className="flex items-center gap-2">
        <input type="checkbox" checked={style[key]}
          onChange={event => change({ ...value, studentStyle: { ...style, [key]: event.target.checked } })} />
        {c[key]}
      </label>)}
    </fieldset>;
  }
  return <fieldset disabled={!editable} className="min-w-0 space-y-3 rounded-xl border bg-slate-50 p-4 text-sm font-semibold">
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={!!seo} onChange={e => change({ ...value, seo: e.target.checked ? { title: '', description: '' } : undefined })} />
      {c.seoEnable}
    </label>
    {seo && <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <FormField label={c.seoTitle} required error={fieldErrors['seo.title']} alert={firstErrorField === 'seo.title'}>
          {(controlProps) => (
            <input {...controlProps} className={field} maxLength={90} value={seo.title}
              onChange={e => change({ ...value, seo: { ...seo, title: e.target.value } })} />
          )}
        </FormField>
        <FormField label={c.seoDescription} required error={fieldErrors['seo.description']} alert={firstErrorField === 'seo.description'}>
          {(controlProps) => (
            <textarea {...controlProps} className={field} rows={3} maxLength={200} value={seo.description}
              onChange={e => change({ ...value, seo: { ...seo, description: e.target.value } })} />
          )}
        </FormField>
      </div>
      <div className="min-w-0 rounded-xl bg-white p-4 [overflow-wrap:anywhere]">
        <p className="text-xs text-slate-600">{c.seo}</p>
        <p className="mt-3 text-lg text-blue-800">{seo.title}</p>
        <p className="mt-1 font-normal text-slate-600">{seo.description}</p>
      </div>
    </div>}
    {page === 'home' && <label className="flex items-center gap-2">
      <input type="checkbox" checked={!!hero}
        onChange={e => change({ ...value, hero: e.target.checked ? { en: blank, hi: blank } : undefined })} />
      {c.heroEnable}
    </label>}
    {hero && <div className="grid gap-4 sm:grid-cols-2">
      {(['en', 'hi'] as const).map(l => <div className="min-w-0 space-y-2" key={l}>
        <strong>{c.hero} · {questionBankCopy[lang][l]}</strong>
        {heroKeys.map(key => {
          const errKey = `hero.${l}.${key}`;
          return (
            <FormField key={key} label={`${c[key]} · ${l.toUpperCase()}`} required error={fieldErrors[errKey]} alert={firstErrorField === errKey}>
              {(controlProps) => (
                <textarea {...controlProps} lang={l} rows={key === 'intro' ? 3 : 1} maxLength={limits[key]} className={field}
                  value={hero[l][key]} onChange={e => change({ ...value, hero: {
                    ...hero, [l]: { ...hero[l], [key]: e.target.value },
                  } })} />
              )}
            </FormField>
          );
        })}
        <div lang={l} className="space-y-2 rounded-xl bg-white p-4 [overflow-wrap:anywhere]">
          <p className="text-xs uppercase text-blue-700">{hero[l].badge}</p>
          <p className="text-2xl font-extrabold">{hero[l].heading} <span className="text-blue-700">{hero[l].highlight}</span></p>
          <p className="font-normal text-slate-600">{hero[l].intro}</p>
          <span className="inline-block max-w-full rounded-lg bg-blue-700 px-3 py-2 text-white">{hero[l].searchButton}</span>
        </div>
      </div>)}
    </div>}
  </fieldset>;
}
