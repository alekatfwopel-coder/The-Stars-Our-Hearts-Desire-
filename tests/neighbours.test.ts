import { expect, it } from 'vitest';
import { ANTARI_SEAT, advance, foreignColonies, foreignYear, migrate, newGame, SAVE_VERSION, outlook, relPress, RIVALS, borderThreat, YEAR } from '../src/sim';

it('gives each government an outlook from its monopolies and temperament', () => {
  // Open shipbuilding makes ships and colonies cheap; a state monopoly makes them dear.
  expect(outlook('ports').ship).toBeLessThan(outlook('choirs').ship);
  expect(outlook('vantor').colony).toBeLessThan(outlook('integrate').colony);
  // Chartered arms makers lobby for one more warship.
  expect(outlook('houses').patrol).toBe(outlook('throne').patrol + 1);
  expect(outlook('marches').patrol).toBeGreaterThan(outlook('ports').patrol * 3);
  for (const id of RIVALS) expect(outlook(id).traits.length).toBeGreaterThan(2);
});

it('weighs your tariffs by how much each government lives by trade', () => {
  const S = newGame(3);
  S.tariff = 25;
  const tariff = (id: 'ports' | 'integrate') => relPress(S, S.neighbours[id]).find((p) => p.t.includes('tariff'))!.v;
  expect(tariff('ports')).toBe(-6);
  expect(tariff('integrate')).toBe(-1.5);
});

it('makes the Throne watch Velan Reach, the Houses follow the Throne, and Vantor watch your debts', () => {
  const S = newGame(4), throne = S.neighbours.throne, seat = S.sys[ANTARI_SEAT];
  seat.gw = 20;
  expect(relPress(S, throne).some((p) => p.t.includes('Velan Reach') && p.v < 0)).toBe(true);
  seat.gw = 80;
  expect(relPress(S, throne).some((p) => p.t.includes('Velan Reach') && p.v > 0)).toBe(true);
  throne.relations = 90;
  expect(relPress(S, S.neighbours.houses).find((p) => p.t.includes('Throne'))!.v).toBeGreaterThan(0);
  expect(relPress(S, S.neighbours.vantor).some((p) => p.t.includes('never defaulted'))).toBe(true);
  S.defaulted = S.day;
  expect(relPress(S, S.neighbours.vantor).find((p) => p.t.includes('defaulted'))!.v).toBe(-3);
});

it('lets the Marches judge your navy, and keeps the Choirs from starting wars', () => {
  const S = newGame(5);
  expect(relPress(S, S.neighbours.marches).find((p) => p.t.includes('navy'))!.v).toBe(-1);
  for (const id of RIVALS) S.neighbours[id].relations = id === 'choirs' ? 0 : 60;
  S.neighbours.choirs.ships = 9;
  borderThreat(S);
  expect(S.war).toBeNull();
  S.neighbours.marches.relations = 5;
  borderThreat(S);
  expect(S.war?.enemy).toBe('marches');
});

it('chooses policies that differ between games and change what a government does', () => {
  const lines = [1, 2, 3, 4, 5, 6].map((seed) => {
    const S = newGame(seed);
    advance(S, YEAR);
    return RIVALS.map((id) => S.neighbours[id].policy).join(',');
  });
  expect(new Set(lines).size).toBeGreaterThan(1);

  const S = newGame(7), T = newGame(7);
  for (const G of [S, T]) Object.assign(G.neighbours.vantor, { cash: 700, ships: 9 });
  Object.assign(S.neighbours.vantor, { policy: 'expand', review: YEAR });
  Object.assign(T.neighbours.vantor, { policy: 'hoard', review: YEAR });
  foreignYear(S); foreignYear(T);
  expect(foreignColonies(S, 'vantor').length).toBe(foreignColonies(T, 'vantor').length + 1);
  expect(T.neighbours.vantor.decision).toContain('thrift');
});

it("gives old saves' governments a policy at their next review", () => {
  const S = newGame(8), raw = JSON.parse(JSON.stringify(S));
  raw.v = 19;
  for (const g of Object.values(raw.neighbours) as Record<string, unknown>[]) { delete g.policy; delete g.review; }
  const L = migrate(raw)!;
  expect(L.v).toBe(SAVE_VERSION);
  expect(L.neighbours.ports.policy).toBe('hoard');
  advance(L, YEAR);
  expect(L.neighbours.ports.review).toBeGreaterThan(L.day);
});
