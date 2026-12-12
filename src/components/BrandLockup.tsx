import Link from 'next/link';
import type { ReactNode } from 'react';

type BrandLockupProps = {
  href?: string;
  tagline?: ReactNode;
  size?: 'header' | 'footer' | 'compact';
};

export function BrandLockup({ href, tagline, size = 'header' }: BrandLockupProps) {
  const wordmarkSize = size === 'footer' ? 'text-xl' : size === 'compact' ? 'text-sm' : 'text-base sm:text-lg';
  const markSize = size === 'compact' ? 'h-7 w-7' : 'h-9 w-9';
  const content = (
    <>
      <span
        className={`site-brand-mark flex ${markSize} shrink-0 items-center justify-center rounded-xl bg-[var(--site-brand)] text-white shadow-sm ring-1 ring-white/20`}
        aria-hidden="true"
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className={`block font-display font-extrabold tracking-tight text-white ${wordmarkSize}`}>
          OpenMockTest<span className="site-brand-domain text-blue-300">.com</span>
        </span>
        {tagline && (
          <>
            {' '}
            <span className="hidden text-[10px] font-semibold tracking-wider text-slate-300 sm:block">
              {tagline}
            </span>
          </>
        )}
      </span>
    </>
  );
  const className = 'group flex shrink-0 items-center gap-2.5';

  return href ? (
    <Link href={href} prefetch={false} className={className}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
}
