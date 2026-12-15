import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_FOOTER_HUBS, EXAM_HUBS } from '@/config/exams';
import fixture from '../fixtures/home.json';
import { HOME_FAQS } from '@/config/home';
import { HERO_PREVIEW_QUESTIONS } from '@/config/hero-preview';
import { mockTestPath } from '@/config/routes';

describe('home config', () => {
  it('ships the 17 hubs with eight featured cards (including Graduate & Undergraduate NTPC)', () => {
    expect(EXAM_HUBS).toHaveLength(17);
    expect(new Set(EXAM_HUBS.map((exam) => exam.id)).size).toBe(EXAM_HUBS.length);
    expect(EXAM_HUBS.filter((exam) => exam.featured)).toHaveLength(8);
    expect(EXAM_HUBS.every((exam) => /^\/[a-z0-9-]+\/$/.test(exam.url))).toBe(true);
  });

  it('uses published hub routes for every footer link', () => {
    const ids = new Set(EXAM_HUBS.map((h) => h.id));
    for (const [slug] of Object.values(HOME_FOOTER_HUBS).flat()) expect(ids.has(slug)).toBe(true);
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
    expect(fixture.dailyQuestions).toHaveLength(3);
    for (const question of fixture.dailyQuestions) {
      expect(question.options).toHaveLength(4);
      expect(question.explanation.length).toBeGreaterThan(0);
    }
    expect(HOME_FAQS).toHaveLength(5);
  });

  it('builds the weekly mock URL used by the live banner', () => {
    expect(mockTestPath('ssc-gd', 'full-practice-set-1')).toBe('/ssc-gd/mock-test/full-practice-set-1/');
  });

  it('ships browser favicon and touch icon assets derived from the logo', () => {
    const svg = fs.readFileSync(path.join(process.cwd(), 'public', 'openmocktest-logo.svg'), 'utf8');
    expect(svg).toContain('<svg');

    const ico = fs.readFileSync(path.join(process.cwd(), 'public', 'favicon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);

    const appleIcon = fs.readFileSync(path.join(process.cwd(), 'public', 'apple-touch-icon.png'));
    expect(appleIcon.subarray(0, 4).toString('hex')).toBe('89504e47');
  });
});
