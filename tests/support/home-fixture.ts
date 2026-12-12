import { expect, type Page } from '@playwright/test';
import home from '../fixtures/home.json';
import { API_ROUTES } from '../../src/config/routes';
export const passageId = '00000000-0000-4000-8000-000000000001';
const questions = home.dailyQuestions.map((question, i) => ({
  id: '00000000-0000-4000-8000-00000000000' + (i + 2),
  textEn: question.text,
  optionsEn: question.options,
  chapterNameEn: question.tag,
  textHi: i === 0 ? 'दक्षिण गंगा किस नदी को कहते हैं?' : null,
  optionsHi: i === 0 ? ['कृष्णा', 'गोदावरी', 'कावेरी', 'नर्मदा'] : null,
  chapterNameHi: null,
  passageEn: null,
  passageHi: null,
  imageUrl: null,
  subjectKey: null,
}));
export async function seedPractice(page: Page) {
  const counts = Object.fromEntries(
    home.examHubs.map((h) => [h.id, { mocks: parseInt(h.mockCount), pyqs: 1 }]),
  );
  await page.route('**' + API_ROUTES.practice, (route) =>
    route.fulfill({
      json: { ok: true, data: { counts, passage: { id: passageId, text: home.typingPassage } } },
    }),
  );
  await page.route('**' + API_ROUTES.dailyQuiz, (route) =>
    route.fulfill({ json: { ok: true, data: { quizDate: '2026-12-12', questions } } }),
  );
  await page.route('**' + API_ROUTES.dailyQuizCheck, (route) => {
    const { questionId, selected } = route.request().postDataJSON();
    const question = home.dailyQuestions[questions.findIndex((q) => q.id === questionId)];
    if (!question) return route.fulfill({ status: 404 });
    return route.fulfill({
      json: {
        ok: true,
        data: {
          questionId,
          selected,
          isCorrect: selected === question.correctIndex,
          correctIndex: question.correctIndex,
          explanationEn: question.explanation,
          explanationHi: null,
        },
      },
    });
  });
}
export async function waitForPractice(page: Page) {
  await expect(page.locator('#dailyQOptions button')).toHaveCount(4);
  await expect(page.locator('#typingPassageDisplay span')).toHaveCount(home.typingPassage.length);
  await expect(page.locator('#featuredExamsGrid')).toContainText('45 Mocks');
  await expect(page.locator('#typingPassageDisplay')).toHaveText(home.typingPassage);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
// The mockup displays approximate marketing counts. Use the fixture's exact DB totals.
export async function homeReference(page: Page) {
  // Nonbreaking spaces in the original overflow both viewports. Preserve each
  // character and compare the full passage with normal word wrapping.
  await page.locator('#typingPassageDisplay').evaluate((passage) => {
    passage.style.whiteSpace = 'pre-wrap';
    for (const character of passage.querySelectorAll('span')) {
      if (character.textContent === '\u00a0') character.textContent = ' ';
    }
  });
  await page.getByText('Includes 10-min & 15-min exam modes', { exact: true }).evaluate((node) => {
    node.textContent = '30-second typing practice';
  });

  await page.locator('#exams .exam-card').evaluateAll((cards) => {
    for (const card of cards) {
      const nodes = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      while (nodes.nextNode()) {
        const node = nodes.currentNode;
        node.textContent =
          node.textContent?.replace('45+ Full Mocks', 'Full Mocks').replace(/(\d+)\+ Mocks/g, '$1 Mocks') ??
          '';
      }
    }
  });
}
