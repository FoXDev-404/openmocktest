import { expect, it } from 'vitest';
import { buildYoutubeLink, csvCell } from '@/lib/result-analysis';

it('sets one timestamp and preserves other URL parameters and fragments', () => {
  expect(buildYoutubeLink('https://youtu.be/abc', 75)).toBe('https://youtu.be/abc?t=75s');
  expect(buildYoutubeLink('https://youtube.com/watch?v=abc&t=3s#clip', 75)).toBe(
    'https://youtube.com/watch?v=abc&t=75s#clip',
  );
});

it('quotes multiline cells, doubles quotes, and neutralizes formula prefixes', () => {
  expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
  for (const prefix of ['=', '+', '-', '@']) expect(csvCell(prefix + 'x')).toBe('"\'' + prefix + 'x"');
});
