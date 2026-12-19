'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GraduatePageChrome } from '@/components/graduate/GraduatePageChrome';
import { RichText } from '@/components/RichText';
import { SscGdPaperRow } from '@/components/ssc-gd/SscGdPaperRow';
import { ROUTES } from '@/config/routes';
import { getSscGdHubCopy } from '@/lib/ssc-gd-copy';
import {
  sscGdPaperMeta,
  sscGdShiftLaunchHref,
  type computeSscGdSectionBreakdown,
  type SscGdShiftItem,
} from '@/lib/ssc-gd-hub';
import type { Lang, PublicQuestion } from '@/types/domain';

export type SscGdPaperPreview = {
  sections: ReturnType<typeof computeSscGdSectionBreakdown>;
  questions: PublicQuestion[];
  language: Lang;
};

export function SscGdPaperDetailClient({
  item,
  previews,
  related,
}: {
  item: SscGdShiftItem;
  previews: Record<Lang, SscGdPaperPreview | null>;
  related: SscGdShiftItem[];
}) {
  const [lang, setLang] = useState<Lang>('en');
  const c = getSscGdHubCopy(lang);
  const d = c.detail;
  const preview = previews[lang];
  const meta = sscGdPaperMeta(item, lang);
  const enMeta = item.enTest ? sscGdPaperMeta(item, 'en') : null;
  const hiMeta = item.hiTest ? sscGdPaperMeta(item, 'hi') : null;
  const test = meta.test;
  const partDBadge = lang === 'hi' ? meta.partDLabelHi : meta.partDLabelEn;

  return (
    <GraduatePageChrome lang={lang} onLanguageChange={setLang} hubHref={ROUTES.sscGd} footerExamCategory="ssc">
      <nav className="grad-breadcrumb" aria-label={d.paperLabel}>
        <Link href={ROUTES.sscGd}>{c.bcSscGd}</Link>
        <Link href={ROUTES.sscGdPyq}>{d.backToPapers}</Link>
        <span aria-current="page">{lang === 'hi' ? item.titleHi : item.titleEn}</span>
      </nav>
      <header className="grad-card p-5 sm:p-6">
        <p className="grad-authority">{d.paperLabel}</p>
        <h1 className="grad-hero-title mt-1">{lang === 'hi' ? item.fullTitleHi : item.fullTitleEn}</h1>
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm tabular">
          <div><dt>{d.paperLength}</dt><dd>{meta.totalQuestions}</dd></div>
          <div><dt>{d.durationLabel}</dt><dd>{meta.durationMin} {c.minWord}</dd></div>
          {test && (
            <>
              <div><dt>{d.correctMark}</dt><dd>+{Number(test.marksCorrect)}</dd></div>
              <div><dt>{d.wrongMark}</dt><dd>−{Number(test.marksWrong)}</dd></div>
            </>
          )}
        </dl>
        <p className="mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold bg-[var(--grad-tint)] text-[var(--study-ink)]">
          {partDBadge}
        </p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={d.availableLanguages}>
          {item.enTest && enMeta && (
            <Link href={sscGdShiftLaunchHref(item, 'en')} prefetch={false} className="grad-launch-btn">
              {d.attemptEnglish} ({enMeta.totalQuestions} {c.questionsWord} · {enMeta.durationMin} {c.minWord})
            </Link>
          )}
          {item.hiTest && hiMeta && (
            <Link href={sscGdShiftLaunchHref(item, 'hi')} prefetch={false} className="grad-launch-btn">
              {d.attemptHindi} ({hiMeta.totalQuestions} {c.questionsWord} · {hiMeta.durationMin} {c.minWord})
            </Link>
          )}
        </div>
        <p className="mt-2 text-xs text-[var(--study-muted)]">{d.partDNote}</p>
        <p className="mt-1 text-sm text-[var(--study-muted)]">{d.freePractice}</p>
      </header>

      {preview && preview.sections.length > 0 && (
        <section className="grad-card grad-section p-5">
          <h2 id="pyq-paper-pattern-title" className="font-display text-base font-extrabold">{d.patternTitle}</h2>
          <div className="mt-3 overflow-x-auto" role="region" aria-labelledby="pyq-paper-pattern-title" tabIndex={0}>
            <table className="grad-table tabular">
              <thead>
                <tr>{d.patternCols.map((label) => <th key={label} scope="col">{label}</th>)}</tr>
              </thead>
              <tbody>
                {preview.sections.map((section) => (
                  <tr key={section.code}>
                    <td>
                      <strong>{section.name}</strong>
                      {section.topics.length > 0 && (
                        <p className="text-xs text-[var(--study-muted)]">{section.topics.join(' · ')}</p>
                      )}
                    </td>
                    <td>{section.questionCount}</td>
                    <td>{section.maxMarks}</td>
                    <td>{section.sharePercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="grad-card grad-section p-5">
        <h2 className="font-display text-base font-extrabold">{d.previewTitle}</h2>
        <p className="mt-1 text-sm text-[var(--study-muted)]">{d.previewSub}</p>
        {preview && preview.questions.length > 0 ? (
          <>
            <p className="mt-2 text-sm">{d.paperLanguage} · {preview.language === 'hi' ? c.langHi : c.langEn}</p>
            <ol lang={preview.language} className="mt-3 space-y-4">
              {preview.questions.map((question, index) => {
                const isHindi = preview.language === 'hi';
                const text = isHindi ? question.textHi ?? question.textEn : question.textEn ?? question.textHi;
                const passage = isHindi ? question.passageHi ?? question.passageEn : question.passageEn ?? question.passageHi;
                const options = isHindi ? question.optionsHi ?? question.optionsEn : question.optionsEn ?? question.optionsHi;
                return (
                  <li key={question.id} className="rounded-xl border border-[var(--study-line)] p-4">
                    <h3 lang={lang} className="mb-2 text-sm font-bold">{d.questionLabel} {index + 1}</h3>
                    {passage && <RichText html={passage} questionProse />}
                    <RichText html={text ?? ''} questionProse />
                    {question.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- Dataset diagrams are served from the configured image origin.
                      <img src={question.imageUrl} alt={d.diagramLabel} loading="lazy" className="my-2 h-auto max-w-full" />
                    )}
                    <ol className="mt-2 list-[upper-alpha] space-y-1 pl-6">
                      {options?.map((option, optionIndex) => (
                        <li key={optionIndex}><RichText html={option} questionProse /></li>
                      ))}
                    </ol>
                  </li>
                );
              })}
            </ol>
          </>
        ) : <p className="mt-3 text-sm">{d.previewEmpty}</p>}
      </section>

      {related.length > 0 && (
        <section className="grad-card grad-section p-5">
          <h2 className="font-display text-base font-extrabold">{d.relatedTitle}</h2>
          <p className="mt-1 text-sm text-[var(--study-muted)]">{d.relatedSub}</p>
          <div className="mt-3 space-y-2">
            {related.map((shift) => <SscGdPaperRow key={shift.baseSlug} item={shift} pageLang={lang} />)}
          </div>
        </section>
      )}
    </GraduatePageChrome>
  );
}
