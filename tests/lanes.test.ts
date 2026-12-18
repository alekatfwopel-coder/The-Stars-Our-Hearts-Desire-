import { expect, it } from 'vitest';
import { advance, DECAY, econ, LANE_UPKEEP, laneOf, laneYear, newGame, RELIGHT_COST, run, sys, upkeep, YEAR } from '../src/sim';

it('keeps your lanes in repair while you pay for them, and lets one go dark when you stop', () => {
  const S = newGame(1), l = S.lanes[0];
  const cost = econ(S).cost.lanes;
  expect(cost).toBeGreaterThan(0);
  expect(run(S, { type: 'maintain', a: 0, b: 1, keep: false })).toBeUndefined();
  expect(econ(S).cost.lanes).toBe(0); // no longer part of network upkeep
  expect(upkeep(S, econ(S), l).paid).toBe(false);
  laneYear(S);
  expect(l.cond).toBe(100 - DECAY);
  run(S, { type: 'maintain', a: 0, b: 1, keep: true });
  laneYear(S);
  expect(l.cond).toBe(100); // repaired once paid for again
  run(S, { type: 'maintain', a: 0, b: 1, keep: false });
  for (let i = 0; i < 3; i++) laneYear(S);
  expect(laneOf(S, 0, 1)).toBeUndefined();
  expect(S.dark).toContainEqual({ a: 0, b: 1 });
  expect(S.log.some((e) => /gone dark/.test(e.t))).toBe(true);
});

it('relights a dark lane between two lit gateways', () => {
  const S = newGame(2);
  S.lanes = []; S.dark.push({ a: 0, b: 1 });
  expect(run(S, { type: 'relight', a: 0, b: 4 })).toMatch(/gateway/); // Hearth – Dunmore is dark, but Dunmore has no gateway
  expect(run(S, { type: 'relight', a: 0, b: 2 })).toMatch(/no dark lane/);
  S.budget = 500;
  expect(run(S, { type: 'relight', a: 0, b: 1 })).toBeUndefined();
  expect(laneOf(S, 0, 1)).toMatchObject({ o: 'state', cond: 100 });
  expect(S.spent).toBe(RELIGHT_COST);
});

it('lets the treasury\'s lanes decay in a year it could not pay its suppliers', () => {
  const S = newGame(3);
  S.acc.cost = 5000; S.co.mer.cash = 0; // a deficit nobody will lend for
  advance(S, YEAR);
  expect(S.bonds.length).toBeGreaterThan(0);
  expect(S.lanes[0].cond).toBe(100 - DECAY);
  expect(S.log.some((e) => /is decaying.*went unpaid/.test(e.t))).toBe(true);
  S.flags.unpaid = -1; // a year the treasury pays its suppliers
  laneYear(S);
  expect(S.lanes[0].cond).toBe(100);
});

it('makes companies pay upkeep from their tolls, let unprofitable lanes go, and ask you to save a colony\'s lane', () => {
  const S = newGame(4);
  run(S, { type: 'charter', k: 'lanes', co: 'mer' });
  const l = laneOf(S, 0, 1)!;
  expect(l.o).toBe('mer'); // your lane was sold with the charter
  S.co.mer.toll = 0; // tolls that pay nothing
  const cash = S.co.mer.cash;
  laneYear(S);
  expect(l.cond).toBe(100 - DECAY);
  expect(S.co.mer.cash).toBe(cash); // it pays nothing for a lane it is letting go
  const p = S.pets.find((x) => x.type === 'lane');
  expect(p?.p).toEqual({ c: 1, b: 0 });
  S.budget = 500;
  run(S, { type: 'answer', id: p!.id, i: 0 });
  expect(l.o).toBe('state');
  expect(sys(S, 1).ledger.some((e) => /saved our lane/.test(e.t))).toBe(true);
  S.co.mer.toll = 40;
  const k = laneOf(S, 0, 1)!; k.o = 'mer';
  if (upkeep(S, econ(S), k).paid) { const c = S.co.mer.cash; laneYear(S); expect(S.co.mer.cash).toBe(c - LANE_UPKEEP); }
});
