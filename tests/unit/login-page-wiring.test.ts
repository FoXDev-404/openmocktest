import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INTERNAL_AUTH_HEADER,
  signInternalAuthHeader,
} from '@/lib/supabase/internal-auth-header';

const { redirectSpy, getUserSpy, headersSpy } = vi.hoisted(() => ({
  redirectSpy: vi.fn((target: string): never => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
  getUserSpy: vi.fn(),
  headersSpy: vi.fn<() => Promise<Headers>>(),
}));

const readLogin = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('server-only', () => ({}));
vi.mock('@/server/page-builder', () => ({ publishedLayout: readLogin }));

vi.mock('next/navigation', () => ({
  redirect: (target: string) => redirectSpy(target),
}));

vi.mock('next/headers', () => ({
  headers: () => headersSpy(),
}));

vi.mock('@/lib/supabase/server', () => ({
  serverClient: async () => ({ auth: { getUser: getUserSpy } }),
}));

import LoginPage from '../../src/app/login/page';

type Params = Record<string, string | string[] | undefined>;

async function requestLogin(searchParams: Params) {
  try {
    const element = await LoginPage({ searchParams: Promise.resolve(searchParams) });
    return {
      redirectTo: null,
      formProps: element.props as unknown as { next: string; callbackFailed: boolean },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.startsWith('NEXT_REDIRECT:')) throw error;
    return { redirectTo: message.slice('NEXT_REDIRECT:'.length), formProps: null };
  }
}

function session(user: { id: string; email?: string } | null) {
  getUserSpy.mockResolvedValue(
    user ? { data: { user }, error: null } : { data: { user: null }, error: null },
  );
}

describe('login page wiring', () => {
  const originalSecret = process.env.INTERNAL_AUTH_HEADER_SECRET;

  beforeEach(() => {
    process.env.INTERNAL_AUTH_HEADER_SECRET = 'login-page-test-hmac-secret';
    redirectSpy.mockClear();
    getUserSpy.mockReset();
    headersSpy.mockReset();
    headersSpy.mockResolvedValue(new Headers());
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.INTERNAL_AUTH_HEADER_SECRET;
    else process.env.INTERNAL_AUTH_HEADER_SECRET = originalSecret;
  });

  it('keeps guest navigation available when the layout cannot load', async () => {
    session(null);
    readLogin.mockRejectedValueOnce(new Error('Unavailable'));
    expect((await requestLogin({ next: '/dashboard/' })).formProps?.next).toBe('/dashboard/');
  });

  it('shows the form to a signed-out visitor', async () => {
    session(null);
    const result = await requestLogin({ next: '/dashboard/' });
    expect(result.redirectTo).toBeNull();
    expect(result.formProps?.next).toBe('/dashboard/');
  });

  it('forwards a failure flag from the OAuth callback', async () => {
    session(null);
    const result = await requestLogin({ error: 'oauth' });
    expect(result.formProps?.callbackFailed).toBe(true);
  });

  it('uses the middleware-signed header without calling supabase.auth.getUser()', async () => {
    const signed = await signInternalAuthHeader({ id: 'user-1', email: 'student@example.com' });
    if (!signed) throw new Error('Expected signed header.');
    headersSpy.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: signed }));

    const result = await requestLogin({ next: '/dashboard/' });
    expect(result.redirectTo).toBe('/dashboard/');
    expect(getUserSpy).not.toHaveBeenCalled();
  });

  it('rejects a tampered internal auth header and falls back to supabase.auth.getUser()', async () => {
    headersSpy.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: 'forged.signature' }));
    session(null);

    const result = await requestLogin({ next: '/dashboard/' });
    expect(result.redirectTo).toBeNull();
    expect(result.formProps?.next).toBe('/dashboard/');
    expect(getUserSpy).toHaveBeenCalledTimes(1);
  });

  it('sends an already-signed-in visitor to the requested destination', async () => {
    session({ id: 'user-1' });
    expect((await requestLogin({ next: '/dashboard/' })).redirectTo).toBe('/dashboard/');
    expect((await requestLogin({ next: '/result/demo/' })).redirectTo).toBe('/result/demo/');
  });

  it('sends a signed-in visitor with no destination to the dashboard', async () => {
    session({ id: 'user-1' });
    expect((await requestLogin({})).redirectTo).toBe('/dashboard/');
  });

  it('never loops a signed-in visitor back to the login page', async () => {
    session({ id: 'user-1' });
    expect((await requestLogin({ next: '/login/?next=%2Fdashboard%2F' })).redirectTo).toBe('/');
    expect((await requestLogin({ next: '/login' })).redirectTo).toBe('/');
  });

  it('drops an off-site destination for a signed-in visitor', async () => {
    session({ id: 'user-1' });
    expect((await requestLogin({ next: 'https://evil.example/' })).redirectTo).toBe('/');
    expect((await requestLogin({ next: '//evil.example' })).redirectTo).toBe('/');
  });

  it('still renders the form when the session lookup throws', async () => {
    getUserSpy.mockRejectedValueOnce(new Error('auth unavailable'));
    const result = await requestLogin({ next: '/dashboard/' });
    expect(result.redirectTo).toBeNull();
    expect(result.formProps?.next).toBe('/dashboard/');
  });
});
