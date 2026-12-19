// Occupation and conquered worlds: a prize, and a burden.
import { expect, it } from 'vitest';
import {
  advance, answer, CONQUERED_GW, econ, fleetAt, forces, GARRISON_COST, invadeBlock, migrate, newGame, pressures, relPress, RIVALS, run, sys, TAKEN_GRUDGE, YEAR,
  type GameState, type Rival,
} from '../src/sim';

/** A war with a neighbour that has a settled world within the navy's reach, and that world. */
function warWithTarget(seed: number) {
  for (const id of RIVALS) {
    const S = newGame(seed);
    if (run(S, { type: 'declare', id })) continue;
    const t = S.sys.find((s) => s.k === 'foreign' && s.owner === id && s.pop > 0 && !invadeBlock(S, s.id));
    if (t) return { S, id: id as Rival, t };
  }
  throw new Error('no target');
}
const strong = (S: GameState) => { S.mercs = { str: 200, until: S.day + 5 * YEAR }; };

it('keeps the navy home in peacetime, and lets it carry a war only to the enemy within reach', () => {
  const S = newGame(1);
  const foreign = S.sys.find((s) => s.k === 'foreign' && s.pop > 0)!;
  expect(run(S, { type: 'fleet', to: foreign.id })).toMatch(/peacetime/);
  const { S: W, id, t } = warWithTarget(1);
  const cap = W.sys.find((s) => s.owner === id && s.seat)!;
  expect(invadeBlock(W, cap.id)).toMatch(/capital/);
  const other = W.sys.find((s) => s.k === 'foreign' && s.pop > 0 && s.owner !== id)!;
  expect(invadeBlock(W, other.id)).toMatch(/enemy/);
  expect(run(W, { type: 'fleet', to: t.id })).toMatch(/sets out/);
});

it('fights the battle where the navy stands, and holds a world it takes until the peace', () => {
  const { S, id, t } = warWithTarget(2);
  run(S, { type: 'fleet', to: t.id });
  advance(S, YEAR - 1);
  expect(fleetAt(S)).toBe(t.id);
  strong(S);
  const f = forces(S, S.war!);
  expect(f.at?.id).toBe(t.id);
  expect(f.defence).toBeCloseTo(t.pop * 0.1);
  expect(f.parts.find((p) => p.k === 'mercs')!.v).toBe(200);
  S.rng = 7; // a battle at 96% odds can still be lost; this draw wins it
  advance(S, 1);
  expect(S.war!.held).toEqual([t.id]);
  expect(S.log.some((l) => l.t.startsWith(`${t.name} taken`))).toBe(true);
  expect(S.neighbours[id].ships).toBeLessThan(forces(S, S.war!).enemy + 3);
});

it('lets a beaten enemy cede the worlds you hold: a prize with a garrison, a hostile compact and a grudge', () => {
  const { S, id, t } = warWithTarget(3);
  run(S, { type: 'fleet', to: t.id });
  advance(S, YEAR - 1); strong(S); advance(S, 1); // take it
  S.neighbours[id].ships = 0; S.war!.battle = S.day; advance(S, 1); // and win the war
  expect(S.war).toBeNull();
  const P = S.pets.find((p) => p.type === 'peace')!;
  expect(P.p.ids).toEqual([t.id]);
  const rel = S.neighbours[id].relations, revBefore = econ(S).revT, pop = t.pop;
  answer(S, P.id, 3);
  const c = sys(S, t.id);
  expect([c.k, c.owner, c.gw, c.garrison]).toEqual(['col', S.player, CONQUERED_GW, true]);
  expect(c.pop).toBe(pop);
  expect(c.compact.duty || c.compact.head || c.compact.levy).toBe(false);
  expect(S.neighbours[id].relations).toBe(Math.max(0, rel - TAKEN_GRUDGE));
  expect(relPress(S, S.neighbours[id]).some((p) => p.t.startsWith(`You hold ${c.name}`))).toBe(true);
  expect(pressures(S, c).some((p) => p.t.startsWith('Taken from'))).toBe(true);
  const E = econ(S);
  expect(E.cost.garrison).toBe(GARRISON_COST);
  expect(E.revT).toBeGreaterThan(revBefore); // its taxes are the prize
});

it('a garrison holds a conquered world against its rebels, at a price', () => {
  const { S, id, t } = warWithTarget(4);
  run(S, { type: 'fleet', to: t.id });
  advance(S, YEAR - 1); strong(S); advance(S, 1);
  S.neighbours[id].ships = 0; S.war!.battle = S.day; advance(S, 1);
  answer(S, S.pets.find((p) => p.type === 'peace')!.id, 3);
  run(S, { type: 'fleet', to: 0 });
  advance(S, 200);
  const c = sys(S, t.id);
  c.gw = 5; c.rebels = 6;
  advance(S, 1);
  expect(c.sec).toBe(false);
  expect(run(S, { type: 'garrison', id: c.id })).toMatch(/leaves/);
  expect(econ(S).cost.garrison).toBe(0);
  c.gw = 5; advance(S, 1);
  expect(c.sec).toBe(true);
});

it('returns held worlds after a peace without them, and the navy sails home', () => {
  const { S, t } = warWithTarget(5);
  run(S, { type: 'fleet', to: t.id });
  advance(S, YEAR - 1); strong(S); advance(S, 1);
  expect(S.war!.held).toContain(t.id);
  run(S, { type: 'peace' });
  expect(S.war).toBeNull();
  expect(sys(S, t.id).k).toBe('foreign');
  expect(S.fleet.path[S.fleet.path.length - 1]).toBe(0);
});

it('upgrades older saves', () => {
  const { S } = warWithTarget(6);
  const raw = JSON.parse(JSON.stringify(S));
  raw.v = 37; delete raw.war.held;
  for (const s of raw.sys) { delete s.taken; delete s.garrison; }
  const M = migrate(raw)!;
  expect(M.war!.held).toEqual([]);
  expect(M.sys[3].taken).toBe(-1);
});
