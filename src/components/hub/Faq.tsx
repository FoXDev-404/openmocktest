'use client';
import { useState } from 'react';
import { hubCopy as c } from '@/lib/i18n';

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faqs" className="border-t border-slate-200 bg-white py-14 scroll-mt-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {c.cen062025Helpdesk}
          </span>
          <h2 className="mt-2.5 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {c.frequentlyAskedQuestions2026}
          </h2>
        </div>
        <div id="faq-list" className="mt-8 space-y-3">
          {c.faq.map(([question, answer], i) => (
            <div
              key={question}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70"
            >
              <button
                type="button"
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-bold text-slate-900"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? -1 : i)}
              >
                <span>{question}</span>
                <span className="font-mono text-lg text-slate-500">{open === i ? '−' : '+'}</span>
              </button>
              <p hidden={open !== i} className="px-5 pb-5 text-sm leading-relaxed text-slate-600">
                {answer}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
