'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="admin"
      section="admin"
      backHref={ROUTES.dashboard}
      backLabelEn={boundaryCopy.en.goDashboard}
      backLabelHi={boundaryCopy.hi.goDashboard}
    />
  );
}
