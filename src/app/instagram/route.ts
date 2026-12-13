import { socialRedirect } from '@/server/social-redirect';

export function GET() {
  return socialRedirect('instagram');
}
