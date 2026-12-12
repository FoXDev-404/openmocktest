type RichTextProps = {
  html: string;
  className?: string;
  questionProse?: boolean;
};

function reflowQuestionProse(html: string) {
  // Importers preserve PDF line endings as BR tags. Keep paragraphs, lists,
  // numbered statements and breaks after sentence punctuation intact.
  return html.replace(
    /([\p{L}\p{M}])(?:[ \t]*(?:<br\s*\/?>|\r?\n)[ \t]*)(?=[a-z\p{Script=Devanagari}])/gu,
    '$1 ',
  );
}

/**
 * The only component allowed to use dangerouslySetInnerHTML.
 * HTML must already be sanitized at import time by src/lib/sanitize.ts.
 */
export function RichText({ html, className, questionProse }: RichTextProps) {
  if (!html) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: questionProse ? reflowQuestionProse(html) : html }} />;
}
