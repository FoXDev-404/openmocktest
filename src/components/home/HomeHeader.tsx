'use client';

import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES } from '@/config/routes';
import { BRAND_TAGLINE } from '@/lib/i18n';

type HomeHeaderProps = {
  onOpenPalette?: () => void;
};

export function HomeHeader({ onOpenPalette }: HomeHeaderProps) {
  return (
    <SiteHeader
      brandHref="#top"
      tagline={BRAND_TAGLINE}
      activeNavHref={ROUTES.home}
      onOpenPalette={onOpenPalette}
    />
  );
}
