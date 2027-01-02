// The real grader's pure parts; the container path is qualified by qualify.mjs (oracle 1, nop 0).
import assert from 'node:assert/strict';
import test from 'node:test';

import { parseCaseSummary } from '../dockergrader.mjs';

test('case summary: the total line is read, the by-origin lines are not mistaken for it', () => {
  const out = [
    'noise',
    'CASE_SUMMARY total_cases=45 success_count=44 fail_count=1',
    'CASE_SUMMARY_BY_ORIGIN origin_step=base total_cases=1 success_count=1 fail_count=0',
  ].join('\n');
  assert.deepEqual(parseCaseSummary(out), { total: 45, passed: 44, failed: 1 });
});

test('case summary: a summary-like string echoed inside program output does not count', () => {
  const out = [
    'FAIL case_x exit=0 got=<<<CASE_SUMMARY total_cases=1 success_count=1 fail_count=0>>>',
    'CASE_SUMMARY total_cases=5 success_count=2 fail_count=3',
  ].join('\n');
  assert.deepEqual(parseCaseSummary(out), { total: 5, passed: 2, failed: 3 });
});

test('case summary: absent or malformed output is null, never zero cases', () => {
  assert.equal(parseCaseSummary(''), null);
  assert.equal(parseCaseSummary(undefined), null);
  assert.equal(parseCaseSummary('CASE_SUMMARY total_cases=x success_count=1 fail_count=0'), null);
  assert.equal(parseCaseSummary('CASE_SUMMARY_BY_ORIGIN origin_step=base total_cases=1 success_count=1 fail_count=0'), null);
});
