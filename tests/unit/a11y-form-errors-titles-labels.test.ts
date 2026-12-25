import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FieldError, FormField } from '@/components/FormField';
import { ContactReportForm } from '@/components/hub/ContactReportForm';
import { BookmarksView } from '@/components/dashboard/BookmarksView';
import {
  formatActionLabel,
  formatQuestionTarget,
  moveDownLabel,
  moveUpLabel,
  removeItemLabel,
  viewQuestionLabel,
} from '@/lib/a11y-labels';
import { a11yActionCopy, formErrorCopy, routeTitleCopy } from '@/lib/i18n';
import type { ClientBookmark } from '@/lib/bookmark-table';

const { loadDashboardReportMock } = vi.hoisted(() => ({
  loadDashboardReportMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/server/dashboard-report', () => ({
  loadDashboardReport: loadDashboardReportMock,
}));

const ROOT = process.cwd();

describe('Route metadata titles and robots (WCAG 2.2 SC 2.4.2)', () => {
  it('exports unique descriptive titles and preserves noindex/nofollow on all dashboard and admin routes', async () => {
    const [
      dashboardLayout,
      dashboardPage,
      testsPage,
      bookmarksPage,
      progressPage,
      profilePage,
      settingsPage,
      adminPage,
    ] = await Promise.all([
      import('@/app/dashboard/layout'),
      import('@/app/dashboard/page'),
      import('@/app/dashboard/tests/page'),
      import('@/app/dashboard/bookmarks/page'),
      import('@/app/dashboard/progress/page'),
      import('@/app/dashboard/profile/page'),
      import('@/app/dashboard/settings/page'),
      import('@/app/admin/page'),
    ]);

    expect(dashboardLayout.metadata.title).toBe(routeTitleCopy.en.dashboard);
    expect(dashboardLayout.metadata.robots).toEqual({ index: false, follow: false });

    const pageMetadatas = [
      { name: 'dashboard', meta: dashboardPage.metadata, expected: routeTitleCopy.en.dashboard },
      { name: 'tests', meta: testsPage.metadata, expected: routeTitleCopy.en.tests },
      { name: 'bookmarks', meta: bookmarksPage.metadata, expected: routeTitleCopy.en.bookmarks },
      { name: 'progress', meta: progressPage.metadata, expected: routeTitleCopy.en.progress },
      { name: 'profile', meta: profilePage.metadata, expected: routeTitleCopy.en.profile },
      { name: 'settings', meta: settingsPage.metadata, expected: routeTitleCopy.en.settings },
      { name: 'admin', meta: adminPage.metadata, expected: routeTitleCopy.en.admin },
    ];

    const titles = new Set<string>();
    for (const { meta, expected } of pageMetadatas) {
      expect(meta.title).toBe(expected);
      expect(meta.robots).toEqual({ index: false, follow: false });
      titles.add(String(meta.title));
    }
    expect(titles.size).toBe(pageMetadatas.length);
  });

  it('generates contextual attempt report metadata in English, Hindi, and historical views', async () => {
    const reportPage = await import('@/app/dashboard/reports/[attemptId]/page');

    loadDashboardReportMock.mockResolvedValueOnce({
      view: 'report',
      profile: { display_name: 'Asha', preferred_lang: 'en' },
      report: {
        attemptId: 'att-1',
        attemptNo: 2,
        submittedAt: '2026-01-01T00:00:00Z',
        test: {
          titleEn: 'SSC CGL Tier 1 Mock 1',
          titleHi: 'एसएससी सीजीएल टियर 1 मॉक 1',
        },
      },
    });
    const enMeta = await reportPage.generateMetadata({
      params: Promise.resolve({ attemptId: 'att-1' }),
    });
    expect(enMeta.title).toBe(`${routeTitleCopy.en.report} · SSC CGL Tier 1 Mock 1`);
    expect(enMeta.robots).toEqual({ index: false, follow: false });

    loadDashboardReportMock.mockResolvedValueOnce({
      view: 'report',
      profile: { display_name: 'आशा', preferred_lang: 'hi' },
      report: {
        attemptId: 'att-2',
        attemptNo: 3,
        submittedAt: '2026-01-01T00:00:00Z',
        test: {
          titleEn: 'SSC CGL Tier 1 Mock 1',
          titleHi: 'एसएससी सीजीएल टियर 1 मॉक 1',
        },
      },
    });
    const hiMeta = await reportPage.generateMetadata({
      params: Promise.resolve({ attemptId: 'att-2' }),
    });
    expect(hiMeta.title).toBe(`${routeTitleCopy.hi.report} · एसएससी सीजीएल टियर 1 मॉक 1`);
    expect(hiMeta.robots).toEqual({ index: false, follow: false });

    loadDashboardReportMock.mockResolvedValueOnce({
      view: 'historical',
      score: '42.5',
      lang: 'en',
    });
    const historicalMeta = await reportPage.generateMetadata({
      params: Promise.resolve({ attemptId: 'att-legacy' }),
    });
    expect(historicalMeta.title).toContain(routeTitleCopy.en.report);
    expect(historicalMeta.robots).toEqual({ index: false, follow: false });
  });
});

describe('FormField and FieldError primitives (WCAG 2.2 SC 3.3.1)', () => {
  function renderField(props: Omit<Parameters<typeof FormField>[0], 'children'>) {
    function Harness() {
      return FormField({
        ...props,
        children: (controlProps) => createElement('input', { ...controlProps, type: 'text' }),
      });
    }
    return renderToStaticMarkup(createElement(Harness));
  }

  it('binds label htmlFor, required indicator, aria-invalid, aria-describedby, and role="alert"', () => {
    const html = renderField({
      label: 'Paper Title',
      required: true,
      error: 'This field is required.',
      hint: 'Include shift date.',
    });

    const labelFor = html.match(/<label[^>]*\bfor="([^"]+)"/)?.[1];
    const inputId = html.match(/<input[^>]*\bid="([^"]+)"/)?.[1];
    expect(labelFor).toBeTruthy();
    expect(labelFor).toBe(inputId);

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain(`aria-describedby="${inputId}-hint ${inputId}-error"`);
    expect(html).toContain(`id="${inputId}-hint"`);
    expect(html).toContain(`id="${inputId}-error"`);
    expect(html).toContain('role="alert"');
    expect(html).toContain('This field is required.');
  });

  it('omits role="alert" when alert={false} while keeping aria-invalid and aria-describedby intact', () => {
    const html = renderField({
      label: 'Question Number',
      error: 'Enter a number between 1 and 9999.',
      alert: false,
    });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby=');
    expect(html).not.toContain('role="alert"');
    expect(html).toContain('Enter a number between 1 and 9999.');
  });

  it('omits error element and aria-invalid when there is no error', () => {
    const emptyErr = renderToStaticMarkup(createElement(FieldError, { id: 'f-err', message: '' }));
    expect(emptyErr).toBe('');

    const html = renderField({ label: 'Slug' });
    expect(html).not.toContain('aria-invalid');
    expect(html).not.toContain('aria-describedby');
    expect(html).not.toContain('role="alert"');
  });
});

describe('ContactReportForm fieldset legend and FormField adoption (WCAG 2.2 SC 3.3.2 & 3.3.1)', () => {
  it('renders a fieldset with an sr-only legend and associated labels via htmlFor', () => {
    const html = renderToStaticMarkup(createElement(ContactReportForm));
    expect(html).toMatch(/<fieldset[^>]*><legend class="sr-only">Report a Question or Answer-Key Error<\/legend>/);
    expect(html).toContain('noValidate=""');
    expect(html).toContain('aria-required="true"');
    const labelsWithFor = html.match(/<label[^>]*for="[^"]+"/g) ?? [];
    expect(labelsWithFor.length).toBeGreaterThanOrEqual(6);
  });
});

describe('Contextual action labels (WCAG 2.2 SC 2.4.6)', () => {
  it('formats bilingual English and Hindi labels cleanly', () => {
    expect(viewQuestionLabel(formatQuestionTarget(14, 'Fallback', 'en'), 'en')).toBe('View question 14');
    expect(viewQuestionLabel(formatQuestionTarget(14, 'Fallback', 'hi'), 'hi')).toBe('प्रश्न 14 देखें');
    expect(moveUpLabel('Section A', 'en')).toBe('Move up Section A');
    expect(moveDownLabel('Section A', 'en')).toBe('Move down Section A');
    expect(removeItemLabel('Q-101', 'en')).toBe('Remove Q-101');
    expect(moveUpLabel('खंड A', 'hi')).toBe('खंड A ऊपर ले जाएँ');
    expect(moveDownLabel('खंड A', 'hi')).toBe('खंड A नीचे ले जाएँ');
    expect(removeItemLabel('Q-101', 'hi')).toBe('Q-101 हटाएँ');
    expect(formatActionLabel('view', '   ', 'en')).toBe(a11yActionCopy.en.view);
  });

  it('wires item-specific aria-label values onto View buttons in BookmarksView', () => {
    const bookmarks: ClientBookmark[] = [
      {
        question_id: 'q-1',
        note: null,
        question: {
          id: 'q-1',
          textEn: 'What is the capital of India?',
          textHi: 'भारत की राजधानी क्या है?',
          optionsEn: ['Delhi', 'Mumbai', 'Kolkata', 'Chennai'],
          optionsHi: ['दिल्ली', 'मुंबई', 'कोलकाता', 'चेन्नई'],
          passageEn: null,
          passageHi: null,
          imageUrl: null,
        },
        paper: {
          qNo: 14,
          subjectCode: 'B',
          subjectNameEn: 'General Knowledge',
          subjectNameHi: 'सामान्य ज्ञान',
          testSlug: 'ssc-cgl-1',
          testTitleEn: 'SSC CGL Mock 1',
          testTitleHi: 'एसएससी मॉक 1',
        },
      },
    ];
    const htmlEn = renderToStaticMarkup(createElement(BookmarksView, { bookmarks, lang: 'en' }));
    expect(htmlEn).toContain('aria-label="View question 14"');

    const htmlHi = renderToStaticMarkup(createElement(BookmarksView, { bookmarks, lang: 'hi' }));
    expect(htmlHi).toContain('aria-label="प्रश्न 14 देखें"');
  });
});

describe('All 7 target forms adopt FormField and all bilingual dictionaries have matching keys', () => {
  it('verifies FormField adoption across all 7 forms and contextual label adoption in builders', () => {
    const forms = [
      'src/app/admin/TypingEditor.tsx',
      'src/app/admin/CatalogEditor.tsx',
      'src/app/admin/QuestionBank.tsx',
      'src/app/admin/PageBuilder.tsx',
      'src/app/admin/PaperBuilder.tsx',
      'src/app/admin/FaqReview.tsx',
      'src/components/hub/ContactReportForm.tsx',
    ];
    for (const relPath of forms) {
      const source = readFileSync(join(ROOT, relPath), 'utf8');
      expect(source, `${relPath} should import FormField`).toContain("from '@/components/FormField'");
      expect(source, `${relPath} should render <FormField`).toContain('<FormField');
    }

    const paperBuilder = readFileSync(join(ROOT, 'src/app/admin/PaperBuilder.tsx'), 'utf8');
    expect(paperBuilder).toContain('moveUpLabel');
    expect(paperBuilder).toContain('moveDownLabel');
    expect(paperBuilder).toContain('removeItemLabel');

    const pageBuilder = readFileSync(join(ROOT, 'src/app/admin/PageBuilder.tsx'), 'utf8');
    expect(pageBuilder).toContain('moveUpLabel');
    expect(pageBuilder).toContain('moveDownLabel');
    expect(pageBuilder).toContain('removeItemLabel');
  });

  it('keeps en and hi keys in sync for routeTitleCopy, formErrorCopy, and a11yActionCopy', () => {
    expect(Object.keys(routeTitleCopy.hi).sort()).toEqual(Object.keys(routeTitleCopy.en).sort());
    expect(Object.keys(formErrorCopy.hi).sort()).toEqual(Object.keys(formErrorCopy.en).sort());
    expect(Object.keys(a11yActionCopy.hi).sort()).toEqual(Object.keys(a11yActionCopy.en).sort());
  });
});
