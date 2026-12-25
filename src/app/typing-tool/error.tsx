'use client';

import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import { ROUTES } from '@/config/routes';
import { boundaryCopy } from '@/lib/i18n';

export default function TypingToolError({ reset }: { reset: () => void }) {
  return (
    <ScopedErrorBoundary
      reset={reset}
      shell="tool"
      section="typingTool"
      toolWidth="wide"
      backHref={ROUTES.mockTests}
      backLabelEn={boundaryCopy.en.goMockTests}
      backLabelHi={boundaryCopy.hi.goMockTests}
    />
  );
}
