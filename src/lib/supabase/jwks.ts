import type { JWK, SupabaseClient } from '@supabase/supabase-js';

export const JWKS_TTL_MS = 10 * 60 * 1000;

export type JwksPayload = {
  keys: JWK[];
};

export type VerifiedUser = {
  id: string;
  email?: string;
};

type JwksConfig = {
  url?: string;
  key?: string;
};

type CachedJwksEntry = {
  endpoint: string;
  jwks: JwksPayload;
  expiresAt: number;
};

let cachedEntry: CachedJwksEntry | null = null;
let inFlightEndpoint: string | null = null;
let inFlightRequest: Promise<JwksPayload | undefined> | null = null;

function isJwkRecord(value: unknown): value is JWK {
  return typeof value === 'object' && value !== null && 'kty' in value && typeof value.kty === 'string';
}

function resolveJwksEndpoint(config?: JwksConfig): { endpoint: string; key?: string } | null {
  const url = config?.url ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  const endpoint = `${url.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`;
  const key = config?.key ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return { endpoint, key };
}

async function fetchJwks(
  endpoint: string,
  headers: Record<string, string>,
): Promise<JwksPayload | undefined> {
  try {
    const response = await fetch(endpoint, { headers });
    if (!response.ok) return undefined;
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null || !('keys' in body) || !Array.isArray(body.keys)) {
      return undefined;
    }
    const keys = body.keys.filter(isJwkRecord);
    const jwks: JwksPayload = { keys };
    cachedEntry = {
      endpoint,
      jwks,
      expiresAt: Date.now() + JWKS_TTL_MS,
    };
    return jwks;
  } catch {
    return undefined;
  }
}

/**
 * Fetches and caches the Supabase Auth JWKS document in module memory for JWKS_TTL_MS.
 * Returns undefined when the project URL is unset or the fetch fails so getClaims() can fall back cleanly.
 */
export async function getCachedJwks(config?: JwksConfig): Promise<JwksPayload | undefined> {
  const resolved = resolveJwksEndpoint(config);
  if (!resolved) return undefined;

  const { endpoint, key } = resolved;
  const now = Date.now();
  if (cachedEntry && cachedEntry.endpoint === endpoint && cachedEntry.expiresAt > now) {
    return cachedEntry.jwks;
  }

  if (inFlightRequest && inFlightEndpoint === endpoint) {
    return inFlightRequest;
  }

  const headers: Record<string, string> = {};
  if (key) headers.apikey = key;

  const request = fetchJwks(endpoint, headers);
  inFlightEndpoint = endpoint;
  inFlightRequest = request;

  try {
    return await request;
  } finally {
    if (inFlightRequest === request) {
      inFlightRequest = null;
      inFlightEndpoint = null;
    }
  }
}

/** Clears the module-level JWKS cache (intended for tests). */
export function resetJwksCache() {
  cachedEntry = null;
  inFlightEndpoint = null;
  inFlightRequest = null;
}

type ClaimsClient = Pick<SupabaseClient, 'auth'>;

/**
 * Verifies the active session JWT locally using cached JWKS via supabase.auth.getClaims().
 * Maps verified JWT claims to { id, email } or returns null when unauthenticated or invalid.
 */
export async function getVerifiedClaimsUser(
  supabase: ClaimsClient,
  config?: JwksConfig,
): Promise<VerifiedUser | null> {
  const jwks = await getCachedJwks(config);
  const { data, error } = await supabase.auth.getClaims(undefined, { jwks });
  if (error || !data?.claims || typeof data.claims.sub !== 'string' || data.claims.sub.length === 0) {
    return null;
  }
  return {
    id: data.claims.sub,
    email: typeof data.claims.email === 'string' ? data.claims.email : undefined,
  };
}
