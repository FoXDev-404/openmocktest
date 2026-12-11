import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = ['u', 'sup', 'sub', 'strong', 'b', 'em', 'i', 'br', 'p', 'ul', 'ol', 'li'];

/**
 * Import-time allow-list sanitizer. Deliberately allows no attributes and no
 * links; question HTML is limited to the formatting the exam datasets need.
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  });
}
