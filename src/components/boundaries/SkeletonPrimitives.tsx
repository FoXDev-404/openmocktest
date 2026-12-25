import type { ReactNode } from 'react';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-lg ${className}`.trim()} />;
}

export function SkeletonText({ className = 'h-3.5 w-40' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-full ${className}`.trim()} />;
}

export function SkeletonCircle({ className = 'h-9 w-9' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer shrink-0 rounded-full ${className}`.trim()} />;
}

export function SkeletonCard({
  children,
  className = '',
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <div className={`site-card p-5 sm:p-6 ${className}`.trim()}>{children}</div>;
}

export function SkeletonStatCard({
  labelWidth = 'w-24',
  valueWidth = 'w-32',
}: {
  labelWidth?: string;
  valueWidth?: string;
}) {
  return (
    <div className="site-card space-y-4 p-5">
      <SkeletonText className={`h-3.5 ${labelWidth}`} />
      <SkeletonBlock className={`h-9 ${valueWidth}`} />
    </div>
  );
}

export function SkeletonChartCard({ className = '' }: { className?: string }) {
  return (
    <div className={`site-card flex flex-col justify-between p-6 ${className}`.trim()}>
      <SkeletonBlock className="mb-6 h-5 w-44" />
      <div
        aria-hidden="true"
        className="flex h-56 w-full items-end overflow-hidden rounded-xl border border-slate-100 bg-slate-50/70"
      >
        <svg
          aria-hidden="true"
          className="h-44 w-full text-slate-200/80 dark:text-slate-700/70"
          fill="currentColor"
          preserveAspectRatio="none"
          viewBox="0 0 600 180"
        >
          <path d="M0 140 C 80 120, 140 60, 220 85 C 300 110, 360 40, 440 55 C 510 68, 555 25, 600 35 L 600 180 L 0 180 Z" />
        </svg>
      </div>
    </div>
  );
}

export function SkeletonListCard({
  rows = 4,
  className = '',
}: {
  rows?: number;
  className?: string;
}) {
  const widths = [
    ['w-3/4', 'w-1/2'],
    ['w-4/5', 'w-2/5'],
    ['w-2/3', 'w-1/2'],
    ['w-3/4', 'w-1/3'],
  ] as const;

  return (
    <div className={`site-card p-6 ${className}`.trim()}>
      <SkeletonBlock className="mb-6 h-5 w-36" />
      <div className="space-y-4">
        {Array.from({ length: rows }).map((_, index) => {
          const [primary, secondary] = widths[index % widths.length] ?? ['w-3/4', 'w-1/2'];
          return (
            <div key={index} className="flex items-center gap-3.5">
              <SkeletonCircle className="h-9 w-9" />
              <div className="flex-1 space-y-2">
                <SkeletonText className={`h-3.5 ${primary}`} />
                <SkeletonText className={`h-3 ${secondary}`} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SkeletonTableRows({
  rows = 5,
  columns = 4,
  className = '',
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div className={`site-card overflow-hidden p-5 sm:p-6 ${className}`.trim()}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SkeletonBlock className="h-6 w-44" />
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-9 w-40 rounded-xl" />
          <SkeletonBlock className="h-9 w-24 rounded-xl" />
        </div>
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid gap-3 border-t border-slate-200 pt-3"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIndex) => (
              <SkeletonText
                key={colIndex}
                className={colIndex === 0 ? 'h-4 w-4/5' : 'h-3.5 w-2/3'}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonStatusContainer({
  label,
  className = 'site-page flex min-h-screen flex-col',
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
