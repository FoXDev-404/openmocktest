'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GraduatePageChrome } from '@/components/graduate/GraduatePageChrome';
import { RichText } from '@/components/RichText';
import { SscCglPaperRow } from '@/components/ssc-cgl/SscCglPaperRow';
import { ROUTES } from '@/config/routes';
import { getSscCglHubCopy } from '@/lib/ssc-cgl-copy';
import {
  sscCglShiftLaunchHref,
  type computeSscCglSectionBreakdown,
  type SscCglShiftItem,
} from '@/lib/ssc-cgl-hub';
import type { Lang, PublicQuestion } from '@/types/domain';

export type SscCglPaperPreview = {
  sections: ReturnType<typeof computeSscCglSectionBreakdown>;
  questions: PublicQuestion[];
  language: Lang;
};

export function SscCglPaperDetailClient({
  item,
  previews,
  related,
}: {
  item: SscCglShiftItem;
  previews: Record<Lang, SscCglPaperPreview | null>;
  related: SscCglShiftItem[];
}) {
  const [lang, setLang] = useState<Lang>('en');
  const c = getSscCglHubCopy(lang);
  const d = c.detail;
  const preview = previews[lang];
  const test = (lang === 'hi' ? item.hiTest : item.enTest) ?? item.enTest ?? item.hiTest;
  return (
    <GraduatePageChrome lang={lang} onLanguageChange={setLang} hubHref={ROUTES.sscCgl} footerExamCategory="ssc">
      <nav className="grad-breadcrumb" aria-label={d.paperLabel}>
        <Link href={ROUTES.sscCgl}>{c.bcSscCgl}</Link>
        <Link href={ROUTES.sscCglPyq}>{d.backToPapers}</Link>
        <span aria-current="page">{lang === 'hi' ? item.titleHi : item.titleEn}</span>
      </nav>
      <header className="grad-card p-5 sm:p-6">
        <p className="grad-authority">{d.paperLabel}</p>
        <h1 className="grad-hero-title mt-1">{lang === 'hi' ? item.fullTitleHi : item.fullTitleEn}</h1>
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div><dt>{d.paperLength}</dt><dd>{test?.totalQuestions ?? item.totalQuestions}</dd></div>
          <div><dt>{d.durationLabel}</dt><dd>{item.durationMin} {c.minWord}</dd></div>
          {test && (
            <>
              <div><dt>{d.correctMark}</dt><dd>+{Number(test.marksCorrect)}</dd></div>
              <div><dt>{d.wrongMark}</dt><dd>−{Number(test.marksWrong)}</dd></div>
            </>
          )}
        </dl>
        {!item.isComplete && <p className="mt-2 text-sm font-bold">{c.partialBadge}</p>}
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={d.availableLanguages}>
          {item.enTest && <Link href={sscCglShiftLaunchHref(item, 'en')} prefetch={false} className="grad-launch-btn">{d.attemptEnglish}</Link>}
          {item.hiTest && <Link href={sscCglShiftLaunchHref(item, 'hi')} prefetch={false} className="grad-launch-btn">{d.attemptHindi}</Link>}
        </div>
        <p className="mt-2 text-sm text-[var(--study-muted)]">{d.freePractice}</p>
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
            {related.map((shift) => <SscCglPaperRow key={shift.baseSlug} item={shift} pageLang={lang} />)}
          </div>
        </section>
      )}
    </GraduatePageChrome>
  );
}
