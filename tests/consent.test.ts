import { expect, it } from 'vitest';
import { advance, avail, consentPress, grantVal, migrate, negChance, newGame, run, sumP, YEAR } from '../src/sim';

it('treats grants as emergency relief, with a separate clock for each colony', () => {
  const S = newGame(9), c = S.sys[3], odds = negChance(S, c);
  c.gw = 20;
  for (let i = 0; i < 20; i++) run(S, { type: 'grant', id: 3 });
  expect([c.gw, avail(S), negChance(S, c)]).toEqual([30, 120, odds]);
  expect(grantVal(S, c)).toBe(0);
  advance(S, YEAR * 2);
  c.gw = 47;
  expect(grantVal(S, c)).toBe(3);
  run(S, { type: 'grant', id: 3 });
  expect(c.gw).toBe(50);
});

it('respects local traditions and penalizes coercion independently of goodwill', () => {
  const S = newGame(8), c = S.sys[3], before = sumP(consentPress(S, c));
  c.gw = 100;
  const odds = negChance(S, c);
  run(S, { type: 'impose', id: c.id, o: 'head' });
  expect(sumP(consentPress(S, c))).toBeLessThan(before);
  advance(S, 90);
  expect(negChance(S, c)).toBeLessThan(odds);
  const old = JSON.parse(JSON.stringify(S));
  old.v = 13;
  delete old.sys[3].consent;
  expect(migrate(old)!.sys[3].consent).toBe(38);
});
