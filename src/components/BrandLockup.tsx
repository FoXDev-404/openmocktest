import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

type BrandLockupProps = {
  href?: string;
  tagline?: ReactNode;
  size?: 'header' | 'footer' | 'compact';
};

export function BrandLockup({ href, tagline, size = 'header' }: BrandLockupProps) {
  const wordmarkSize = size === 'footer' ? 'text-xl' : size === 'compact' ? 'text-sm' : 'text-base sm:text-lg';
  const markSize = size === 'compact' ? 28 : 36;
  const content = (
    <>
      <Image
        src="/openmocktest-logo.svg"
        width={markSize}
        height={markSize}
        alt=""
        className="site-brand-mark shrink-0 rounded-xl shadow-lg shadow-blue-500/20"
      />
      <span className="min-w-0">
        <span className={`block font-display font-extrabold tracking-tight text-white ${wordmarkSize}`}>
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
  const className = 'group flex shrink-0 items-center gap-2.5';

  return href ? (
    <Link href={href} prefetch={false} className={className}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
}
