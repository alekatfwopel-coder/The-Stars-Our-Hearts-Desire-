import { expect, it } from 'vitest';
import { advance, groupName, groupSize, land, migrate, mood, moodPress, newGame, sys, YEAR } from '../src/sim';

const sum = (L: { share: number }[]) => L.reduce((a, x) => a + x.share, 0);

it('gives every settled world peoples whose shares add up to its population', () => {
  const S = newGame(1);
  for (const s of S.sys) {
    if (s.k === 'cap' || s.k === 'col' || (s.k === 'foreign' && s.pop > 0)) expect(sum(s.groups)).toBeCloseTo(1, 9);
    else expect(s.groups).toEqual([]);
  }
  const v = sys(S, 3);
  expect(groupName(v.groups[0])).toBe('Housed Antar');
  expect(groupSize(v, v.groups[0])).toBeCloseTo(8.4, 5); // the Antari majority of Velan Reach
  advance(S, 5 * YEAR);
  for (const s of S.sys) if (s.groups.length) expect(sum(s.groups)).toBeCloseTo(1, 9); // growth keeps the mix
});

it('settles a colony with its founder\'s people', () => {
  const S = newGame(2), w = sys(S, 10);
  w.by = 'ost';
  land(S, w);
  expect(w.groups.map(groupName)).toEqual(['Housed Antar', 'Humans']);
});

it('explains a mood by the world\'s goodwill and the people\'s own lean', () => {
  const S = newGame(3), v = sys(S, 3), antar = v.groups[0], human = v.groups[1];
  expect(mood(S, v, human)).toBe(Math.round(v.gw));
  v.imp.head = true;
  expect(moodPress(S, v, antar).map((p) => p.t)).toContain('A head tax, which the Antar never accept');
  expect(mood(S, v, antar)).toBeLessThan(mood(S, v, human));
  S.neighbours.throne.relations = 80;
  expect(moodPress(S, v, antar).some((p) => p.t.includes('Throne') && p.v === 6)).toBe(true);
});

it('gives old saves their peoples', () => {
  const S = newGame(4), w = sys(S, 11);
  w.by = 'mer'; land(S, w);
  const raw = JSON.parse(JSON.stringify(S));
  raw.v = 22; // before groups, and before the other empires' worlds joined the simulation
  raw.sys = raw.sys.filter((s: { k: string }) => s.k !== 'foreign');
  for (const s of raw.sys) { delete s.groups; delete s.owner; }
  for (const g of Object.values(raw.neighbours) as Record<string, unknown>[]) g.population = {};
  raw.neighbours.choirs.population = { 58: 20, 61: 2 }; // the Choirs had settled Thrae
  const M = migrate(raw)!;
  expect(M.sys.map((s) => s.groups)).toEqual(S.sys.map((s) => s.id === 61 ? [{ race: 'khlalomn', vars: ['choired'], share: 1 }] : s.groups));
  expect(M.sys[61].pop).toBe(2);
  expect(M.sys[58].pop).toBe(20);
});
