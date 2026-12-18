import { expect, it } from 'vitest';
import { borderThreat, customs, declarationBlock, foreignYear, migrate, napNotice, newGame, relPress, rivalsOf, run, tie, tiePress, tiesYear, coPress, YEAR } from '../src/sim';

it('signs a non-aggression pact that stops either side starting a war', () => {
  const S = newGame(1), g = S.neighbours.marches;
  g.relations = 40;
  expect(run(S, { type: 'diplomacy', id: 'marches', order: 'nap' })).toMatch(/45 relations/);
  g.relations = 50;
  const auth = S.auth;
  expect(run(S, { type: 'diplomacy', id: 'marches', order: 'nap' })).toBeUndefined();
  expect(g.nap).toBe(true);
  expect(S.auth).toBe(auth - 5);
  expect(relPress(S, g).some((p) => p.t.includes('non-aggression') && p.v > 0)).toBe(true);
  expect(declarationBlock(S, 'marches')).toMatch(/notice/);
  // Even a hostile Marches cannot challenge you while the pact holds...
  Object.assign(g, { relations: 5, ships: 12, cash: 500 });
  borderThreat(S);
  expect(S.war).toBeNull();
  // ...and when it renounces the pact, a year's notice still protects you.
  foreignYear(S);
  expect(g.nap).toBe(false);
  expect(napNotice(S, 'marches')).toBeGreaterThan(300);
  borderThreat(S);
  expect(S.war).toBeNull();
  S.day += YEAR;
  g.relations = 5;
  borderThreat(S);
  expect(S.war?.enemy).toBe('marches');
});

it('gives notice on a pact you leave, at a cost in relations', () => {
  const S = newGame(2), g = S.neighbours.throne;
  Object.assign(g, { nap: true, relations: 50 });
  run(S, { type: 'diplomacy', id: 'throne', order: 'leave_nap' });
  expect(g.nap).toBe(false);
  expect(g.relations).toBe(40);
  expect(declarationBlock(S, 'throne')).toMatch(/runs \d+ more days/);
});

it('opens your lanes to a trade partner, whose tolls go to whoever runs them', () => {
  const S = newGame(3), g = S.neighbours.ports;
  g.relations = 60;
  expect(run(S, { type: 'diplomacy', id: 'ports', order: 'lanes' })).toMatch(/trade treaty/);
  g.treaty = true;
  const before = customs(S);
  run(S, { type: 'diplomacy', id: 'ports', order: 'lanes' });
  expect(g.lanes).toBe(true);
  // Your lanes start as a state monopoly, so the tolls are yours.
  expect(customs(S)).toBeGreaterThan(before);
  expect(relPress(S, g).some((p) => p.t.includes('your lanes'))).toBe(true);
  // Under a charter they go to the holder instead, who likes it.
  S.ind.lanes = 'charter'; S.charters.lanes = { co: 'mer', share: 0.1, until: 1e9 };
  expect(customs(S)).toBe(before);
  expect(coPress(S, 'mer').some((p) => p.t.includes('Foreign traders'))).toBe(true);
  // Leaving the trade treaty closes them.
  run(S, { type: 'diplomacy', id: 'ports', order: 'withdraw' });
  expect(g.lanes).toBe(false);
});

it('lets neighbouring governments sign pacts that end their friction and their arming', () => {
  const S = newGame(4), t = tie(S, 'integrate', 'vantor');
  t.rel = 30;
  expect(rivalsOf(S, 'vantor')).toContain('integrate');
  t.rel = 50;
  tiesYear(S);
  expect(t.nap).toBe(true);
  expect(tiePress(S, 'integrate', 'vantor').some((p) => p.t === 'Their non-aggression pact')).toBe(true);
  expect(tiePress(S, 'integrate', 'vantor').some((p) => p.t.includes('share a border'))).toBe(false);
  t.rel = 30;
  expect(rivalsOf(S, 'vantor')).not.toContain('integrate');
  t.rel = 15;
  tiesYear(S);
  expect(t.nap).toBe(false);
  // Far-apart governments never sign one.
  tie(S, 'throne', 'vantor').rel = 80;
  tiesYear(S);
  expect(tie(S, 'throne', 'vantor').nap).toBe(false);
});

it('upgrades an older save with no pacts', () => {
  const S = JSON.parse(JSON.stringify(newGame(5)));
  S.v = 33;
  for (const g of Object.values(S.neighbours) as Record<string, unknown>[]) { delete g.nap; delete g.lanes; }
  for (const t of Object.values(S.ties) as Record<string, unknown>[]) delete t.nap;
  const M = migrate(S)!;
  expect(M.neighbours.ports.nap).toBe(false);
  expect(tie(M, 'houses', 'throne').nap).toBe(false);
});
