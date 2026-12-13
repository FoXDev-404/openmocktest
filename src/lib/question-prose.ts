/**
 * PDF-derived prose may contain single hard breaks inside a sentence. Restrict
 * joining to alphabetic continuations and skip structured content altogether.
 */
export function reflowQuestionProse(html: string): string {
  if (/<(?:p|table|pre|ol|ul|li)\b/i.test(html)) return html;

  return html.replace(
    /([\p{L}\p{M}]{2,})[ \t]*(?:<br\s*\/?>|\r?\n)[ \t]*(?=[a-z\p{Script=Devanagari}]{2})/gu,
    '$1 ',
  );
}
