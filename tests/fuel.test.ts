// The fuel sector, war weariness and the arms lobby.
import { expect, it } from 'vitest';
import {
  addPetition, advance, answer, ARMS_WAR, coPress, econ, FUEL, FUEL_COST, migrate, newGame, pirPress, pressures, run, sumP, weariness, WEARY_MAX, YEAR,
} from '../src/sim';

it('changes who runs the fuel depots for authority, then holds for two years', () => {
  const S = newGame(1);
  S.auth = 50;
  expect(run(S, { type: 'fuel', to: 'state' })).toBeUndefined();
  expect([S.fuel, S.auth]).toEqual(['state', 50 - FUEL_COST]);
  expect(run(S, { type: 'fuel', to: 'open' })).toMatch(/recently/);
  advance(S, 2 * YEAR);
  S.auth = 50;
  expect(run(S, { type: 'fuel', to: 'open' })).toBeUndefined();
});

it('prices campaigns by who sells the fuel', () => {
  const S = newGame(2);
  run(S, { type: 'declare', id: 'throne' }); // Meridian does not trade with the Throne
  const base = econ(S).cost.campaign;
  S.fuel = 'state';
  expect(econ(S).cost.campaign).toBeCloseTo(base * 0.75);
  expect(econ(S).cost.depots).toBe(FUEL.state.upkeep);
  S.fuel = 'open';
  expect(econ(S).cost.campaign).toBeCloseTo(base * 0.75);
  S.fuel = 'company';
  expect(coPress(S, 'mer').some((p) => p.t.startsWith('Selling fuel'))).toBe(true);
  const T = newGame(2);
  run(T, { type: 'declare', id: 'ports' }); // but it trades in the Free Ports
  expect(econ(T).cost.campaign).toBeCloseTo(base * 1.5);
});

it('starves or feeds pirates and rebels, and rations colonies under state depots', () => {
  const S = newGame(3), E = econ(S), c = S.sys[1];
  const pir = sumP(pirPress(S, E)), gw = sumP(pressures(S, c, E));
  S.fuel = 'open';
  expect(sumP(pirPress(S, E))).toBeGreaterThan(pir);
  S.fuel = 'state';
  expect(sumP(pirPress(S, E))).toBeLessThan(pir);
  expect(sumP(pressures(S, c, E))).toBeCloseTo(gw + FUEL.state.gw);
  const reb = (fuel: 'state' | 'open') => { const T = newGame(3); T.fuel = fuel; T.sys[1].gw = 10; T.sys[1].rebels = 0; advance(T, 30); return T.sys[1].rebels; };
  expect(reb('state')).toBeLessThan(reb('open'));
});

it('wearies the colonies more the longer a war lasts and the more it loses', () => {
  const S = newGame(4);
  run(S, { type: 'declare', id: 'throne' });
  expect(weariness(S)!.v).toBe(-1);
  S.war!.since -= 2 * YEAR; S.war!.losses = 1;
  expect(weariness(S)!.v).toBe(-2.5);
  expect(weariness(S)!.t).toMatch(/2 years of war, 1 defeat/);
  S.war!.since -= 10 * YEAR;
  expect(weariness(S)!.v).toBe(-WEARY_MAX);
  expect(pressures(S, S.sys[1]).some((p) => p.t.startsWith('War weariness'))).toBe(true);
});

it('lets the arms charter holder lobby for war, and pay for it', () => {
  const S = newGame(5);
  S.charters.arms = { co: 'mer', until: 10 * YEAR, share: 0.2 }; S.ind.arms = 'charter';
  S.neighbours.throne.relations = 20; S.auth = 40;
  addPetition(S, 'warlobby', { co: 'mer', realm: 'throne' });
  const P = S.pets.find((p) => p.type === 'warlobby')!, cash = S.co.mer.cash, spent = S.spent - S.budget;
  answer(S, P.id, 0);
  expect(S.war?.enemy).toBe('throne');
  expect(S.co.mer.cash).toBe(cash - 60);
  expect(S.spent - S.budget).toBe(spent); // the company paid the mobilisation
  expect(coPress(S, 'mer').find((p) => p.t.startsWith('War orders'))!.v).toBe(ARMS_WAR);
});

it('upgrades older saves', () => {
  const S = newGame(6);
  run(S, { type: 'declare', id: 'throne' });
  const raw = JSON.parse(JSON.stringify(S));
  raw.v = 38; delete raw.fuel; delete raw.war.since;
  const M = migrate(raw)!;
  expect(M.fuel).toBe('company');
  expect(M.war!.since).toBe(S.day);
});
