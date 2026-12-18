import { expect, it } from 'vitest';
import { advance, borderThreat, econ, forces, newGame, replay, run, YEAR } from '../src/sim';

it('makes mobilisation, a fleet deployment and a battle replayable', () => {
  const S = newGame(3);
  run(S, {type: 'declare', id: 'ports'});
  expect([S.auth, S.spent]).toEqual([10, 60]);
  expect(econ(S).cost.campaign).toBe(36); // 12 + 4 × 3 warships, half as much again: Meridian's depots won't fuel a war on its customers cheaply
  const w = S.war!;
  expect(forces(S, w).navy).toBe(false);
  run(S, {type: 'fleet', to: w.front});
  advance(S, YEAR - 1);
  expect(forces(S, w).navy).toBe(true);
  advance(S, 1);
  expect(w.wins + w.losses).toBe(1);
  expect(replay(3, S.cmds, S.day)).toEqual(S);
  advance(S, YEAR);
  expect(S.war).toBeNull();
  expect(econ(S).cost.campaign).toBe(0);
  expect(run(S, {type: 'declare', id: 'ports'})).toMatch(/Truce/);
});

it('lets an angry neighbour attack, then respects surrender and the truce', () => {
  const S = newGame(1);
  S.neighbours.marches.relations = 10;
  borderThreat(S);
  expect(S.war?.enemy).toBe('marches');
  expect(run(S, {type: 'diplomacy', id: 'marches', order: 'trade'})).toContain('peace');
  run(S, {type: 'concede'});
  expect(econ(S).cost.indemnity).toBe(40);
  S.neighbours.marches.relations = 10;
  borderThreat(S);
  expect(S.war).toBeNull();
});
