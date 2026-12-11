import type { SocialRouteKey } from '@/config/routes';
import { buildUtm, type UtmParams } from '@/lib/utm';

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

export type { UtmParams };

export function withUtm(url: string, params: UtmParams): string {
  return buildUtm(url, params);
}
