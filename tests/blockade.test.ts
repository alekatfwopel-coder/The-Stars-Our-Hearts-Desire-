import { expect, it } from 'vitest';
import { advance, blockade, econ, newGame, pirateBase, raidsPerYear, run, YEAR } from '../src/sim';

it('requires a supplied fleet and always allows some raiders to escape', () => {
  const S = newGame(3);
  expect(run(S, { type: 'assault' })).toContain('Maw');
  S.fleet.at = 9;
  expect(blockade(S)).toBe(1);
  expect(raidsPerYear(S)).toBeGreaterThan(0);
  expect(econ(S).cost.supply).toBe(9);
  S.pir.str = 9;
  expect(blockade(S)).toBeLessThan(0.5);
  S.fleet.stores = 0;
  S.fleet.wear = YEAR - 1;
  advance(S, 1);
  expect(S.fleet.ships).toHaveLength(2);
  S.fleet.at = 0;
  advance(S, 90);
  expect(S.fleet.stores).toBe(YEAR);
  expect(econ(S).cost.supply).toBe(0);
});

it('lets the fleet disperse a breakaway camp', () => {
  const S = newGame(5);
  S.pir.refuge = 5; S.pir.until = YEAR; S.fleet.at = 9;
  expect(blockade(S)).toBe(0);
  expect(pirateBase(S).id).toBe(5);
  S.fleet.at = 5;
  advance(S, 1);
  expect(pirateBase(S).id).toBe(9);
});
