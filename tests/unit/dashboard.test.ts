import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { compareAttempts, rankChapters } from '@/lib/dashboard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

it('renders saved notes and Hindi rich text without changing option order', () => {
  const html = renderToStaticMarkup(
    createElement(Dashboard, {
      data: {
        view: 'bookmarks',
        profile: { preferred_lang: 'hi' },
        bookmarks: [
          {
            question_id: 'q',
            note: 'Revise <later>',
            question: {
              id: 'q',
              textEn: 'Solve',
              textHi: '<b>हल करें</b>',
              passageEn: null,
              passageHi: null,
              imageUrl: null,
              optionsEn: ['Two', 'One'],
              optionsHi: ['दो', 'एक'],
            },
          },
        ],
      },
    }),
  );
  expect(html).toContain('<b>हल करें</b>');
  expect(html).toMatch(/दो<.*एक</);
  expect(html).toMatch(/<textarea[^>]*maxlength="500"/i);
  expect(html).toContain('Revise &lt;later&gt;');
});

it('compares each attempt to its nearest predecessor on the same paper', () => {
  const attempts = compareAttempts([
    { test_id: 'a', score: 4.33 },
    { test_id: 'b', score: 0 },
    { test_id: 'a', score: 5.66 },
    { test_id: 'a', score: -1 },
  ]);
  expect(attempts.map((row) => row.delta)).toEqual([-1.33, null, 6.66, null]);
});

it('ranks eligible chapters by the grading penalty including skips', () => {
  const five = { attempted: 5, wrong: 1, unattempted: 2 };
  const six = { attempted: 6, wrong: 2, unattempted: 0 };
  expect(rankChapters([six, { attempted: 4, wrong: 4, unattempted: 0 }, five])).toEqual([five, six]);
});
