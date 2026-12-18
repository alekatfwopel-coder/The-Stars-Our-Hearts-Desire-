// The ladder of autonomy: colonies climb toward home rule and fall back toward the core, for reasons the player sees.
import { describe, expect, it } from 'vitest';
import { addPetition, answer, econ, imposed, INTEGRATE_COST, migrate, newGame, pressures, restore, run, sumP } from '../src/sim';
import { tip } from '../src/ui/tips';

const tarrow = 1;

describe('ladder of autonomy', () => {
  it('starts every colony as a chartered colony', () => {
    const S = newGame(2);
    for (const c of S.sys.filter((x) => x.k === 'col')) expect(c.rung).toBe('chartered');
  });

  it('integrates a willing colony into a core province, whose compact then holds everything', () => {
    const S = newGame(2), c = S.sys[tarrow];
    S.auth = 80;
    c.consent = 40;
    expect(run(S, { type: 'integrate', id: c.id })).toMatch(/consent/);
    c.gw = 70; c.consent = 70;
    expect(run(S, { type: 'integrate', id: c.id })).toBeUndefined();
    expect(c.rung).toBe('core');
    expect(S.auth).toBe(80 - INTEGRATE_COST);
    expect(Object.values(c.compact).every(Boolean)).toBe(true);
    expect(pressures(S, c).some((p) => p.t.includes('core province'))).toBe(true);
    expect(run(S, { type: 'integrate', id: c.id })).toMatch(/already/);
  });

  it('lets a colony ask for home rule, and an autonomous colony owes no head tax or levy', () => {
    const S = newGame(2), c = S.sys[tarrow];
    c.imp.head = true;
    addPetition(S, 'autonomy', { c: c.id });
    const P = S.pets.find((p) => p.type === 'autonomy')!;
    const gw = c.gw;
    answer(S, P.id, 0);
    expect(c.rung).toBe('autonomous');
    expect(c.gw).toBeGreaterThan(gw);
    expect(c.imp.head).toBe(false);
    expect(imposed(S, c, 'head')).toBe(false);
    expect(run(S, { type: 'impose', id: c.id, o: 'head' })).toMatch(/cannot/);
    expect(run(S, { type: 'recall', id: c.id })).toMatch(/own governor/);
    expect(pressures(S, c).some((p) => p.t.includes('Governs itself'))).toBe(true);
  });

  it('collects nothing from a protectorate, which still stays in the realm', () => {
    const S = newGame(2), c = S.sys[tarrow];
    run(S, { type: 'loosen', id: c.id });
    run(S, { type: 'loosen', id: c.id });
    expect(c.rung).toBe('protectorate');
    expect(run(S, { type: 'loosen', id: c.id })).toMatch(/already/);
    const E = econ(S);
    expect(E.rm[c.id] ?? 0).toBe(0);
    expect(c.owner).toBe(S.player);
  });

  it('takes a colony in when it asks for shelter in danger', () => {
    const S = newGame(2), c = S.sys[tarrow];
    run(S, { type: 'loosen', id: c.id });
    c.lastRaid = S.day;
    addPetition(S, 'shelter', { c: c.id });
    answer(S, S.pets.find((p) => p.type === 'shelter')!.id, 0);
    expect(c.rung).toBe('chartered');
  });

  it('makes a colony retaken by force a puppet, whose rebels arm at half pace', () => {
    const S = newGame(2), c = S.sys[tarrow];
    c.sec = true; c.owner = null; c.rebels = 0.1;
    S.fleet.at = c.id; S.fleet.path = [];
    for (let i = 0; i < 10 && c.sec; i++) { S.foughtUntil = 0; restore(S, c.id); }
    expect(c.sec).toBe(false);
    expect(c.rung).toBe('puppet');
    expect(c.compact.duty && c.compact.mono).toBe(true);
    const neg = tip(S, econ(S), 'neg:' + c.id)!;
    expect(neg.body).toContain('puppet');
    S.auth = 50;
    expect(run(S, { type: 'integrate', id: c.id })).toBeUndefined();
    expect(c.rung).toBe('chartered');
  });

  it('upgrades older saves, and a joined free settlement governs itself', () => {
    const S = JSON.parse(JSON.stringify(newGame(2)));
    for (const c of S.sys) delete c.rung;
    S.v = 28;
    const M = migrate(S)!;
    expect(M.sys[tarrow].rung).toBe('chartered');
    const T = newGame(2);
    T.sys[tarrow].unaligned = true; T.sys[tarrow].owner = null;
    addPetition(T, 'accession', { c: tarrow });
    answer(T, T.pets.find((p) => p.type === 'accession')!.id, 1);
    expect(T.sys[tarrow].rung).toBe('autonomous');
  });

  it('shows causes for every rung in the tooltips', () => {
    const S = newGame(2);
    for (const k of ['t:ladder', 't:rung_core', 't:rung_chartered', 't:rung_autonomous', 't:rung_protectorate', 't:rung_puppet']) expect(tip(S, econ(S), k), k).not.toBeNull();
    expect(sumP(pressures(S, S.sys[tarrow]))).not.toBeNaN();
  });
});
