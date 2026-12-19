// Who runs a program (a state bureau, a company under contract, the colonies on grants), and reviews of a bureau.
import { expect, it } from 'vitest';
import {
  advance, blocPress, coPress, CONTRACT_MARGIN, deliverBlock, deliverCost, econ, GRANT_EFF, GRANT_OVER, newGame, PROG, PROG_OVER, PROG_RAMP,
  progE, progMaturity, REVIEW_AUTH, REVIEW_MEMORY, REVIEW_YEARS, run, pressures, migrate, YEAR,
} from '../src/sim';

const withProgram = (k: 'welfare' | 'industry' | 'research') => {
  const S = newGame(3);
  S.auth = 100;
  expect(run(S, { type: 'establish', p: k })).toBeUndefined();
  return S;
};

it('a new program is run by a state bureau whose overhead grows; a contractor\'s margin does not', () => {
  const S = withProgram('industry');
  expect(S.progs.industry!.run).toBe('bureau');
  advance(S, 3 * YEAR);
  const bureau = econ(S).cost.programs, over = S.progs.industry!.over;
  expect(over).toBeGreaterThan(PROG_OVER);
  S.auth = 100; S.co.mer.op = 60;
  expect(run(S, { type: 'deliver', p: 'industry', by: 'mer' })).toBeUndefined();
  const fund = S.progs.industry!.fund;
  expect(econ(S).cost.programs).toBeCloseTo(fund * (1 + CONTRACT_MARGIN), 6);
  expect(econ(S).ci.mer.contracts).toBeCloseTo(fund * CONTRACT_MARGIN, 6); // Meridian earns the margin
  expect(bureau).toBeCloseTo(fund + over, 6);
  const o = S.progs.industry!.over;
  advance(S, 2 * YEAR);
  expect(S.progs.industry!.over).toBe(o); // no creep under contract
  expect(coPress(S, 'mer').some((p) => /Programs it runs for you/.test(p.t))).toBe(true);
});

it('reorganising costs authority and half of how far the program had grown', () => {
  const S = withProgram('welfare');
  advance(S, PROG_RAMP * YEAR);
  expect(progMaturity(S, 'welfare')).toBe(1);
  const auth = S.auth = 80;
  expect(run(S, { type: 'deliver', p: 'welfare', by: 'grants' })).toBeUndefined();
  expect(S.auth).toBe(auth - deliverCost('welfare'));
  expect(progMaturity(S, 'welfare')).toBeCloseTo(0.5, 6);
  expect(econ(S).cost.programs).toBeCloseTo(S.progs.welfare!.fund + GRANT_OVER, 6);
  const full = progE(S, 'welfare') / GRANT_EFF;
  expect(progE(S, 'welfare')).toBeCloseTo(full * GRANT_EFF, 10);
  expect(pressures(S, S.sys[2]).some((p) => /Grants from the centre/.test(p.t))).toBe(true);
});

it('refuses work a company does not do, a hostile company, and grants for programs the colonies cannot run', () => {
  const S = withProgram('research');
  expect(deliverBlock(S, 'research', 'grants')).toMatch(/can't run/);
  expect(deliverBlock(S, 'research', 'mer')).toMatch(/doesn't do that kind of work/);
  expect(deliverBlock(S, 'research', 'cor')).toMatch(/no office/); // Corvane hasn't arrived yet
  S.progs.welfare = { fund: 40, over: PROG_OVER, since: S.day, run: 'bureau', rev: -1 };
  S.co.ost.op = 10;
  expect(deliverBlock(S, 'welfare', 'ost')).toMatch(/won't take a contract/);
});

it('a review cuts the bureau back, once in a while, and the Chancery resents it', () => {
  const S = withProgram('industry');
  expect(run(S, { type: 'review', p: 'industry' })).toMatch(/still lean/);
  // No one governs in this test: keep the colonies content so the game lasts.
  const content = () => { for (const c of S.sys) if (c.k === 'col') { c.gw = 70; c.sec = false; } };
  advance(S, 3 * YEAR); content(); advance(S, 3 * YEAR); content();
  S.auth = 50;
  const before = blocPress(S, 'chancery').reduce((a, p) => a + p.v, 0);
  expect(run(S, { type: 'review', p: 'industry' })).toBeUndefined();
  expect(S.auth).toBe(50 - REVIEW_AUTH);
  expect(S.progs.industry!.over).toBe(PROG_OVER);
  const hit = blocPress(S, 'chancery').find((p) => /Reviews that cut its offices/.test(p.t));
  expect(hit?.v).toBe(-2);
  expect(blocPress(S, 'chancery').reduce((a, p) => a + p.v, 0)).toBeLessThan(before);
  advance(S, 2 * YEAR); content();
  expect(run(S, { type: 'review', p: 'industry' })).toMatch(new RegExp(`less than ${REVIEW_YEARS} years`));
  advance(S, REVIEW_MEMORY * YEAR);
  expect(blocPress(S, 'chancery').some((p) => /Reviews that cut/.test(p.t))).toBe(false);
});

it('old saves get bureau-run programs, never reviewed', () => {
  const S = withProgram('welfare') as unknown as Record<string, unknown>;
  const old = JSON.parse(JSON.stringify(S));
  old.v = 43; delete old.progs.welfare.run; delete old.progs.welfare.rev;
  const M = migrate(old)!;
  expect(M.progs.welfare).toMatchObject({ run: 'bureau', rev: -1 });
  expect(PROG.welfare.grants).toBe(true);
});
