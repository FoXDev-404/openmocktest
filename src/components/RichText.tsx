import { cleanQuestionTypography, reflowQuestionProse } from '@/lib/question-prose';

type RichTextProps = {
  html: string;
  className?: string;
  questionProse?: boolean;
};

/**
 * The only component allowed to use dangerouslySetInnerHTML.
 * HTML must already be sanitized at import time by src/lib/sanitize.ts.
 */
export function RichText({ html, className, questionProse }: RichTextProps) {
  if (!html) return null;
  return (
    <div
      className={questionProse ? `question-prose ${className ?? ''}` : className}
      dangerouslySetInnerHTML={{
        __html: questionProse ? reflowQuestionProse(html) : cleanQuestionTypography(html),
      }}
    />
  );
}
