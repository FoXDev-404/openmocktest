export type UtmParams = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
};

const DUMMY_ORIGIN = 'https://openmocktest.invalid';
const SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

/**
 * Append UTM query parameters while preserving existing query parameters and any hash fragment.
 * Supports both absolute URLs and root/relative paths.
 */
export function buildUtm(url: string, params: UtmParams): string {
  const isAbsolute = SCHEME_PATTERN.test(url);
  const target = isAbsolute ? new URL(url) : new URL(url, DUMMY_ORIGIN);

  const ordered: readonly [keyof UtmParams, string | undefined][] = [
    ['source', params.source],
    ['medium', params.medium],
    ['campaign', params.campaign],
    ['content', params.content],
    ['term', params.term],
  ];

  for (const [key, value] of ordered) {
    if (typeof value === 'string' && value.length > 0) {
      target.searchParams.set(`utm_${key}`, value);
    }
  }

  if (isAbsolute) {
    return target.toString();
  }

  return `${target.pathname}${target.search}${target.hash}`;
}
