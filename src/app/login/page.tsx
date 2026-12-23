import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { t } from '@/lib/i18n';
import { safeNext } from '@/lib/safe-next';
import { getVerifiedClaimsUser } from '@/lib/supabase/jwks';
import { serverClient } from '@/lib/supabase/server';
import { publishedLayout } from '@/server/page-builder';
import { LoginForm } from './LoginForm';
import { signedInRedirectTarget } from './session-redirect';

export const metadata: Metadata = buildPageMetadata({
  title: t('en', 'navSignIn'),
  description: 'Sign in with Google optionally to sync mock attempts and saved bookmarks.',
  path: ROUTES.login,
  noindex: true,
});

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const target = await signedInRedirectTarget(params.next, async () => {
    const supabase = await serverClient();
    const user = await getVerifiedClaimsUser(supabase);
    return { user };
  });
  if (target) redirect(target);
  // A failed CMS read must never prevent access to sign-in or guest navigation.
  const layout = await publishedLayout('login').catch(() => undefined);
  return <LoginForm accessFirst={layout?.blocks[0]?.id === 'loginAccess'} ocean={layout?.loginTheme === 'ocean'}
    next={safeNext(params.next)} callbackFailed={params.error === 'oauth'} />;
}
