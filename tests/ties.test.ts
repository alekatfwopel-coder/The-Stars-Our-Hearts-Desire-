import { expect, it } from 'vitest';
import { borders, foreignYear, migrate, newGame, PAIRS, relPress, RIVALS, tie, tieBase, tiePress, tieTrade, tiesYear, TIE_BREAK, TIE_PACT } from '../src/sim';

it('starts every pair of governments at its usual standing, for reasons it can name', () => {
  const S = newGame(1);
  expect(Object.keys(S.ties).length).toBe(PAIRS.length);
  for (const [a, b] of PAIRS) expect(tie(S, a, b).rel).toBe(tieBase(a, b).v);
  // The two Antari realms are closest; the Marches are distrusted by everyone.
  const best = PAIRS.reduce((m, p) => (tieBase(...p).v > tieBase(...m).v ? p : m));
  expect(best.sort()).toEqual(['houses', 'throne']);
  for (const id of RIVALS) if (id !== 'marches') expect(tieBase('marches', id).v).toBeLessThan(45);
  expect(tieBase('ports', 'choirs').why.some((w) => w.includes('state monopoly'))).toBe(true);
  expect(tie(S, 'houses', 'throne')).toBe(tie(S, 'throne', 'houses'));
});

it('knows which governments are neighbours', () => {
  expect(borders('houses', 'throne')).toBe(true);
  expect(borders('ports', 'vantor')).toBe(true);
  expect(borders('throne', 'vantor')).toBe(false);
});

it('signs a treaty between two governments that like each other and lets it lapse when they fall out', () => {
  const S = newGame(2), t = tie(S, 'ports', 'vantor');
  t.rel = TIE_PACT + 5;
  const before = tieTrade(S, 'ports');
  tiesYear(S);
  expect(t.pact).toBe(true);
  expect(tieTrade(S, 'ports')).toBeGreaterThan(before);
  expect(tiePress(S, 'ports', 'vantor').some((p) => p.t.includes('treaty') && p.v > 0)).toBe(true);
  t.rel = TIE_BREAK - 5;
  tiesYear(S);
  expect(t.pact).toBe(false);
});

it('makes a government rearming next door a threat, and arms its neighbours against it', () => {
  const S = newGame(3);
  S.neighbours.integrate.policy = 'arm';
  expect(tiePress(S, 'integrate', 'vantor').some((p) => p.t.includes('rearming') && p.v < 0)).toBe(true);
  expect(tiePress(S, 'integrate', 'ports').some((p) => p.t.includes('rearming'))).toBe(false);
  // Vantor distrusts the Integrate next door and wants more warships, saying why.
  tie(S, 'integrate', 'vantor').rel = 20;
  Object.assign(S.neighbours.vantor, { cash: 1000, ships: 3, relations: 60, policy: 'trade', review: 1e9 });
  foreignYear(S);
  expect(S.neighbours.vantor.ships).toBe(4);
  expect(S.neighbours.vantor.decision).toContain('distrusts Integrate');
});

it('lets your treaties please a government\'s friends and annoy its rivals', () => {
  const S = newGame(4);
  S.neighbours.choirs.treaty = true;
  tie(S, 'marches', 'choirs').rel = 20;
  expect(relPress(S, S.neighbours.marches).find((p) => p.t.includes('Choirs'))!.v).toBeLessThan(0);
  tie(S, 'ports', 'choirs').pact = true;
  expect(relPress(S, S.neighbours.ports).find((p) => p.t.includes('Choirs'))!.v).toBeGreaterThan(0);
});

it('gives an older save the usual standings between governments', () => {
  const S = JSON.parse(JSON.stringify(newGame(5)));
  delete S.ties; S.v = 32;
  const M = migrate(S)!;
  expect(tie(M, 'houses', 'throne').rel).toBe(tieBase('houses', 'throne').v);
});
