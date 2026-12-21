import { HOME_FAQS } from '@/config/home';
import type { FaqContent } from './faq-review';

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
}

/** Verify the rendered accordion separately from JSON-LD and hydration data. */
export function verifyFaqHtml(html: string, id: number, content: FaqContent | null) {
  const accordion = html.split('id="faqAccordion"')[1]?.split('</section>')[0];
  if (!accordion?.startsWith(` data-faq-release="${id}"`)) return false;
  const rows = accordion.split('class="faq-item ').slice(1);
  const expected = content ? [
    { question: content.questionEn, answer: content.answerEn },
    { question: content.questionHi, answer: content.answerHi },
    ...HOME_FAQS.slice(1),
  ] : HOME_FAQS;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: expected.map(({ question, answer }) => ({
      '@type': 'Question', name: question.replace(/^\d+\.\s*/, ''),
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
  const json = JSON.stringify(structured).replaceAll('<', '\\u003c');
  return html.includes(`<script type="application/ld+json">${json}</script>`) &&
    rows.length === expected.length && expected.every(({ question, answer }, index) =>
      rows[index]?.includes('>' + escapeText(question) + '</span>') &&
      rows[index]?.includes('>' + escapeText(answer) + '</p>'));
}
