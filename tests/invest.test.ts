// What companies do with their money: invest in your worlds if they trust you, pay it out if wary, move it abroad if not.
import { expect, it } from 'vitest';
import { advance, CO, econ, FLIGHT_SHARE, INVEST_PROD, INVEST_RESERVE, investTargets, investYear, newGame, reserveOf, surplus, YEAR } from '../src/sim';

it('keeps a reserve, and invests half the rest in your busiest worlds when it trusts you', () => {
  const S = newGame(2);
  expect(reserveOf(S, 'mer')).toBe(INVEST_RESERVE);
  S.co.mer.cash = INVEST_RESERVE + 400; S.co.mer.op = 60;
  expect(surplus(S, 'mer')).toBe(200);
  const E = econ(S), T = investTargets(S, E, 'mer'), before = T.map((w) => w.prod);
  expect(T).toContain(S.sys[CO.mer.home]); // Kessa Ring, its home, is among them
  investYear(S, E);
  expect(S.co.mer.cash).toBe(INVEST_RESERVE + 200);
  expect(S.co.mer.inv.home).toBe(200);
  T.forEach((w, i) => expect(w.prod - before[i]).toBeCloseTo((200 / T.length) * INVEST_PROD, 10));
  expect(S.log[0].t).toMatch(/Meridian invested 200 cr/);
});

it('pays its surplus out when wary, and moves it abroad when it distrusts you', () => {
  const S = newGame(2);
  S.co.mer.cash = S.co.ost.cash = INVEST_RESERVE + 400; S.co.mer.op = 40; S.co.ost.op = 10;
  const houses = S.neighbours.houses.cash, prod = S.sys[2].prod;
  investYear(S, econ(S));
  expect(S.co.mer.inv.div).toBe(200);
  expect(S.sys[2].prod).toBe(prod);
  expect(S.co.ost.inv.out).toBe(200);
  expect(S.neighbours.houses.cash - houses).toBeCloseTo((200 * FLIGHT_SHARE) / 3, 10); // split between the Houses, the Throne and the Free Ports
});

it('keeps a colony expedition back while it may found one', () => {
  const S = newGame(2);
  S.ind.colonies = 'open';
  expect(reserveOf(S, 'mer')).toBeGreaterThan(INVEST_RESERVE);
  expect(reserveOf(S, 'sab')).toBe(INVEST_RESERVE); // the Sable Exchange founds no colonies
});

it('does it every year end, and remembers what it did', () => {
  const S = newGame(2);
  S.co.mer.cash = 2000; S.co.mer.op = 70;
  advance(S, YEAR);
  expect(S.co.mer.inv.home).toBeGreaterThan(0);
});
