type RichTextProps = {
  html: string;
  className?: string;
};

/**
 * The only component allowed to use dangerouslySetInnerHTML.
 * HTML must already be sanitized at import time by src/lib/sanitize.ts.
 */
export function RichText({ html, className }: RichTextProps) {
  if (!html) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
