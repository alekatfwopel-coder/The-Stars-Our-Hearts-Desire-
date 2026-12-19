// Crowding and the pull of the frontier: full colonies resent the crush, and crowded worlds send people, content or
// not, to your worlds with room.
import { describe, expect, it } from 'vitest';
import { CROWD_MAX, crowdPress, econ, migrate, migrationYear, newGame, PULL_MAX, pressures, sys, YEAR } from '../src/sim';
import type { GameState } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1, kessa = 2, velan = 3;
const realm = (S: GameState) => [0, tarrow, kessa, velan].reduce((a, id) => a + sys(S, id).pop, 0);
/** Everyone content, so only the pull of the frontier moves people: Tarrow crowded, Velan with room, the rest in between. */
function setup(seed = 4) {
  const S = newGame(seed);
  for (const id of [0, tarrow, kessa, velan]) sys(S, id).gw = 75;
  const fill = (id: number, f: number) => { const s = sys(S, id); s.pop = s.room * f; };
  fill(0, 0.4); fill(tarrow, 0.9); fill(kessa, 0.4); fill(velan, 0.3);
  return S;
}

describe('crowding', () => {
  it('makes a full colony resent the crush, more the fuller it is, up to a cap', () => {
    const S = newGame(4), c = sys(S, tarrow);
    c.pop = c.room * 0.6; expect(crowdPress(c)).toBeUndefined();
    c.pop = c.room * 0.8; expect(crowdPress(c)!.v).toBeCloseTo(-1.2, 6);
    c.pop = c.room * 2; expect(crowdPress(c)!.v).toBe(-CROWD_MAX);
    c.pop = c.room * 0.9;
    expect(pressures(S, c).some((p) => p.t.startsWith('Crowded: 90%'))).toBe(true);
  });

  it('sends content people from a crowded world to worlds with room, by the room each has left', () => {
    const S = setup(), t = sys(S, tarrow), k = sys(S, kessa), v = sys(S, velan), h = sys(S, 0);
    S.emig = 'recruit'; // no permits; and no colony is new, so the companies spread them like anyone else
    const before = realm(S), was = { t: t.pop, k: k.pop, v: v.pop, h: h.pop };
    const spare = { k: k.room - k.pop, v: v.room - v.pop, h: h.room - h.pop };
    migrationYear(S);
    const sent = was.t - t.pop;
    expect(sent).toBeCloseTo(was.t * PULL_MAX * 0.8, 6); // 90% full: four fifths of the way from half full to full
    expect(realm(S)).toBeCloseTo(before, 6);
    const tot = spare.k + spare.v + spare.h;
    expect(v.pop - was.v).toBeCloseTo((sent * spare.v) / tot, 6);
    expect(h.pop - was.h).toBeCloseTo((sent * spare.h) / tot, 6);
    expect(S.migr.room).toBeCloseTo(sent, 2);
    for (const s of [t, k, v, h]) expect(s.groups.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 6);
  });

  it('moves half as many on permits, ships them all to the newest colony, or lets a quarter go abroad', () => {
    const go = (e: GameState['emig'], prep?: (S: GameState) => void) => {
      const S = setup(); S.emig = e; prep?.(S);
      const t = sys(S, tarrow).pop; migrationYear(S);
      return { S, sent: t - sys(S, tarrow).pop };
    };
    const open = go('recruit'), closed = go('closed');
    expect(closed.sent).toBeCloseTo(open.sent / 2, 6);
    const kWas = sys(setup(), kessa).pop, fr = go('recruit', (S) => { sys(S, kessa).found = S.day; });
    expect(sys(fr.S, kessa).pop - kWas).toBeCloseTo(fr.sent, 6);
    const free = go('free', (S) => { sys(S, tarrow).gw = 60; }); // no newcomers to Tarrow, so what it sent is all that changed
    expect(free.S.migr.left).toBeCloseTo(free.sent / 4, 2);
  });

  it('sends no one to a world without goodwill or room', () => {
    const S = setup();
    for (const id of [kessa, velan]) sys(S, id).gw = 20;
    sys(S, 0).pop = sys(S, 0).room * 0.8;
    const t = sys(S, tarrow).pop;
    migrationYear(S);
    expect(sys(S, tarrow).pop).toBe(t);
    expect(S.migr.room).toBe(0);
  });

  it('upgrades older saves and explains itself', () => {
    const old = JSON.parse(JSON.stringify(newGame(4)));
    delete old.migr.room; old.v = 45;
    expect(migrate(old)!.migr.room).toBe(0);
    const S = setup();
    expect(tip(S, econ(S), 't:crowding')).not.toBeNull();
    const w = tip(S, econ(S), `world:${tarrow}`)!;
    expect(w.body).toContain('Crowding');
    expect(w.body).toContain('Leaving each year to seek room');
    expect(S.day).toBeLessThan(YEAR);
  });
});
