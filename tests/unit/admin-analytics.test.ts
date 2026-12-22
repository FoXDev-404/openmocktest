import { expect, it } from 'vitest';
import { analyticsRange, analyticsWindow, dailyCsv } from '@/lib/admin-analytics';

it('includes the current IST date and starts at midnight across month and year boundaries', () => {
  expect(analyticsWindow(7, new Date('2026-12-31T18:30:00Z'))).toMatchObject({
    first: '2026-12-26', today: '2027-01-01', since: '2026-12-26T00:00:00+05:30',
  });
  expect(analyticsWindow(30, new Date('2028-03-01T18:29:59Z')).first).toBe('2028-02-01');
  for (const invalid of [0, -7, 91, '30', null]) expect(analyticsRange.safeParse(invalid).success).toBe(false);
});

it('exports aggregate counts only in chronological order including empty dates', () => {
  const csv = dailyCsv([
    { day: '2026-12-31', attempts: 0, students: 0, registrations: 0 },
    { day: '2027-01-01', attempts: 5, students: 2, registrations: 1 },
  ]);
  expect(csv.split('\r\n').slice(1)).toEqual(['2026-12-31,0,0,0', '2027-01-01,5,2,1', '']);
});
