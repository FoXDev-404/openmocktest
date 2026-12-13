import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

type BrandLockupProps = {
  href?: string;
  tagline?: ReactNode;
  size?: 'header' | 'footer' | 'compact';
};

export function BrandLockup({ href, tagline, size = 'header' }: BrandLockupProps) {
  const wordmarkSize =
    size === 'footer'
      ? 'text-xl'
      : size === 'compact'
        ? 'text-sm'
        : 'text-[13px] min-[400px]:text-base sm:text-lg min-[1152px]:text-xl';
  const markSize = size === 'compact' ? 28 : 36;
  const markClass =
    size === 'footer'
      ? 'site-brand-mark shrink-0 rounded-xl shadow-lg shadow-blue-500/20'
      : size === 'compact'
        ? 'site-brand-mark h-7 w-7 shrink-0 rounded-xl shadow-lg shadow-blue-500/20'
        : 'site-brand-mark h-7 w-7 sm:h-9 sm:w-9 shrink-0 rounded-xl shadow-lg shadow-blue-500/20';
  const content = (
    <>
      <Image
        src="/openmocktest-logo.svg"
        width={markSize}
        height={markSize}
        alt=""
        className={markClass}
      />
      <span className="min-w-0">
        <span className={`block font-display font-extrabold tracking-tight text-white whitespace-nowrap ${wordmarkSize}`}>
          OpenMockTest<span className="site-brand-domain text-blue-400">.com</span>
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
  const className =
    size === 'footer'
      ? 'group flex shrink-0 items-center gap-2.5'
      : 'group flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2.5';

  return href ? (
    <Link href={href} prefetch={false} className={className}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
}
