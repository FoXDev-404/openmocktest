import type { OptionIndex } from '@/types/domain';

export type HeroPreviewQuestion = {
  subject: string;
  text: string;
  options: readonly string[];
  correctIndex: OptionIndex;
  shortcut: string;
};

/**
 * The three marketing questions in the home hero preview. Static by design:
 * they are the only questions in the app allowed to ship with answers.
 */
export const HERO_PREVIEW_QUESTIONS: readonly HeroPreviewQuestion[] = [
  {
    subject: 'Quant',
    text: 'A shopkeeper marks an article 25% above cost price and allows a 10% discount. What is his net profit percentage?',
    options: ['10.5%', '12.5%', '15.0%', '11.25%'],
    correctIndex: 1,
    shortcut: 'Successive formula: 25 − 10 − (25 × 10)/100 = 15 − 2.5 = 12.5%.',
  },
  {
    subject: 'Reasoning',
    text: 'Find the missing number in the following number series: 3, 7, 15, 31, 63, ?',
    options: ['125', '126', '127', '129'],
    correctIndex: 2,
    shortcut: 'Each term follows (Previous × 2) + 1 → (63 × 2) + 1 = 127.',
  },
  {
    subject: 'GK',
    text: 'Which Article of the Indian Constitution abolishes "Untouchability" and forbids its practice in any form?',
    options: ['Article 15', 'Article 16', 'Article 17', 'Article 18'],
    correctIndex: 2,
    shortcut: 'Under Right to Equality (Articles 14–18), Article 17 explicitly abolishes untouchability.',
  },
];
