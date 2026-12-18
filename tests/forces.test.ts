// Forces with their own commanders: levies, company fleets and mercenaries each fight for their own reasons.
import { expect, it } from 'vitest';
import {
  advance, avail, dist, ESCORT_COST, ESCORT_QUIT, escortBlock, escortStr, forces, hullStr, LEVY_FAR, LEVY_HOME, LEVY_NEAR, levyOf, live,
  migrate, newGame, replay, run, sys, YEAR,
} from '../src/sim';
import { tip } from '../src/ui/tips';
import { econ } from '../src/sim';

const atWar = (seed: number, id: 'ports' | 'vantor' | 'choirs' = 'ports') => {
  const S = newGame(seed);
  expect(run(S, { type: 'declare', id })).toBeUndefined();
  return S;
};
const part = (S: ReturnType<typeof newGame>, t: string) => forces(S, S.war!).parts.find((p) => p.t === t);

it('levies defend their own port fiercely, and serve aboard the navy at half heart far from home', () => {
  const S = atWar(3), w = S.war!, c = sys(S, w.front);
  for (const s of live(S)) s.imp.levy = true;
  expect(part(S, `${c.name} levy`)!.v).toBeCloseTo(levyOf(S, c) * LEVY_HOME);
  expect(part(S, 'Levied crews from other worlds')!.v).toBe(0); // the navy is elsewhere
  run(S, { type: 'fleet', to: c.id });
  advance(S, 200);
  let near = 0, far = 0;
  for (const s of live(S)) if (s.id !== c.id) (dist(s, c) <= LEVY_NEAR ? (near += levyOf(S, s)) : (far += levyOf(S, s)));
  expect(far).toBeGreaterThan(0);
  expect(part(S, 'Levied crews from other worlds')!.v).toBeCloseTo(near + far * LEVY_FAR);
  expect(part(S, `Navy (${S.fleet.ships.length} warships)`)!.v).toBeCloseTo(hullStr(S));
  const farWorld = live(S).find((s) => s.id !== c.id && dist(s, c) > LEVY_NEAR)!;
  advance(S, YEAR - 200);
  expect(farWorld.ledger.some((e) => e.t.includes('far from home'))).toBe(true);
});

it('company fleets will not fight their customers, and are hired through a replayable command', () => {
  const P = atWar(4, 'ports');
  for (const co of ['mer', 'ost'] as const) expect(escortBlock(P, co)).toMatch(/customers/);
  const V = atWar(4, 'vantor');
  expect(escortBlock(V, 'mer')).toMatch(/customers/);
  const cash = V.co.ost.cash, spent = V.spent, str = escortStr(V, 'ost');
  expect(run(V, { type: 'escort', co: 'ost' })).toMatch(/under contract/);
  expect(V.spent - spent).toBe(ESCORT_COST);
  expect(V.co.ost.cash - cash).toBe(ESCORT_COST);
  expect(part(V, 'Ostrevan fleet')!.v).toBeCloseTo(Math.min(5, str + ESCORT_COST / 200));
  expect(escortBlock(V, 'ost')).toMatch(/already/);
  expect(replay(4, V.cmds, V.day)).toEqual(V);
  V.co.ost.op = ESCORT_QUIT - 1; // a company that stops trusting you sails home
  expect(part(V, 'Ostrevan fleet')!.v).toBe(0);
  advance(V, YEAR);
  expect(V.war ? V.war.hired : []).not.toContain('ost');
});

it('mercenaries are loyal to pay: with the treasury in arrears they fight for the enemy', () => {
  const S = atWar(5), w = S.war!;
  S.mercs = { str: 3, until: S.day + 3 * YEAR };
  expect(part(S, 'Mercenaries')!.v).toBe(3);
  const paid = forces(S, w);
  S.spent = S.budget + S.reserve + 50;
  expect(avail(S)).toBeLessThan(0);
  const broke = forces(S, w);
  expect(broke.turncoats).toBe(3);
  expect(broke.odds).toBeLessThan(paid.odds);
  advance(S, YEAR);
  expect(S.mercs.until).toBeLessThanOrEqual(S.day);
});

it('writes a battle report naming every force, and explains each in a tooltip', () => {
  const S = atWar(6);
  S.mercs = { str: 3, until: S.day + 3 * YEAR };
  advance(S, YEAR);
  const r = S.war ? S.war.report : [];
  if (S.war) {
    expect(r.some((l) => l.startsWith('Mercenaries: 3.0'))).toBe(true);
    expect(r.some((l) => l.includes('warships'))).toBe(true);
  }
  S.war ??= { enemy: 'ports', front: live(S)[0].id, battle: S.day + 100, wins: 0, losses: 0, hired: [], report: [], cause: [], demand: 'indemnity', held: [], since: 0 };
  for (const k of ['navy', 'levy', 'company', 'mercs', 'militia']) expect(tip(S, econ(S), 'force:' + k)!.body).not.toMatch(/NaN|undefined/);
});

it('upgrades a save with a war in progress', () => {
  const S = JSON.parse(JSON.stringify(atWar(7)));
  delete S.war.hired; delete S.war.report; S.v = 35;
  const M = migrate(S)!;
  expect(M.war!.hired).toEqual([]);
  expect(M.war!.report).toEqual([]);
});
