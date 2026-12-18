import { expect, it } from 'vitest';
import { advance, land, claimBlock, CLAIM_ANGER, econ, foreignColonies, foreignYear, isClaim, migrate, newGame, REACH, run, SAVE_VERSION, sys, YEAR } from '../src/sim';

it('gives empty claims varied starting productivity that stays fixed across seeds', () => {
  const claims = (seed: number) => newGame(seed).sys.filter(isClaim).map(w => w.prod);
  const values = claims(11);
  expect(values).toEqual(claims(22));
  expect([...new Set(values)].sort((a, b) => a - b)).toEqual([0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15]);
});

it('lets colonists settle another empire\'s empty claim within reach, and the claimant resents it', () => {
  const S = newGame(1), w = sys(S, 53); // Wayfarer, a Free Ports claim past Selk
  expect(isClaim(w)).toBe(true);
  expect(claimBlock(S, w)).toMatch(/too far/); // nothing is in reach at the start
  land(S, sys(S, 14)); // settle Selk first
  expect(claimBlock(S, w)).toBeUndefined();
  expect(claimBlock(S, sys(S, 32))).toMatch(new RegExp(`within ${REACH}`)); // Ophal, deep in the Throne's space
  expect(run(S, { type: 'colonize', id: 32 })).toMatch(/too far/);
  S.budget = 2000;
  expect(run(S, { type: 'colonize', id: 53, gate: true })).toBeUndefined();
  expect(w.found).toBeGreaterThan(S.day);
  advance(S, w.found - S.day - 1);
  const rel = S.neighbours.ports.relations;
  advance(S, 1);
  expect(w).toMatchObject({ k: 'col', owner: 'hearth', claim: 'ports', by: 'state' });
  expect(w.prod).toBeGreaterThan(0);
  expect(S.neighbours.ports.relations).toBe(rel - CLAIM_ANGER);
  expect(foreignColonies(S, 'ports').some((x) => x.id === 53)).toBe(false);
  expect(econ(S).out[53]).toBeGreaterThan(0); // it trades with the rest of your realm
  expect(w.gate).toBe(true); // its gateway was lit on landing
  expect(S.lanes.some((l) => l.a === 53 || l.b === 53)).toBe(true);
  expect(run(S, { type: 'fleet', to: 53 })).toMatch(/sets out/); // and the navy can reach it
});

it('brings more claims within reach as your realm grows', () => {
  const S = newGame(2), coil = sys(S, 40); // an Integrate claim beyond Harrowgate
  expect(claimBlock(S, coil)).toMatch(/too far/);
  S.budget = 5000; run(S, { type: 'colonize', id: 19 }); advance(S, sys(S, 19).found - S.day);
  expect(sys(S, 19).k).toBe('col');
  expect(claimBlock(S, coil)).toBeUndefined();
});

it('keeps a neighbour off a claim your colonists are flying to, and refuses a gateway alone', () => {
  const S = newGame(3);
  S.budget = 2000; land(S, sys(S, 14));
  expect(run(S, { type: 'colonize', id: 53 })).toBeUndefined(); // Wayfarer, a Free Ports claim
  expect(run(S, { type: 'gateway', id: 55 })).toMatch(/Settle it first/);
  const g = S.neighbours.ports; g.policy = 'expand'; g.cash = 99999; g.ships = 99; g.review = 99999;
  foreignYear(S);
  expect(sys(S, 53).pop).toBe(0);
  expect(sys(S, 55).pop).toBe(2); // it settled another claim instead
});

it('gives old saves their claims\' productivity', () => {
  const raw = JSON.parse(JSON.stringify(newGame(4)));
  raw.v = 25;
  for (const s of raw.sys) if (s.k === 'foreign') { s.prod = 0; s.base = 0; }
  const S = migrate(raw)!;
  expect(S.v).toBe(SAVE_VERSION);
  expect(sys(S, 53).prod).toBe(newGame(4).sys[53].prod);
  advance(S, YEAR);
});
