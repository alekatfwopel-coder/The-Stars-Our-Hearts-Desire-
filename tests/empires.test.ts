import { expect, it } from 'vitest';
import { advance, foreignColonies, HOME, newGame, REALM, replay, run, sys, YEAR, type GameState } from '../src/sim';
import { BOTS } from '../scripts/bots';

/** Who should own a system, from the colony rules: your realm owns the capital, outposts and colonies that haven't left. */
const expected = (S: GameState) => S.sys.map((s) => s.k === 'foreign' ? REALM.find((r) => r.id === s.id)!.emp
  : s.k === 'cap' || s.k === 'site' || (s.k === 'col' && !s.sec && !s.unaligned) ? S.player : null);

it('holds the whole region in one list of systems, each with an owner, and the player is one empire among them', () => {
  const S = newGame(1);
  expect(S.player).toBe(HOME);
  expect(S.sys.length).toBe(78);
  expect(S.sys.map((s) => s.owner)).toEqual(expected(S));
  expect(sys(S, 58).owner).toBe('choirs');
  expect(sys(S, 76).owner).toBeNull(); // Orrery, a free world
  expect(foreignColonies(S, 'choirs').map((w) => w.id)).toEqual(S.sys.filter((s) => s.owner === 'choirs' && s.pop > 0).map((s) => s.id));
});

it('keeps owners in step with the colony rules through whole games', () => {
  for (const name of ['settler', 'liberal', 'greedy']) {
    const S = newGame(3);
    while (!S.over) { BOTS[name](S); advance(S, 30); S.events.length = 0; }
    expect(S.sys.map((s) => s.owner), name).toEqual(expected(S));
  }
}, 30_000);

it('records which empire gave each command, and refuses orders for another empire', () => {
  const S = newGame(2);
  run(S, { type: 'rate', which: 'tariff', v: 12 });
  expect(S.cmds[0]).toMatchObject({ type: 'rate', empire: HOME, day: 0 });
  expect(run(S, { type: 'rate', which: 'tariff', v: 30 }, 'vantor')).toMatch(/your own government/);
  expect(S.tariff).toBe(12);
  expect(S.cmds.length).toBe(1);
  advance(S, YEAR);
  expect(replay(2, S.cmds, S.day)).toEqual(S);
});

it('grows and settles the other empires\' worlds in the same list', () => {
  const S = newGame(5), before = S.sys.filter((s) => s.k === 'foreign' && s.pop > 0).length;
  for (const g of Object.values(S.neighbours)) { g.policy = 'expand'; g.cash = 5000; g.ships = 99; }
  advance(S, YEAR);
  const after = S.sys.filter((s) => s.k === 'foreign' && s.pop > 0);
  expect(after.length).toBeGreaterThan(before);
  for (const s of after) expect(s.groups.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 9);
});

it('runs the 78-system region smoothly at top speed', () => {
  // At 4× a year passes in 15 seconds: 24 days a second, so a day may take at most about 40 ms with nothing else to do.
  // The simulation must leave most of each frame to drawing: a day must average under 4 ms.
  const S = newGame(9);
  advance(S, 30); // warm up
  const t = performance.now();
  advance(S, YEAR);
  const perDay = (performance.now() - t) / YEAR;
  expect(perDay).toBeLessThan(4);
});
