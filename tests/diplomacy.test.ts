import { expect, it } from 'vitest';
import { advance, econ, foreignColonies, foreignYear, newGame, replay, run, YEAR } from '../src/sim';

it('makes embassies and treaties real commands with costs and annual receipts', () => {
  const S = newGame(21);
  expect(run(S, {type: 'diplomacy', id: 'houses', order: 'trade'})).toContain('55');
  run(S, {type: 'diplomacy', id: 'houses', order: 'mission'});
  run(S, {type: 'diplomacy', id: 'houses', order: 'mission'});
  expect(S.spent).toBe(60);
  run(S, {type: 'diplomacy', id: 'houses', order: 'trade'});
  expect(S.auth).toBe(20);
  expect(econ(S).rev.customs).toBeGreaterThan(0);
  advance(S, YEAR);
  expect(replay(21, S.cmds, S.day)).toEqual(S);
  run(S, {type: 'diplomacy', id: 'houses', order: 'withdraw'});
  expect(econ(S).rev.customs).toBe(0);
});

it('lets neighbours settle without changing another campaign', () => {
  const S = newGame(9), T = newGame(9);
  S.neighbours.houses.cash = 1000;
  S.neighbours.houses.ships = 6;
  Object.assign(S.neighbours.houses, { policy: 'expand', review: YEAR });
  foreignYear(S);
  expect(foreignColonies(S, 'houses').length).toBeGreaterThan(foreignColonies(T, 'houses').length);
  expect(S.neighbours.houses.cash).toBeLessThan(1000);
});
