import { expect, it } from 'vitest';
import { authPress, avail, bondRate, blocPress, coPress, foreignYear, migrate, mintYear, newGame, outlook, pressures, rate, run, sys, YEAR } from '../src/sim';

it('starts with Meridian as the realm\'s bank, changing nothing', () => {
  const S = newGame(1);
  expect(S.mint).toBe('charter');
  expect(run(S, { type: 'print' })).toMatch(/state mint/);
});

it('lets a state mint print money, at the price of inflation', () => {
  const S = newGame(2);
  S.auth = 50;
  expect(run(S, { type: 'mint', to: 'state' })).toBeUndefined();
  expect(S.auth).toBe(40);
  expect(run(S, { type: 'mint', to: 'open' })).toMatch(/recently/);
  const cash = avail(S), r0 = bondRate(S);
  for (let i = 0; i < 4; i++) expect(run(S, { type: 'print' })).toBeUndefined();
  expect(run(S, { type: 'print' })).toMatch(/100 cr this year/);
  expect(avail(S)).toBe(cash + 100);
  expect(S.infl).toBe(10);
  // Inflation costs every colony goodwill, raises the rate on bonds, and annoys the merchants.
  expect(pressures(S, sys(S, 1)).find((p) => p.t.includes('Prices rising'))!.v).toBe(-1);
  expect(bondRate(S)).toBeCloseTo(r0 + 0.025);
  expect(blocPress(S, 'merchants').find((p) => p.t.includes('Inflation'))!.v).toBe(-2);
  expect(authPress(S).some((p) => p.t.includes('coin the money'))).toBe(true);
  expect(coPress(S, 'mer').find((p) => p.t.includes('state mint'))!.v).toBe(-0.5);
  // Half is gone each year, and the press may run again.
  mintYear(S);
  expect(S.infl).toBe(5);
  expect(run(S, { type: 'print' })).toBeUndefined();
});

it('lets private banks lend more cheaply, to Meridian\'s displeasure', () => {
  const S = newGame(3), T = newGame(3);
  S.debt = T.debt = 100; S.auth = 50;
  run(S, { type: 'mint', to: 'open' });
  expect(rate(S)).toBeCloseTo(rate(T) - 0.01);
  expect(bondRate(S)).toBeCloseTo(bondRate(T) - 0.01);
  expect(coPress(S, 'mer').find((p) => p.t.includes('Private banks'))!.v).toBe(-1);
  expect(blocPress(S, 'merchants').some((p) => p.t === 'Private banks')).toBe(true);
});

it('runs each empire\'s budget through its own mint, and says so', () => {
  const S = newGame(4);
  for (const id of ['throne', 'vantor', 'ports'] as const) expect(outlook(id).traits.join(' ')).toMatch(id === 'throne' ? /prints/ : id === 'vantor' ? /chartered bank/ : /Private banks/);
  // The Throne (state mint) prints for a warship it needs.
  Object.assign(S.neighbours.throne, { cash: 0, ships: 0, policy: 'arm', review: 1e9, relations: 60 });
  // Vantor (chartered bank) settles a colony it cannot quite afford on credit; the Free Ports (private banks) cannot.
  for (const id of ['vantor', 'ports'] as const) Object.assign(S.neighbours[id], { cash: 450, ships: 9, policy: 'expand', review: 1e9, relations: 60 });
  foreignYear(S);
  const { throne, vantor, ports } = S.neighbours;
  expect(throne.infl).toBeGreaterThan(0);
  expect(throne.decision).toMatch(/printed/i);
  expect(vantor.cash).toBeLessThan(0);
  expect(vantor.decision).toMatch(/Settled .* on credit from its bank/);
  expect(ports.cash).toBeGreaterThanOrEqual(0);
  expect(ports.decision).toMatch(/Saving/);
});

it('gives an older save Meridian as its bank and no inflation', () => {
  const S = JSON.parse(JSON.stringify(newGame(5)));
  S.v = 34; delete S.mint; delete S.infl;
  for (const g of Object.values(S.neighbours) as Record<string, unknown>[]) delete g.infl;
  const M = migrate(S)!;
  expect(M.mint).toBe('charter');
  expect(M.infl).toBe(0);
  expect(M.neighbours.throne.infl).toBe(0);
  expect(YEAR).toBeGreaterThan(0);
});
