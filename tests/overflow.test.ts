import { expect, it } from 'vitest';
import { advance, armsTerms, avail, cols, migrate, newGame, overflow, progFunding, run, SAVE_VERSION, YEAR } from '../src/sim';

it('sends unspent budget to colonial relief by default, lowest goodwill first, and the rest to the reserve', () => {
  const S = newGame(1);
  expect(S.overflow).toBe('relief');
  const [a, b, c] = cols(S);
  a.gw = 30; b.gw = 55; c.gw = 70;
  const t = overflow(S, 200);
  expect(a.gw).toBe(38); // capped at 8 points
  expect(b.gw).toBe(60); // lifted to 60, no further
  expect(c.gw).toBe(70); // content colonies get nothing
  expect(S.reserve).toBe(200 - 80 - 50);
  expect(t).toContain('colonial relief');
});

it('saves everything in the reserve, and spends from it once the budget runs out', () => {
  const S = newGame(2);
  run(S, { type: 'overflow', to: 'reserve' });
  overflow(S, 600);
  expect(S.reserve).toBe(600); // no falling efficiency
  expect(avail(S)).toBe(S.budget + 600);
  S.spent = S.budget - 10;
  run(S, { type: 'commission' }); // costs more than the 10 cr left
  expect(S.spent).toBe(S.budget); // the budget is used up, and stays as it was
  expect(S.reserve).toBe(600 - (armsTerms(S).c - 10));
  expect(S.budget - S.spent + S.reserve).toBe(avail(S));
});

it('can fund a warship, repay Meridian, or give programs a year of extra funding', () => {
  const S = newGame(3), ships = S.fleet.ships.length, price = armsTerms(S).c;
  run(S, { type: 'overflow', to: 'navy' });
  overflow(S, price - 10);
  expect(S.fleet.ships.length).toBe(ships);
  overflow(S, 20);
  expect(S.fleet.ships.length).toBe(ships + 1);
  expect(S.navyFund).toBe(10);

  run(S, { type: 'overflow', to: 'debt' });
  S.debt = 50;
  overflow(S, 80);
  expect(S.debt).toBe(0);
  expect(S.reserve).toBe(30);

  const T = newGame(4);
  T.auth = 100;
  run(T, { type: 'establish', p: 'welfare' });
  const before = progFunding(T, 'welfare');
  run(T, { type: 'overflow', to: 'programs' });
  T.spent = T.budget - 100;
  advance(T, YEAR - T.day % YEAR);
  expect(progFunding(T, 'welfare')).toBeGreaterThan(before);
  advance(T, YEAR);
  expect(T.progs.welfare!.bonus ?? 0).toBeLessThan(100); // last year's extra is gone; only this year's leftovers remain
});

it('migrates old saves to colonial relief', () => {
  const raw = JSON.parse(JSON.stringify(newGame(5)));
  raw.v = 20; delete raw.overflow; delete raw.navyFund;
  const S = migrate(raw)!;
  expect(S.v).toBe(SAVE_VERSION);
  expect(S.overflow).toBe('relief');
  expect(S.navyFund).toBe(0);
});
