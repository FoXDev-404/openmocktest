'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function ResultError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="result"
      section="result"
      backHref={ROUTES.mockTests}
      backLabelEn={boundaryCopy.en.goMockTests}
      backLabelHi={boundaryCopy.hi.goMockTests}
    />
  );
}
