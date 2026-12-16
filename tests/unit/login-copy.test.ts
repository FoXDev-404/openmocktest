import { describe, expect, it } from 'vitest';
import { en, hi } from '../../src/lib/i18n';

const keys = [
  'loginPanelKicker',
  'loginPanelTitle',
  'loginPanelLead',
  'loginBenefitHistory',
  'loginBenefitSync',
  'loginBenefitCompare',
  'loginBenefitBookmarks',
  'loginTrust',
  'loginGuestNote',
] as const;

describe('login page copy', () => {
  it.each(keys)('%s is present and translated in both languages', (key) => {
    expect(en[key].trim().length).toBeGreaterThan(0);
    expect(hi[key].trim().length).toBeGreaterThan(0);
    expect(hi[key]).not.toBe(en[key]);
  });
});
