'use client';

import { useState } from 'react';
import { Accordion, AccordionItem } from '@/components/a11y';
import type { HomeFaq } from '@/config/home';

export function FaqSection({ faqs, releaseId }: { faqs: readonly HomeFaq[]; releaseId?: number }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faq" className="scroll-mt-20 py-16 sm:py-20 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-blue-600 mb-2">
            Got Questions?
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <Accordion id="faqAccordion" data-faq-release={releaseId} className="space-y-3.5">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <AccordionItem
                key={index}
                isOpen={isOpen}
                onToggle={() => setOpenIndex((current) => (current === index ? -1 : index))}
                lang={faq.lang}
                headingLevel="h3"
                className="faq-item rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
                triggerClassName={`faq-trigger w-full px-5 sm:px-6 ${
                  index === 0 ? 'py-4.5 py-4' : 'py-4'
                } text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors`}
                panelClassName="faq-content"
                trigger={
                  <>
                    <span className="font-display font-bold text-slate-900 text-sm sm:text-base">
                      {faq.question}
                    </span>
                    <svg
                      aria-hidden="true"
                      className="faq-chevron w-5 h-5 text-slate-400 shrink-0 transition-transform duration-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </>
                }
              >
                <p className="px-5 sm:px-6 pb-5 text-slate-600 text-sm leading-relaxed">
                  {faq.answer}
                </p>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </section>
  );
}
