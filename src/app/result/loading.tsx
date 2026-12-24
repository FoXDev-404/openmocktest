import { catalogCopy } from '@/lib/i18n';

export default function Loading() {
  return (
    <div className="min-h-screen bg-site-canvas" role="status" aria-live="polite" aria-busy="true">
      <div className="site-header h-16 w-full" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <span className="sr-only">{catalogCopy.loading}</span>
        <div className="site-card p-6 sm:p-8 space-y-4">
          <div className="h-5 w-40 animate-pulse rounded-md bg-slate-200" />
          <div className="h-8 w-3/4 max-w-md animate-pulse rounded-lg bg-slate-200" />
          <div className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="site-card h-64 animate-pulse bg-site-surface-translucent" />
          <div className="site-card h-64 animate-pulse bg-site-surface-translucent" />
        </div>
      </main>
    </div>
  );
}
