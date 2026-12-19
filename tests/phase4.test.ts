// Phase 4 is done when two government types play noticeably differently, and a colony can move up and down the
// ladder of autonomy for reasons the player understood (docs/GRAND_DESIGN.md, roadmap).
import { setImmediate } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { BOTS } from '../scripts/bots';
import { addPetition, advance, answer, live, newGame, pressures, run, type GameState, type Rung } from '../src/sim';

/** Play a bot through a whole game, under the crown or (from the first day) under an assembly. */
function play(bot: string, seed: number, assembly: boolean) {
  const S = newGame(seed);
  if (assembly) { S.auth = 60; run(S, { type: 'reform' }); }
  // Leader changes and months, by the kind of government in office (a revolution can change it mid-game).
  let auth = 0, gw = 0, n = 0, last = S.regime.leader.name;
  const by = { assembly: { changes: 0, months: 0 }, monarchy: { changes: 0, months: 0 } };
  while (!S.over) {
    const was = by[S.regime.type];
    BOTS[bot](S); advance(S, 30); S.events.length = 0;
    const L = live(S);
    auth += S.auth; gw += L.reduce((a, c) => a + c.gw, 0) / Math.max(1, L.length); n++;
    was.months++;
    if (S.regime.leader.name !== last) { was.changes++; last = S.regime.leader.name; }
  }
  return { auth: auth / n, gw: gw / n, by };
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('phase 4: politics at home', () => {
  it('plays noticeably differently under the crown and under an assembly', async () => {
    const seeds = [11, 22, 33, 44, 55, 66]; // monarchs change only when one dies, so a few games are not enough
    const run4 = async (bot: string, asm: boolean) => {
      const results = [];
      for (const seed of seeds) {
        results.push(play(bot, seed, asm));
        await setImmediate(); // Let Vitest report progress between campaigns on slower runners.
      }
      return results;
    };
    const stM = await run4('statist', false), stA = await run4('statist', true);
    const exM = await run4('expander', false), exA = await run4('expander', true);
    // The crown's blocs back a state-run economy; the assembly's back an open one. The same policy earns opposite authority.
    expect(mean(stM.map((r) => r.auth)) - mean(stA.map((r) => r.auth))).toBeGreaterThan(20);
    expect(mean(exA.map((r) => r.auth)) - mean(exM.map((r) => r.auth))).toBeGreaterThan(15);
    // Monarchs reign for life; ministries change at elections. Counted per month of each kind of government, since a
    // revolution can turn one into the other mid-game.
    const all = [...stM, ...stA, ...exM, ...exA], rate = (k: 'assembly' | 'monarchy') => all.reduce((a, r) => a + r.by[k].changes, 0) / all.reduce((a, r) => a + r.by[k].months, 0);
    expect(rate('assembly')).toBeGreaterThan(3 * rate('monarchy'));
    // Colonies sit in the assembly, and are happier for it.
    expect(mean(exA.map((r) => r.gw))).toBeGreaterThan(mean(exM.map((r) => r.gw)));
  }, 120000);

  it('moves a colony down and up the ladder, each time with a reason on the record', () => {
    const S = newGame(11), c = S.sys[1];
    const step = (why: () => void, to: Rung) => {
      const before = S.log.length;
      why();
      expect(c.rung).toBe(to);
      expect(S.log.length).toBeGreaterThan(before); // a note says what happened
      expect(S.log[0].t).toContain(c.name);
      if (to !== 'chartered') expect(pressures(S, c).some((p) => p.t.includes(to === 'core' ? 'core province' : to))).toBe(true);
    };
    // Down: it asks for home rule, and you grant it.
    step(() => { addPetition(S, 'autonomy', { c: c.id }); answer(S, S.pets.find((p) => p.type === 'autonomy')!.id, 0); }, 'autonomous');
    expect(c.ledger[0].t).toContain('home rule');
    // Up: raided, it asks to be taken in.
    step(() => { c.lastRaid = S.day; addPetition(S, 'shelter', { c: c.id }); answer(S, S.pets.find((p) => p.type === 'shelter')!.id, 0); }, 'chartered');
    expect(c.ledger[0].t).toContain('danger');
    // Up again: content and willing, you integrate it.
    step(() => { c.gw = 70; c.consent = 70; S.auth = 50; run(S, { type: 'integrate', id: c.id }); }, 'core');
  });

  it('leaves a note naming the colony whenever one moves on the ladder in a played game', () => {
    for (const [bot, seed] of [['liberal', 11], ['statist', 22]] as const) {
      const S: GameState = newGame(seed), rung: Record<number, Rung> = {};
      let moves = 0;
      while (!S.over) {
        const from = S.day;
        BOTS[bot](S); advance(S, 30); S.events.length = 0;
        for (const c of live(S)) {
          if (rung[c.id] && rung[c.id] !== c.rung) {
            moves++;
            expect(S.log.some((l) => l.day >= from && l.t.includes(c.name)), `${bot} ${seed}: ${c.name} ${rung[c.id]} → ${c.rung}`).toBe(true);
          }
          rung[c.id] = c.rung;
        }
      }
      expect(moves).toBeGreaterThan(0);
    }
  }, 30000);
});
