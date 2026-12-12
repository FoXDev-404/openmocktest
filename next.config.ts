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

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: true,
  images: {
    remotePatterns: r2ImagePatterns(),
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
