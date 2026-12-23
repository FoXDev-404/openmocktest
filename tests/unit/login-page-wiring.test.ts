import { describe, expect, it, vi } from 'vitest';

const { redirectSpy, getClaimsSpy, getUserSpy } = vi.hoisted(() => ({
  redirectSpy: vi.fn((target: string): never => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
  getClaimsSpy: vi.fn(),
  getUserSpy: vi.fn(),
}));

const readLogin = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/server/page-builder', () => ({ publishedLayout: readLogin }));

vi.mock('next/navigation', () => ({
  redirect: (target: string) => redirectSpy(target),
}));

vi.mock('@/lib/supabase/server', () => ({
  serverClient: async () => ({ auth: { getClaims: getClaimsSpy, getUser: getUserSpy } }),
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

function session(user: { id: string } | null) {
  getClaimsSpy.mockResolvedValue(
    user ? { data: { claims: { sub: user.id } }, error: null } : { data: null, error: null },
  );
}

describe('login page wiring', () => {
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
    getClaimsSpy.mockRejectedValueOnce(new Error('auth unavailable'));
    const result = await requestLogin({ next: '/dashboard/' });
    expect(result.redirectTo).toBeNull();
    expect(result.formProps?.next).toBe('/dashboard/');
    expect(getUserSpy).not.toHaveBeenCalled();
  });
});
