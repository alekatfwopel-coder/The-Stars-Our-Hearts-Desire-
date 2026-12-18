// Wars start for legible reasons and end in peace deals.
import { expect, it } from 'vitest';
import {
  advance, answer, borderThreat, declare, diplomacy, migrate, newGame, offerPeace, PEACE_TARIFF, peaceBlock, run, tariffCap, tariffOnYou, warRisk, YEAR,
} from '../src/sim';

it('remembers the wrongs a government goes to war over, and warns you first', () => {
  const S = newGame(1), g = S.neighbours.marches;
  g.relations = 60; diplomacy(S, 'marches', 'nap'); diplomacy(S, 'marches', 'leave_nap');
  expect(g.grudges[0].t).toMatch(/non-aggression pact/);
  advance(S, YEAR + 1); // the notice runs out
  g.relations = 22; g.ships = 7; g.cash = 200;
  expect(warRisk(S, g)).toMatch(/Goes to war at 15 relations.*non-aggression pact/);
  g.relations = 10;
  expect(warRisk(S, g)).toMatch(/^Ready to go to war/);
  borderThreat(S);
  expect(S.war?.enemy).toBe('marches');
  expect(S.war!.cause.join(' ')).toMatch(/non-aggression pact/);
  expect(S.log.some((l) => /Marches goes to war at .*Its grievance: .*non-aggression pact/.test(l.t))).toBe(true);
});

it('caps your tariff when you lose a war over it', () => {
  const S = newGame(2), g = S.neighbours.ports;
  run(S, { type: 'rate', which: 'tariff', v: 28 });
  g.relations = 10; g.ships = 6; g.cash = 200;
  expect(declare(S, 'ports', true)).toBeUndefined();
  expect(S.war!.demand).toBe('tariff');
  S.war!.losses = 1;
  expect(offerPeace(S)).toMatch(/winning/);
  run(S, { type: 'concede' });
  expect(S.war).toBeNull();
  expect(S.tariff).toBe(PEACE_TARIFF);
  run(S, { type: 'rate', which: 'tariff', v: 25 });
  expect(S.tariff).toBe(PEACE_TARIFF);
  advance(S, 5 * YEAR + 1);
  expect(tariffCap(S)).toBe(30);
});

it('lets you choose your terms when you win', () => {
  for (const [i, check] of [
    [0, (S: ReturnType<typeof newGame>) => expect(S.neighbours.vantor.grudges[0].t).toMatch(/reparations/)],
    [1, (S: ReturnType<typeof newGame>) => expect(tariffOnYou(S, S.neighbours.vantor)).toBe(0)],
    [2, (S: ReturnType<typeof newGame>) => { expect(S.neighbours.vantor.nap).toBe(true); expect(S.neighbours.vantor.relations).toBe(50); }],
  ] as const) {
    const S = newGame(3);
    run(S, { type: 'declare', id: 'vantor' });
    S.neighbours.vantor.ships = 0; // its fleet is gone before the battle
    advance(S, YEAR);
    expect(S.war).toBeNull();
    const P = S.pets.find((p) => p.type === 'peace')!;
    expect(P.p.realm).toBe('vantor');
    answer(S, P.id, i);
    check(S);
  }
});

it('takes reparations by default if you never answer', () => {
  const S = newGame(4);
  run(S, { type: 'declare', id: 'vantor' });
  S.neighbours.vantor.ships = 0; S.neighbours.vantor.cash = 100;
  advance(S, YEAR + 121);
  expect(S.pets.some((p) => p.type === 'peace')).toBe(false);
  expect(S.neighbours.vantor.cash).toBeLessThan(100);
});

it('makes peace without terms while the enemy is not winning', () => {
  const S = newGame(5);
  run(S, { type: 'declare', id: 'ports' });
  S.mercs = { str: 50, until: S.day + YEAR * 3 }; // far stronger than the enemy
  expect(peaceBlock(S)).toBeUndefined();
  expect(run(S, { type: 'peace' })).toBeUndefined();
  expect(S.war).toBeNull();
  expect(S.flags.indemnityUntil ?? 0).toBe(0);
});

it('upgrades a save with a war in progress', () => {
  const S = newGame(6);
  run(S, { type: 'declare', id: 'ports' });
  const raw = JSON.parse(JSON.stringify(S));
  delete raw.war.cause; delete raw.war.demand; raw.v = 36;
  for (const g of Object.values(raw.neighbours) as Record<string, unknown>[]) delete g.grudges;
  const M = migrate(raw)!;
  expect(M.war!.demand).toBe('indemnity');
  expect(M.neighbours.ports.grudges).toEqual([]);
});
