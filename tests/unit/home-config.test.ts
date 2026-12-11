import { describe, expect, it } from 'vitest';
import { EXAM_HUBS } from '@/config/exams';
import { DAILY_QUIZ_QUESTIONS, HOME_FAQS } from '@/config/home';
import { HERO_PREVIEW_QUESTIONS } from '@/config/hero-preview';
import { mockTestPath } from '@/config/routes';

describe('home config', () => {
  it('ships the 16 mockup hubs with eight featured cards', () => {
    expect(EXAM_HUBS).toHaveLength(16);
    expect(new Set(EXAM_HUBS.map((exam) => exam.id)).size).toBe(EXAM_HUBS.length);
    expect(EXAM_HUBS.filter((exam) => exam.featured)).toHaveLength(8);
    expect(EXAM_HUBS.every((exam) => /^\/[a-z0-9-]+\/$/.test(exam.url))).toBe(true);
  });

  it('keeps the hero preview at three four-option questions with answers', () => {
    expect(HERO_PREVIEW_QUESTIONS).toHaveLength(3);
    for (const question of HERO_PREVIEW_QUESTIONS) {
      expect(question.options).toHaveLength(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(4);
      expect(question.shortcut.length).toBeGreaterThan(0);
    }
  });

  it('keeps the daily quiz at three four-option questions and five FAQs', () => {
    expect(DAILY_QUIZ_QUESTIONS).toHaveLength(3);
    for (const question of DAILY_QUIZ_QUESTIONS) {
      expect(question.options).toHaveLength(4);
      expect(question.explanation.length).toBeGreaterThan(0);
    }
    expect(HOME_FAQS).toHaveLength(5);
  });

  it('builds the weekly mock URL used by the live banner', () => {
    expect(mockTestPath('ssc-gd', 'full-practice-set-1')).toBe(
      '/ssc-gd/mock-test/full-practice-set-1/',
    );
  });
});
