import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safe-next';

describe('safeNext', () => {
  it.each(['/', '/dashboard/', '/dashboard/history/?page=2#recent', '/search/?q=a%2Fb'])(
    'keeps the local destination %s', (path) => expect(safeNext(path)).toBe(path),
  );
  it.each([
    undefined, null, [], '', 'dashboard/', 'https://other.example/path', '//other.example/',
    '/\\other.example/', '/%2fother.example/', '/nested/..//other.example/', '/\t/other.example/',
  ])('uses the home page for an invalid destination (%s)', (path) => expect(safeNext(path)).toBe('/'));
});
