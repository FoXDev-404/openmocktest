'use client';

import { Fragment, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { mediaUrl } from '@/lib/page-media';
import Link from 'next/link';
import { ROUTES } from '@/config/routes';
import { pageCopy } from '@/lib/i18n';
import type { Layout, PageCard, Slot } from '@/lib/page-builder';
import type { Lang } from '@/types/domain';

export function ContentCard({ card, lang, preview = false }: { card: PageCard; lang?: Lang; preview?: boolean }) {
  const [locale, setLocale] = useState<Lang>('en');
  const language = lang ?? locale;
  const text = card[language];
  const theme = card.tone === 'navy' ? 'bg-[var(--site-navy)] text-white border-transparent' :
    card.tone === 'blue' ? 'bg-blue-50 text-slate-900 border-blue-100' : 'bg-white text-slate-900 border-slate-200';
  const button = 'mt-4 inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white';
  const image = card.image && mediaUrl(card.image.key);
  const body = <>
    {text.body && <p className="mt-2 whitespace-pre-line leading-relaxed">{text.body}</p>}
    {card.destination !== 'none' && (preview ? <span className={button}>{text.button}</span> :
      <Link className={button} href={ROUTES[card.destination]}>{text.button}</Link>)}
  </>;
  return <section lang={language} className={'rounded-2xl border p-5 sm:p-6 [overflow-wrap:anywhere] ' + theme + (card.centered ? ' text-center' : '')}>
    {image && card.image && <Image src={image} alt={card.image[language]} unoptimized width={1200} height={630}
      className="mb-4 max-h-72 w-full rounded-xl object-contain" />}
    {!lang && <button className="float-right ml-3 rounded-lg border px-2 py-1 text-sm font-bold"
      onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}>{pageCopy[language].switchLang}</button>}
    {card.expandable ? <details>
      <summary className="cursor-pointer text-lg font-bold">{text.title}</summary>
      {body}
    </details> : <>
      <h2 className="text-xl font-extrabold sm:text-2xl">{text.title}</h2>
      {body}
    </>}
  </section>;
}

export function PageSections({ value, lang, sections, afterSecond }: {
  value: Layout; lang?: Lang; afterSecond?: ReactNode; sections: Partial<Record<Slot, ReactNode>>;
}) {
  return value.blocks.map((block, index) => {
    if (block.type === 'section') return <Fragment key={block.id}>{sections[block.id]}{index === 1 ? afterSecond : null}</Fragment>;
    const card = <ContentCard card={block} lang={lang} />;
    return value.page === 'home' ? <div key={block.id} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{card}</div> :
      value.page === 'dashboard' ? <Fragment key={block.id}>{card}</Fragment> :
        <div key={block.id} className="my-6">{card}</div>;
  });
}

export function HubSections({ layout, lang, papers, guide }: {
  layout?: Layout; lang?: Lang; papers: ReactNode; guide: ReactNode;
}) {
  if (!layout) return <>{papers}{guide}</>;
  return <PageSections value={layout} lang={lang} sections={{ hubPapers: papers, hubInfo: guide }} />;
}
