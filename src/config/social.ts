import type { SocialRouteKey } from '@/config/routes';

/**
 * Canonical social destinations live here only. Components link to the
 * internal redirect routes (/telegram/, /youtube/, ...) so a URL change is a
 * one-file edit and every click can carry its own UTM parameters.
 */
export const SOCIAL_LINKS: Record<SocialRouteKey | 'instagram', string> = {
  telegram: 'https://t.me/openmocktest',
  youtube: 'https://www.youtube.com/@openmocktest',
  whatsapp: 'https://whatsapp.com/channel/openmocktest',
  facebook: 'https://www.facebook.com/groups/openmocktestsscgd',
  instagram: 'https://instagram.com/openmocktest',
};

export type UtmParams = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
};

export function withUtm(url: string, params: UtmParams): string {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (value) target.searchParams.set(`utm_${key}`, value);
  }
  return target.toString();
}
