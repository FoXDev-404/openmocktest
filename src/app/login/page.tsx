import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { t } from '@/lib/i18n';
import { safeNext } from '@/lib/safe-next';
import { serverClient } from '@/lib/supabase/server';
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
    const { data } = await supabase.auth.getUser();
    return { user: data.user };
  });
  if (target) redirect(target);
  return <LoginForm next={safeNext(params.next)} callbackFailed={params.error === 'oauth'} />;
}
