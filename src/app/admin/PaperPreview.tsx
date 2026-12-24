'use client';

import Image from 'next/image';
import { useState } from 'react';
import { RichText } from '@/components/RichText';
import { PaperPreviewStatusTile } from '@/components/status/StatusIndicators';
import { filterQuestionsForPartD, paperHasPartDVariants } from '@/lib/cbt';
import { adminCatalogCopy, builderCopy, questionBankCopy } from '@/lib/i18n';
import type { PaperDraft, PickedQuestion } from '@/lib/paper-builder';
import type { Lang, PartDChoice } from '@/types/domain';

const control = 'rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40';

export function PaperPreview({ paper, items, lang, close }: {
  paper: PaperDraft; items: PickedQuestion[]; lang: Lang; close: () => void;
}) {
  const c = builderCopy[lang];
  const bank = questionBankCopy[lang];
  const [language, setLanguage] = useState(paper.language ?? lang);
  const [part, setPart] = useState<PartDChoice>('hindi');
  const [index, jump] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | undefined>>({});
  const list = filterQuestionsForPartD(items, part);
  const row = list[index];
  const hi = row?.partDVariant ? row.partDVariant === 'hindi' : language === 'hi';
  const body = hi ? row?.textHi : row?.textEn;
  const options = hi ? row?.optionsHi : row?.optionsEn;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <button className={control} onClick={close}>{c.edit}</button>
      {!paper.language && <select className={control} aria-label={c.language} value={language}
        onChange={e => setLanguage(e.target.value === 'hi' ? 'hi' : 'en')}>
        <option value="en">{bank.en}</option><option value="hi">{bank.hi}</option>
      </select>}
      {paperHasPartDVariants(items) && <label className="text-sm">{c.part}
        <select className={control} value={part} onChange={e => {
          setPart(e.target.value === 'english' ? 'english' : 'hindi'); jump(0);
        }}><option value="hindi">{bank.hi}</option><option value="english">{bank.en}</option></select>
      </label>}
    </div>
    <div className="rounded-xl bg-[var(--site-navy)] p-4 font-bold text-white [overflow-wrap:anywhere]">
      {language === 'hi' ? paper.titleHi : paper.titleEn}
      <span className="block text-xs font-normal">+{paper.marksCorrect} / −{paper.marksWrong} · {list.length} {list.length === 1 ? bank.question : adminCatalogCopy[lang].questionCount}</span>
    </div>
    {!row ? <p>{c.empty}</p> : <>
      <div className="flex max-h-28 flex-wrap gap-1 overflow-auto">
        {list.map((item, i) => (
          <PaperPreviewStatusTile
            key={item.id}
            questionNumber={i + 1}
            questionLabel={bank.question}
            answered={answers[item.id] !== undefined}
            current={i === index}
            lang={lang}
            onClick={() => jump(i)}
          />
        ))}
      </div>
      <p className="font-bold">{row.sectionCode} · {bank.question} {index + 1} / {list.length}</p>
      <div lang={hi ? 'hi' : 'en'} className="space-y-3 [overflow-wrap:anywhere]">
        <RichText html={(hi ? row.passageHi : row.passageEn) ?? ''} questionProse />
        <RichText html={body ?? ''} questionProse />
        {row.imageUrl && <Image unoptimized width={640} height={256} src={row.imageUrl} alt={bank.question + ' ' + (index + 1)}
          className="max-h-64 max-w-full rounded-xl border border-slate-200 bg-white object-contain" />}
        {!body || !options ? <p className="text-amber-800">{c.translation}</p> : options.map((option, i) =>
          <label key={i} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50">
            <input type="radio" name="preview-option" checked={answers[row.id] === i}
              onChange={() => setAnswers({ ...answers, [row.id]: i })} />
            <RichText html={option} questionProse className="min-w-0 flex-1" />
          </label>)}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <button className={control} onClick={() => jump(index - 1)} disabled={!index}>{bank.previous}</button>
        <button className={control} onClick={() => setAnswers({ ...answers, [row.id]: undefined })}>{c.clear}</button>
        <button className={control} onClick={() => jump(index + 1)} disabled={index + 1 === list.length}>{bank.next}</button>
      </div>
    </>}
  </div>;
}
