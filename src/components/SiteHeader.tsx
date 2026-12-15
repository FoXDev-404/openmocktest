import type { ReactNode } from 'react';
import { BrandLockup } from '@/components/BrandLockup';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { ROUTES } from '@/config/routes';

type Props = { children: ReactNode; brandHref?: string; tagline?: ReactNode; below?: ReactNode };

export function SiteHeader({ brandHref = ROUTES.home, tagline, children, below }: Props) {
  return (
    <header className="site-header no-print sticky top-0 z-50 w-full">
      <div className="site-container site-header-row flex items-center justify-between gap-2 sm:gap-3">
        <BrandLockup href={brandHref} tagline={tagline} />
        {children}
        <ThemeSwitch />
      </div>
      {below}
    </header>
  );
}
