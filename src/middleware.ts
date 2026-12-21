import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export function middleware(request: NextRequest) {
  return updateSession(request);
}

// Next.js statically extracts these literals. Attempt IDs are UUIDs, and /grade is guest-first.
export const config = {
  matcher: [
    '/dashboard/:path*', '/admin/:path*', '/login', '/auth/:path*',
    '/api/attempts/submit', '/api/attempts/sync',
    '/api/attempts/:id([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})',
    '/api/dashboard/:path*', '/api/bookmarks', '/api/profile', '/api/typing/score', '/api/daily-quiz/record',
  ],
};
