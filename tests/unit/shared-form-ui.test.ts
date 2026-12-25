import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { ContactReportForm } from '@/components/hub/ContactReportForm';
import { ExamPreferencesPanel } from '@/components/dashboard/ProfileSettings';
import { INDIAN_STATES, isIndianState } from '@/config/indian-states';
import { confirmDialogCopy } from '@/lib/i18n';
import type { ProfileSettingsProfile } from '@/lib/profile';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('INDIAN_STATES', () => {
  it('contains all 36 Indian states and union territories with unique names', () => {
    expect(INDIAN_STATES).toHaveLength(36);
    expect(new Set(INDIAN_STATES).size).toBe(36);
    expect(isIndianState('Bihar')).toBe(true);
    expect(isIndianState('Puducherry')).toBe(true);
    expect(isIndianState('Custom Legacy State')).toBe(false);
  });

  it('renders a 36-option select in ExamPreferencesPanel and preserves legacy state values', () => {
    const legacyProfile: ProfileSettingsProfile = {
      display_name: 'Asha',
      state: 'Old Custom State',
      category: 'UR',
      target_exam_slug: 'ssc-cgl',
      preferred_lang: 'en',
      part_d_choice: null,
      created_at: '2025-01-01T00:00:00Z',
      role: 'user',
    };
    const html = renderToStaticMarkup(
      createElement(ExamPreferencesPanel, { profile: legacyProfile, lang: 'en' }),
    );
    expect(html).toContain('<select id="pref-state"');
    expect(html).toContain('<option value="Old Custom State" selected="">Old Custom State</option>');
    for (const state of INDIAN_STATES) {
      expect(html).toContain(`value="${state}"`);
    }
  });
});

describe('FormFeedback', () => {
  it('renders emerald status for success and rose alert for error (inline)', () => {
    const successHtml = renderToStaticMarkup(
      createElement(FormFeedback, { tone: 'success', message: 'Saved' }),
    );
    expect(successHtml).toContain('role="status"');
    expect(successHtml).toContain('text-emerald-700');
    expect(successHtml).toContain('Saved');

    const errorHtml = renderToStaticMarkup(
      createElement(FormFeedback, { tone: 'error', message: 'Failed to save' }),
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('text-rose-700');
    expect(errorHtml).toContain('Failed to save');
  });

  it('renders banner variants for ContactReportForm errors and successes', () => {
    const emptyBanner = renderToStaticMarkup(
      createElement(FormFeedback, { variant: 'banner', tone: 'error', message: '' }),
    );
    expect(emptyBanner).toBe('');

    const errorBanner = renderToStaticMarkup(
      createElement(FormFeedback, {
        variant: 'banner',
        tone: 'error',
        message: 'Enter the paper and a question number between 1 and 9999.',
      }),
    );
    expect(errorBanner).toContain('role="alert"');
    expect(errorBanner).toContain('bg-rose-50');
    expect(errorBanner).toContain('border-rose-200');
    expect(errorBanner).toContain('text-rose-700');

    const successBanner = renderToStaticMarkup(
      createElement(FormFeedback, {
        variant: 'banner',
        tone: 'success',
        message: 'Report received.',
      }),
    );
    expect(successBanner).toContain('role="status"');
    expect(successBanner).toContain('bg-emerald-50');
    expect(successBanner).toContain('border-emerald-200');
    expect(successBanner).toContain('text-emerald-700');
  });
});

describe('ConfirmDialog', () => {
  it('renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      createElement(ConfirmDialog, {
        open: false,
        message: 'Delete item?',
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    expect(html).toBe('');
  });

  it('renders native dialog with site-dialog, aria-modal, bilingual defaults, and 44px targets', () => {
    const htmlEn = renderToStaticMarkup(
      createElement(ConfirmDialog, {
        open: true,
        lang: 'en',
        message: 'Permanently delete?',
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    expect(htmlEn).toContain('<dialog');
    expect(htmlEn).toContain('aria-modal="true"');
    expect(htmlEn).toContain('site-dialog');
    expect(htmlEn).toContain('min-h-[44px]');
    expect(htmlEn).toContain(confirmDialogCopy.en.title);
    expect(htmlEn).toContain(confirmDialogCopy.en.confirm);
    expect(htmlEn).toContain(confirmDialogCopy.en.cancel);

    const htmlHi = renderToStaticMarkup(
      createElement(ConfirmDialog, {
        open: true,
        lang: 'hi',
        message: 'हटाएँ?',
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    expect(htmlHi).toContain(confirmDialogCopy.hi.title);
    expect(htmlHi).toContain(confirmDialogCopy.hi.confirm);
    expect(htmlHi).toContain(confirmDialogCopy.hi.cancel);
  });
});

describe('ContactReportForm', () => {
  it('renders three non-redundant actions without the duplicate mailto link', () => {
    const html = renderToStaticMarkup(createElement(ContactReportForm));
    expect(html).toContain('Submit report');
    expect(html).toContain('Prepare Email (support@openmocktest.com)');
    expect(html).toContain('Copy Report Summary');
    expect(html).not.toContain('Open mailto link directly');
    expect(html).toContain('noValidate=""');
  });
});

describe('No window.confirm calls remain in src/', () => {
  it('has zero window.confirm occurrences across src/', () => {
    const files = walkTsFiles(join(process.cwd(), 'src'));
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      if (content.includes('window.confirm')) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
