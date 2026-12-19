// Companies that rise during the game: absent at the start, arriving for a stated reason, bidding only for their own trades.
import { expect, it } from 'vitest';
import { active, advance, ARRIVAL, bid, CO, econ, escortStr, migrate, newGame, run, YEAR } from '../src/sim';

it('starts with Meridian and Ostrevan alone; newcomers earn nothing and bid for nothing until they arrive', () => {
  const S = newGame(1);
  expect(active(S)).toEqual(['mer', 'ost']);
  expect(bid(S, 'ships', 'sab').why).toMatch(/no office/);
  expect(bid(S, 'ships', 'sab').why).toContain(ARRIVAL.sab!.why);
  advance(S, YEAR);
  expect(S.co.sab.cash).toBe(100);
  expect(Object.values(econ(S).ci.sab).every((v) => v === 0)).toBe(true);
});

it('brings the Sable Exchange with a Free Ports treaty, to bid for shipyards and lanes but not arms', () => {
  const S = newGame(1);
  S.neighbours.ports.treaty = true;
  advance(S, 30);
  expect(active(S)).toContain('sab');
  expect(S.log.some((l) => l.t.startsWith('Sable Exchange has opened an office'))).toBe(true);
  expect(bid(S, 'arms', 'sab').why).toMatch(/does not take arms/);
  S.co.sab.cash = 500;
  expect(bid(S, 'ships', 'sab').ok).toBe(true);
  S.auth = 100;
  expect(run(S, { type: 'charter', k: 'ships', co: 'sab' })).toBeUndefined();
  expect(econ(S).rev.fees_sab).toBeGreaterThan(0);
});

it('brings Corvane with a research program, and the Grey Lantern Company with a war, whose fleet is the strongest for hire', () => {
  const S = newGame(1);
  S.auth = 100;
  run(S, { type: 'establish', p: 'research' });
  advance(S, 30);
  expect(active(S)).toContain('cor');
  expect(active(S)).not.toContain('lan');
  S.ind.arms = 'open';
  advance(S, 30);
  expect(active(S)).toContain('lan');
  S.co.lan.cash = S.co.mer.cash = 200;
  expect(escortStr(S, 'lan')).toBeCloseTo(escortStr(S, 'mer') * CO.lan.fleet);
});

it('upgrades an older save: the old companies were always there, the newcomers not yet', () => {
  const S = newGame(1), raw = JSON.parse(JSON.stringify(S));
  raw.v = 40;
  for (const co of ['sab', 'cor', 'lan']) delete raw.co[co];
  delete raw.co.mer.since; delete raw.co.ost.since;
  const M = migrate(raw)!;
  expect(M.co.mer.since).toBe(0);
  expect(M.co.lan.since).toBe(-1);
  expect(active(M)).toEqual(['mer', 'ost']);
});
