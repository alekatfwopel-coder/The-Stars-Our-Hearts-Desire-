import { expect, it } from 'vitest';
import {
  advance, COLONY_COST, COLONY_SUPPORT, GATE_COST, KIT_COST, laneOf, migrate, nearestGate, newGame, replay, run, SAVE_VERSION, settlerCost, YEAR,
} from '../src/sim';

it('starts Hearth with one working lane and gateways at both ends', () => {
  const S = newGame(1);
  expect(S.lanes).toEqual([{ a: 0, b: 1, o: 'state', cond: 100 }]);
  expect(S.sys.filter((s) => s.gate).map((s) => s.id)).toEqual([0, 1]);
  expect(S.voyages).toEqual([]);
});

it('links a new gateway to the nearest lit one when its ship arrives, not before', () => {
  const S = newGame(2);
  expect(nearestGate(S, 3)!.name).toBe('Hearth');
  expect(run(S, { type: 'gateway', id: 3 })).toMatch(/link to Hearth/);
  expect(S.spent).toBe(GATE_COST);
  expect(run(S, { type: 'gateway', id: 3 })).toMatch(/on its way/);
  const v = S.voyages[0];
  advance(S, v.arrive - S.day - 1);
  expect(laneOf(S, 0, 3)).toBeUndefined();
  advance(S, 1);
  expect(laneOf(S, 0, 3)?.o).toBe('state');
  expect(S.sys[3].gate).toBe(true);
  expect(S.voyages).toEqual([]);
  expect(run(S, { type: 'gateway', id: 3 })).toMatch(/already burns/);
  expect(run(S, { type: 'gateway', id: 9 })).toMatch(/Maw/);
  expect(replay(2, S.cmds, S.day)).toEqual(S);
});

it('lets only the charter holder light gateways, and anyone on an open market', () => {
  const S = newGame(3);
  S.ind.lanes = 'charter'; S.charters.lanes = { co: 'mer', until: 10 * YEAR, share: 0.2 };
  expect(run(S, { type: 'gateway', id: 2 })).toMatch(/Meridian holds the hyperlane charter/);
  S.ind.lanes = 'open'; delete S.charters.lanes;
  expect(run(S, { type: 'gateway', id: 2 })).toMatch(/sets out/);
});

it('fills a colony ship slot by slot: colonists, materials and a gateway', () => {
  const S = newGame(4), w = S.sys[4];
  S.budget = 5000;
  run(S, { type: 'colonize', id: w.id, kit: true, gate: true });
  expect(S.spent).toBe(COLONY_COST + KIT_COST + GATE_COST);
  const v = S.voyages[0];
  expect(v.cargo).toEqual({ col: true, kit: true, gate: true, who: 'human' }); // humans unless you choose other settlers
  expect(w.found).toBe(v.arrive);
  advance(S, v.arrive - S.day);
  expect(w.k).toBe('col');
  expect(w.pop).toBeGreaterThanOrEqual(3); // half as many colonists again
  expect(laneOf(S, 0, 4)).toBeTruthy(); // Dunmore links to Hearth, along the Old Trunk
  expect(settlerCost(S)).toBe(COLONY_SUPPORT);
  S.day += 5 * YEAR;
  expect(settlerCost(S)).toBe(0); // materials halve the years of support

  const T = newGame(4), x = T.sys[17];
  T.budget = 5000;
  run(T, { type: 'colonize', id: x.id, kit: false, gate: false });
  expect(T.spent).toBe(COLONY_COST);
  advance(T, x.found - T.day);
  expect(x.k).toBe('col');
  expect(x.gate).toBe(false);
  expect(T.lanes.some((l) => l.a === x.id || l.b === x.id)).toBe(false); // no gateway, no lane
});

it('has companies send their own gateway ships when they may', () => {
  const S = newGame(5);
  S.ind.lanes = 'open'; S.co.mer.cash = 1000; S.co.ost.cash = 1000;
  advance(S, YEAR);
  expect(S.lanes.some((l) => l.o === 'mer' || l.o === 'ost') || S.voyages.some((v) => v.by !== 'state' && v.cargo.gate)).toBe(true);
});

it('gives old saves gateways wherever a lane runs', () => {
  const raw = JSON.parse(JSON.stringify(newGame(6)));
  raw.v = 21; delete raw.voyages;
  raw.lanes.push({ a: 0, b: 2, o: 'state' });
  for (const s of raw.sys) delete s.gate;
  raw.sys[4].found = 200; raw.sys[4].by = 'state';
  const S = migrate(raw)!;
  expect(S.v).toBe(SAVE_VERSION);
  expect(S.sys.filter((s) => s.gate).map((s) => s.id)).toEqual([0, 1, 2]);
  expect(S.voyages).toHaveLength(1);
  advance(S, 200);
  expect(S.sys[4].k).toBe('col');
  expect(S.sys[4].gate).toBe(true);
});
