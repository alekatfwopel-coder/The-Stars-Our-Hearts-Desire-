import { expect, it } from 'vitest';
import { audit, coPower, localProjects, newGame, recall, skim, YEAR } from '../src/sim';

it('lets a governor fund local works, gain supporters and face a real audit', () => {
  const S = newGame(1), c = S.sys[2], prod = c.prod, before = coPower(S, 'mer');
  S.day = 2 * YEAR; S.auth = 100;
  localProjects(S);
  expect(c.prod).toBeGreaterThan(prod);
  expect(c.gov.patron).toBe('mer');
  expect(coPower(S, 'mer')).toBeGreaterThan(before);
  expect(c.gov.known).toBe(false);
  localProjects(S);
  expect(c.gov.support).toBe(1);
  c.gov.skimming = true;
  expect(audit(S, 2)).toContain('skimming');
  expect(skim(S, c)).toBe(0.75);
  const op = S.co.mer.op;
  recall(S, 2);
  expect(S.co.mer.op).toBe(op - 5);
  expect(c.gov.support).toBe(0);
});
