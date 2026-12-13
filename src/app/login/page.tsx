import type { Metadata } from 'next';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { t } from '@/lib/i18n';
import { safeNext } from '@/lib/safe-next';
import { LoginForm } from './LoginForm';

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
  return <LoginForm next={safeNext(params.next)} callbackFailed={params.error === 'oauth'} />;
}
