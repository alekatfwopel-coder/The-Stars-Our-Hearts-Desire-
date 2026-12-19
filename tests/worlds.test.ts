// Worlds with character: a type that sets who grows well there, and a room that caps how many it holds.
import { expect, it } from 'vitest';
import { advance, fit, migrate, newGame, roomFactor, sys, WORLDS, worldOf, YEAR } from '../src/sim';

it('every world has a type and a room', () => {
  const S = newGame(1);
  for (const s of S.sys) { expect(WORLDS[s.wt]).toBeDefined(); expect(s.room).toBeGreaterThan(0); }
  expect(sys(S, 0)).toMatchObject({ wt: 'garden' });
  expect(sys(S, 15).wt).toBe('volcanic'); // Ember
  for (const s of S.sys.filter((x) => x.k === 'foreign')) expect(s.room).toBeGreaterThanOrEqual(Math.round(s.pop * 1.5));
});

it('growth runs at full pace until a world is half full, slows as it fills, and turns to decline when over', () => {
  const S = newGame(1), c = sys(S, 1);
  c.pop = c.room * 0.4; expect(roomFactor(c)).toBe(1);
  c.pop = c.room * 0.75; expect(roomFactor(c)).toBeCloseTo(0.5, 10);
  c.pop = c.room; expect(roomFactor(c)).toBe(0);
  c.pop = c.room * 1.2; expect(roomFactor(c)).toBeLessThan(0);
  const was = c.pop;
  advance(S, YEAR);
  expect(c.pop).toBeLessThan(was);
});

it('harsh worlds slow everyone but the peoples made for them', () => {
  const S = newGame(1), w = sys(S, 12); // Calder, a cold world
  w.pop = 2;
  w.groups = [{ race: 'human', vars: [], share: 1 }];
  expect(fit(w)).toBe(WORLDS.cold.grow);
  w.groups = [{ race: 'human', vars: ['adapted'], share: 1 }];
  expect(fit(w)).toBe(1);
  w.groups = [{ race: 'human', vars: [], share: 0.5 }, { race: 'human', vars: ['adapted'], share: 0.5 }];
  expect(fit(w)).toBeCloseTo(0.5 * WORLDS.cold.grow + 0.5, 10);
});

it('old saves get world types and rooms', () => {
  const S = newGame(1) as unknown as Record<string, unknown>;
  const old = JSON.parse(JSON.stringify(S));
  old.v = 44;
  for (const s of old.sys) { delete s.wt; delete s.room; }
  const M = migrate(old)!;
  for (const s of M.sys) expect(s).toMatchObject(worldOf(s.id, s.pop));
});
