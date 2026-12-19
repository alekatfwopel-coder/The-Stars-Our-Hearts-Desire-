// Choose your colonists: humans, the Adapted, or Antari volunteers from House Ostrevan, each suited to different worlds.
import { describe, expect, it } from 'vitest';
import { ADAPTED_COST, ANTARI_FAMILIES, ANTARI_HELP, ANTARI_OP, ANTARI_PLEASE, advance, breed, cargoCost, colonyCost, econ, fit, migrate, newGame, run, sys, YEAR } from '../src/sim';
import type { GameState } from '../src/sim';
import { tip } from '../src/ui/tips';

const dunmore = 4, merrow = 10;
const send = (S: GameState, id: number, who: 'human' | 'adapted' | 'antari') => { S.budget += 1000; return run(S, { type: 'colonize', id, gate: false, who }); };
const landed = (S: GameState, id: number) => { while (sys(S, id).k !== 'col' && S.day < 3 * YEAR) advance(S, 10); return sys(S, id); };

describe('choosing colonists', () => {
  it('prices each kind of settler', () => {
    const S = newGame(4);
    expect(cargoCost(S, { col: true, kit: false, gate: false })).toBe(colonyCost(S));
    expect(cargoCost(S, { col: true, kit: false, gate: false, who: 'adapted' })).toBe(colonyCost(S) + ADAPTED_COST);
    expect(cargoCost(S, { col: true, kit: false, gate: false, who: 'antari' })).toBe(colonyCost(S) - ANTARI_HELP);
  });

  it('lands the Adapted, who thrive in a dome where humans struggle', () => {
    const A = newGame(4), H = newGame(4);
    expect(send(A, dunmore, 'adapted')).toBeUndefined();
    expect(send(H, dunmore, 'human')).toBeUndefined();
    const a = landed(A, dunmore), h = landed(H, dunmore);
    expect(a.groups).toEqual([{ race: 'human', vars: ['adapted'], share: 1 }]);
    expect(h.groups).toEqual([{ race: 'human', vars: [], share: 1 }]);
    expect(fit(a)).toBe(1);
    expect(fit(h)).toBeLessThan(0.8);
  });

  it('sends Antari volunteers only while House Ostrevan thinks well of you, pleasing it and not the old families', () => {
    const S = newGame(4);
    S.co.ost.op = ANTARI_OP - 1;
    expect(send(S, merrow, 'antari')).toMatch(/House Ostrevan sends volunteers only/);
    S.co.ost.op = ANTARI_OP;
    const fam = S.regime.blocs.families;
    expect(send(S, merrow, 'antari')).toBeUndefined();
    expect(S.co.ost.op).toBe(ANTARI_OP + ANTARI_PLEASE);
    expect(S.regime.blocs.families).toBe(fam - ANTARI_FAMILIES);
    const c = landed(S, merrow);
    expect(c.min).toBe(true); // an Antari colony
    expect(c.groups[0]).toMatchObject({ race: 'antar', vars: ['housed'] });
    expect(breed(c)).toBeLessThan(1); // the Antar breed slowly
  });

  it('carries humans on ships from older saves, and explains itself', () => {
    const S = newGame(4);
    send(S, merrow, 'human');
    const old = JSON.parse(JSON.stringify(S));
    delete old.voyages[0].cargo.who; old.v = 48;
    expect(migrate(old)!.voyages[0].cargo.who).toBe('human');
    for (const k of ['t:settlers', 't:settlers_human', 't:settlers_adapted', 't:settlers_antari']) expect(tip(S, econ(S), k), k).not.toBeNull();
  });
});
