'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="dashboard"
      section="dashboard"
      backHref={ROUTES.dashboard}
      backLabelEn={boundaryCopy.en.goDashboard}
      backLabelHi={boundaryCopy.hi.goDashboard}
    />
  );
}
