'use client';

import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function GlobalError({
  reset,
}: {
  error?: Error & { digest?: string };
  reset: () => void;
}) {
  const c = boundaryCopy.en;

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          backgroundColor: '#f8fafc',
          color: '#0f172a',
        }}
      >
        <header
          style={{
            backgroundColor: '#0f2544',
            color: '#ffffff',
            padding: '1rem 1.5rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
          }}
        >
          <div style={{ maxWidth: '80rem', margin: '0 auto', fontWeight: 800, fontSize: '1.125rem' }}>
            OpenMockTest.com
          </div>
        </header>
        <main
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem 1rem',
          }}
        >
          <section
            role="alert"
            aria-live="assertive"
            style={{
              width: '100%',
              maxWidth: '36rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '1rem',
              padding: '2rem',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
            }}
          >
            <p
              style={{
                margin: '0 0 0.5rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: '#be123c',
              }}
            >
              {c.errorEyebrow}
            </p>
            <h1 style={{ margin: '0 0 0.75rem', fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.25 }}>
              {c.globalTitle}
            </h1>
            <p style={{ margin: '0 0 1.5rem', fontSize: '0.9375rem', lineHeight: 1.6, color: '#475569' }}>
              {c.globalBody}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  minHeight: '2.75rem',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {c.retry}
              </button>
              <a
                href={ROUTES.home}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  minHeight: '2.75rem',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: '1px solid #64748b',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                {c.goHome}
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
