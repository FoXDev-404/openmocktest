'use client';
import { useQuery } from '@tanstack/react-query';
import { API_ROUTES } from '@/config/routes';
import { browserClient } from '@/lib/supabase/client';
import type { PracticeData } from '@/lib/practice';

export async function requestData<T>(url: string, payload?: object): Promise<T> {
  const response = await fetch(
    url,
    payload
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
      : undefined,
  );
  if (!response.ok) throw new Error(String(response.status));
  const body = await response.json();
  if (!body.ok) throw new Error();
  return body.data;
}

export function usePractice() {
  return useQuery({ queryKey: ['practice'], queryFn: () => requestData<PracticeData>(API_ROUTES.practice) });
}

// This check only controls whether to send a request. Both write routes verify the session.
export async function saveIfSignedIn<T>(url: string, payload: object) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const {
    data: { session },
  } = await browserClient().auth.getSession();
  if (!session) return null;
  return requestData<T>(url, payload);
}
