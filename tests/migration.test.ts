// Peoples' moods move goodwill, and unhappy peoples move: where, the emigration policy decides.
import { describe, expect, it } from 'vitest';
import { econ, migrate, migrationYear, mood, newGame, peoplePress, pressures, run, sumP, YEAR } from '../src/sim';
import { tip } from '../src/ui/tips';

const kessa = 2, velan = 3;
const total = (S: ReturnType<typeof newGame>) => S.sys.filter((s) => s.k === 'cap' || (s.k === 'col' && !s.sec && !s.unaligned)).reduce((a, s) => a + s.pop, 0);

describe('migration', () => {
  it('lets a people\'s own grievances pull its world\'s goodwill', () => {
    const S = newGame(4), v = S.sys[velan];
    const before = sumP(peoplePress(S, v));
    v.imp.head = true; // the Antar never accept a head tax
    const P = peoplePress(S, v);
    expect(P[0].t).toContain('Antar');
    expect(sumP(P) - before).toBeCloseTo(-8 * 0.2 * 0.7, 5);
    expect(pressures(S, v).some((p) => p.t.includes('their own grievances'))).toBe(true);
  });

  it('moves unhappy people between your worlds under state control, keeping the total', () => {
    const S = newGame(4), v = S.sys[velan], before = total(S), pop = v.pop;
    v.gw = 15;
    migrationYear(S);
    expect(v.pop).toBeLessThan(pop);
    expect(total(S)).toBeCloseTo(before, 6);
    expect(S.migr.moved).toBeGreaterThan(0);
    for (const s of S.sys) if (s.groups.length) expect(s.groups.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 6);
  });

  it('lets people leave the realm, and newcomers arrive, under free movement', () => {
    const S = newGame(4);
    S.auth = 50;
    expect(run(S, { type: 'emigration', to: 'free' })).toBeUndefined();
    expect(S.auth).toBe(40);
    expect(run(S, { type: 'emigration', to: 'closed' })).toMatch(/recently/);
    S.sys[velan].gw = 15; S.sys[1].gw = 80;
    const t = S.sys[1].groups.length;
    migrationYear(S);
    expect(S.migr.left).toBeGreaterThan(0);
    expect(S.migr.came).toBeGreaterThan(0);
    expect(S.sys[1].groups.length).toBeGreaterThan(t); // Voidborn and Unhoused newcomers
    const k = S.sys[kessa], vb = k.groups.find((x) => x.vars.includes('voidborn'))!;
    expect(mood(S, k, vb)).toBeGreaterThan(k.gw); // free to come and go
  });

  it('sends the unhappy to the youngest colony under company recruitment', () => {
    const S = newGame(4), young = S.sys.find((s) => s.k === 'wild')!;
    Object.assign(young, { k: 'col', owner: S.player, found: S.day, pop: 1, groups: [{ race: 'human', vars: [], share: 1 }] });
    S.emig = 'recruit';
    S.sys[velan].gw = 15;
    const pop = young.pop;
    migrationYear(S);
    expect(young.pop).toBeGreaterThan(pop);
    expect(young.groups.some((x) => x.race === 'antar')).toBe(true);
  });

  it('upgrades older saves and explains itself', () => {
    const S = JSON.parse(JSON.stringify(newGame(4)));
    delete S.emig; delete S.migr; S.v = 29;
    expect(migrate(S)!.emig).toBe('closed');
    const T = newGame(4);
    for (const k of ['t:emigration', 't:migration', 't:emig_closed', 't:emig_recruit', 't:emig_free', 'grp:3-0']) expect(tip(T, econ(T), k), k).not.toBeNull();
    expect(sumP(peoplePress(T, T.sys[1]))).not.toBeNaN();
    expect(T.day).toBeLessThan(YEAR);
  });
});
