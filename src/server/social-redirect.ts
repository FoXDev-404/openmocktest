import { SOCIAL_LINKS, withUtm } from '@/config/social';
import type { SocialRouteKey } from '@/config/routes';

export function socialRedirect(channel: SocialRouteKey) {
  return Response.redirect(
    withUtm(SOCIAL_LINKS[channel], { source: 'openmocktest', medium: 'social', campaign: channel }),
    302,
  );
}
