'use client';

import { memo, useMemo } from 'react';
import { cleanQuestionTypography, reflowQuestionProse } from '@/lib/question-prose';
import type { Lang } from '@/types/domain';

type RichTextProps = {
  html: string;
  className?: string;
  questionProse?: boolean;
  lang?: Lang;
};

/**
 * The only component allowed to use dangerouslySetInnerHTML.
 * HTML must already be sanitized at import time by src/lib/sanitize.ts.
 */
export const RichText = memo(function RichText({ html, className, questionProse, lang }: RichTextProps) {
  const transformedHtml = useMemo(() => {
    if (!html) return '';
    return questionProse ? reflowQuestionProse(html) : cleanQuestionTypography(html);
  }, [html, questionProse]);

  if (!html) return null;
  return (
    <div
      lang={lang}
      className={questionProse ? `question-prose ${className ?? ''}` : className}
      dangerouslySetInnerHTML={{
        __html: transformedHtml,
      }}
    />
  );
});
