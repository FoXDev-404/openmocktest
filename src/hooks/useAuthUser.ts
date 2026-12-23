'use client';

import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/client';

export type AuthUserState = {
  user: User | null;
  userName: string | null;
  isAuthenticated: boolean;
  authLoaded: boolean;
};

export function resolveUserDisplayName(user: User | null | undefined): string | null {
  if (!user) return null;
  const fullName = user.user_metadata?.full_name;
  if (typeof fullName === 'string' && fullName.trim()) {
    return fullName.trim();
  }
  const metaName = user.user_metadata?.name;
  if (typeof metaName === 'string' && metaName.trim()) {
    return metaName.trim();
  }
  if (typeof user.email === 'string' && user.email.trim()) {
    return user.email.trim();
  }
  return null;
}

export function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '';
  if (!first) return 'U';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? '';
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || 'U';
}

const GUEST_STATE: AuthUserState = {
  user: null,
  userName: null,
  isAuthenticated: false,
  authLoaded: false,
};

function stateFromUser(user: User | null): AuthUserState {
  return {
    user,
    userName: resolveUserDisplayName(user),
    isAuthenticated: Boolean(user),
    authLoaded: true,
  };
}

/**
 * Shared client-side Supabase auth hook.
 * Starts in guest state during SSR / initial paint so public pages stay static
 * and hydrate live account status without blocking or layout shift.
 */
export function useAuthUser(): AuthUserState {
  const [state, setState] = useState<AuthUserState>(GUEST_STATE);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setState({ user: null, userName: null, isAuthenticated: false, authLoaded: true });
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const client = browserClient();

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        setState(stateFromUser(session?.user ?? null));
      });
      unsubscribe = () => subscription.unsubscribe();

      void client.auth
        .getUser()
        .then(({ data: { user } }) => {
          if (!active) return;
          setState(stateFromUser(user ?? null));
        })
        .catch(() => {
          if (!active) return;
          setState({ user: null, userName: null, isAuthenticated: false, authLoaded: true });
        });
    } catch {
      if (active) {
        setState({ user: null, userName: null, isAuthenticated: false, authLoaded: true });
      }
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return state;
}
