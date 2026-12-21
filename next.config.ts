import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

type RemotePattern = {
  protocol?: 'http' | 'https';
  hostname: string;
  port?: string;
  pathname?: string;
  search?: string;
};

function r2ImagePatterns(): RemotePattern[] {
  const base = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
  if (!base) return [];

  try {
    const url = new URL(base);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
    const pathname =
      url.pathname === '/' ? undefined : `${url.pathname.replace(/\/$/, '')}/**`;
    return [
      {
        protocol: url.protocol === 'https:' ? 'https' : 'http',
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        ...(pathname ? { pathname } : {}),
      },
    ];
  } catch {
    return [];
  }
}

function securityHeaders() {
  const unsafeEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  const authUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const localAuth = process.env.NODE_ENV === 'development' && /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}\/?$/.test(authUrl)
    ? ' ' + new URL(authUrl).origin : '';
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'self'",
    "object-src 'none'",
    `script-src 'self' 'unsafe-inline'${unsafeEval} https://pagead2.googlesyndication.com https://partner.googleadservices.com https://tpc.googlesyndication.com https://www.googletagmanager.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co https://*.supabase.in https://*.workers.dev https://pagead2.googlesyndication.com" + localAuth,
    "frame-src 'self' https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://accounts.google.com",
  ].join('; ');

  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    { key: 'Content-Security-Policy', value: csp },
  ];
}

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: true,
  experimental: {
    // Prerendering the 1,074 catalog pages at the default concurrency of 8 per
    // worker exhausts memory on an 8 GB build machine (the build aborts with
    // SIGABRT). Lower concurrency keeps peak heap inside the machine; raise it
    // with NEXT_BUILD_CONCURRENCY on larger hardware.
    staticGenerationMaxConcurrency: Number(process.env.NEXT_BUILD_CONCURRENCY ?? 2),
  },
  images: {
    remotePatterns: r2ImagePatterns(),
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders(),
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/typing-test/',
        destination: '/typing-tool/',
        statusCode: 301,
      },
      {
        source: '/typing-test',
        destination: '/typing-tool/',
        statusCode: 301,
      },
      {
        source: '/about-us/',
        destination: '/about/',
        statusCode: 301,
      },
      {
        source: '/about-us',
        destination: '/about/',
        statusCode: 301,
      },
    ];
  },
};

export default nextConfig;

// Plain Next.js development uses DATABASE_URL. Enable Cloudflare's local
// bindings only when the developer explicitly supplies a Hyperdrive URL.
if (process.env.NODE_ENV === 'development' &&
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE) {
  initOpenNextCloudflareForDev();
}
