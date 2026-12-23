import { expect, it } from 'vitest';
import { checkBudget, checkCatalog, workerLimits } from '../../data/scripts/worker-budget';
import { ROUTES } from '@/config/routes';

it('checks the complete upload against Workers Free limits independently of gzip', () => {
  const max = workerLimits;
  const report = 'Total Upload: 65536.00 KiB / gzip: 2100.00 KiB';
  expect(checkBudget(max.files, max.fileBytes, report).files).toBe(20000);
  expect(() => checkBudget(20001, 1, report)).toThrow(/count/);
  expect(() => checkBudget(1, 25 * 1024 * 1024 + 1, report)).toThrow(/asset size/);
  expect(() => checkBudget(1, 1, 'Total Upload: 64.01 MiB / gzip: 3 MiB')).toThrow(/Worker size/);
  expect(() => checkBudget(1, 1, 'gzip: 5 KiB')).toThrow(/missing/);
});

it('rejects a rehearsal catalog or an absent attempt page', () => {
  const paths = [ROUTES.rrbNtpcGraduatePyq, ROUTES.rrbNtpcUndergraduatePyq, ROUTES.sscCglPyq, ROUTES.sscGdPyq]
    .flatMap(prefix => [prefix + 'shift-1', prefix + 'shift-1/attempt/']);
  expect(checkCatalog(paths).map(row => row.shifts)).toEqual([1, 1, 1, 1]);
  expect(() => checkCatalog(paths.slice(0, 2))).toThrow(/Incomplete/);
  expect(() => checkCatalog(paths.slice(0, -1))).toThrow(/Incomplete/);
});
