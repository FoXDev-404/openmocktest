'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function SscGdError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="hub"
      section="hub"
      backHref={ROUTES.sscGd}
      backLabelEn={boundaryCopy.en.goExamHub}
      backLabelHi={boundaryCopy.hi.goExamHub}
    />
  );
}
