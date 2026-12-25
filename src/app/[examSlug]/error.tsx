'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function ExamHubError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="hub"
      section="hub"
      backHref={ROUTES.mockTests}
      backLabelEn={boundaryCopy.en.goMockTests}
      backLabelHi={boundaryCopy.hi.goMockTests}
    />
  );
}
