'use client';

import type { HTMLAttributes, ReactNode } from 'react';

export type LiveRegionProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  'role' | 'aria-live' | 'aria-atomic' | 'children'
> & {
  active: boolean;
  politeness?: 'polite' | 'assertive';
  atomic?: boolean;
  activeClassName?: string;
  inactiveClassName?: string;
  children?: ReactNode;
};

/**
 * Persistent live region (WCAG 2.2 SC 4.1.3 / Technique ARIA22).
 * Keeps the container mounted in the DOM when inactive using `sr-only`
 * (never `display: none` / `hidden`) and conditionally renders children so
 * NVDA, JAWS, VoiceOver, and TalkBack announce updates reliably.
 */
export function LiveRegion({
  active,
  politeness = 'polite',
  atomic = true,
  activeClassName = '',
  inactiveClassName = 'sr-only',
  className = '',
  children,
  ...rest
}: LiveRegionProps) {
  const resolvedClassName = active
    ? `${activeClassName} ${className}`.trim()
    : inactiveClassName;

  return (
    <div
      {...rest}
      role={politeness === 'assertive' ? 'alert' : 'status'}
      aria-live={politeness}
      aria-atomic={atomic}
      className={resolvedClassName}
    >
      {active ? children : null}
    </div>
  );
}
