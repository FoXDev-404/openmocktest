import { expect, it } from 'vitest';
import { rehearsalTarget } from '../../data/scripts/rehearsal-target';

const local = 'postgres://postgres@127.0.0.1:51589/omt_rehearsal_35';

it('accepts only the same explicitly named local rehearsal database', () => {
  expect(rehearsalTarget(local, local)).toEqual({ database: local, name: 'omt_rehearsal_35', port: 51589 });
  expect(() => rehearsalTarget(local)).toThrow();
  expect(() => rehearsalTarget(local, local + 'a')).toThrow();
});

it.each([
  local.replace('127.0.0.1', 'db.example.org'), local.replace('omt_rehearsal_35', 'postgres'),
  local + '?host=db.example.org', local + '/../../postgres', local + '#extra',
  local.replace('51589', '0'), local.replace('127.0.0.1', 'localhost'),
])('rejects unsafe or ambiguous rehearsal targets', target => {
  expect(() => rehearsalTarget(target, target)).toThrow();
});
