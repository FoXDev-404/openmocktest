import type { Metadata } from 'next';
import { t } from '@/lib/i18n';
import { safeNext } from '@/lib/safe-next';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = {
  title: t('en', 'navSignIn'),
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <LoginForm next={safeNext(params.next)} callbackFailed={params.error === 'oauth'} />;
}
