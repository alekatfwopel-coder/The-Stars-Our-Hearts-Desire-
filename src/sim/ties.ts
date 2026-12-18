// How the other governments regard each other. Each pair has one standing, which moves every year for reasons
// listed cause by cause, like their view of you. Pairs that like each other sign trade treaties; pairs that border
// and distrust each other arm against each other.
import { clamp, note } from './core';
import { NAP_AT, NAP_BREAK, RIVALS, TEMPER, foreignTariff, openness, tariffFactor, WARY_BELOW, type Rival } from './neighbours';
import { EMPIRES, REALM } from './region';
import type { GameState as G, Pressure } from './types';

/** pact: a trade treaty. nap: a non-aggression pact, which only neighbours sign. */
export interface Tie { rel: number; pact: boolean; nap: boolean }

/** Two governments are neighbours if any of their worlds lie within this distance of each other. */
const BORDER_REACH = 650;
/** A treaty between two governments is signed at this standing and ends below TIE_BREAK. */
export const TIE_PACT = 55;
export const TIE_BREAK = 40;
const r1 = (v: number) => Math.round(v * 10) / 10;

export const tieKey = (a: Rival, b: Rival) => (RIVALS.indexOf(a) < RIVALS.indexOf(b) ? `${a}-${b}` : `${b}-${a}`);
export const tie = (S: G, a: Rival, b: Rival): Tie => S.ties[tieKey(a, b)];
export const PAIRS: [Rival, Rival][] = RIVALS.flatMap((a, i) => RIVALS.slice(i + 1).map((b) => [a, b] as [Rival, Rival]));
export const others = (a: Rival) => RIVALS.filter((b) => b !== a);

function near(a: Rival, b: Rival) {
  const A = REALM.filter((w) => w.emp === a), B = REALM.filter((w) => w.emp === b);
  return A.some((x) => B.some((y) => Math.hypot(x.x - y.x, x.y - y.y) < BORDER_REACH));
}
const BORDERS = new Set(PAIRS.filter(([a, b]) => near(a, b)).map(([a, b]) => tieKey(a, b)));
export const borders = (a: Rival, b: Rival) => BORDERS.has(tieKey(a, b));

const ANTARI: Rival[] = ['throne', 'houses'];

/** What two governments usually think of each other, and why. Their standing drifts back toward it. */
export function tieBase(a: Rival, b: Rival): { v: number; why: string[] } {
  let v = 45;
  const why: string[] = [], sa = EMPIRES[a].ind.ships, sb = EMPIRES[b].ind.ships;
  if (ANTARI.includes(a) && ANTARI.includes(b)) { v += 20; why.push('Both are Antari: the Houses revere the Throne (+20).'); }
  if (sa === sb) { v += 5; why.push(`Both run their shipyards the same way (+5).`); }
  else if ((sa === 'state' && sb === 'open') || (sa === 'open' && sb === 'state')) { v -= 5; why.push('One keeps its shipyards a state monopoly and the other leaves them open (−5).'); }
  if (a === 'marches' || b === 'marches') { v -= 10; why.push('The Marches shelter those who fled the others, and its captains raid them (−10).'); }
  return { v, why };
}

export function startTies(): Record<string, Tie> {
  return Object.fromEntries(PAIRS.map(([a, b]) => [tieKey(a, b), { rel: tieBase(a, b).v, pact: false, nap: false }]));
}

/** Why the standing between two governments moves each year, already scaled by how fast they change their minds. */
export function tiePress(S: G, a: Rival, b: Rival): Pressure[] {
  const t = tie(S, a, b), pace = (TEMPER[a].pace + TEMPER[b].pace) / 2, L: Pressure[] = [];
  const add = (s: string, v: number) => { if (Math.abs(v * pace) >= 0.05) L.push({ t: s, v: r1(v * pace) }); };
  const A = S.neighbours[a], B = S.neighbours[b], base = tieBase(a, b).v;
  add(`Drifts back toward their usual standing (${base})`, (base - t.rel) / 10);
  if (borders(a, b)) {
    if (t.nap) add('Their non-aggression pact', 0.5);
    else add('They share a border', -0.5);
    for (const [x, y] of [[A, b], [B, a]] as const) if (x.policy === 'arm') add(`${EMPIRES[x.id].short} is rearming next to ${EMPIRES[y].short}`, -1);
  }
  for (const [x, y] of [[A, b], [B, a]] as const) {
    const tar = foreignTariff(x), w = TEMPER[y].trade;
    if (tar > 15) add(`${EMPIRES[x.id].short}'s ${tar}% tariff${w === 1 ? '' : w > 1 ? `, which ${EMPIRES[y].short} feels more` : `, which ${EMPIRES[y].short} feels less`}`, -0.5 * w);
  }
  for (const x of [A, B]) if (x.policy === 'trade') add(`${EMPIRES[x.id].short}'s trade policy`, 1);
  if (t.pact) add('Their trade treaty', 1);
  return L;
}

/** Trade between two governments with a treaty: what each of them earns from it a year. */
export const tieIncome = (S: G, a: Rival, b: Rival) => {
  const A = S.neighbours[a], B = S.neighbours[b];
  return Math.round(((openness(A) + openness(B)) / 2) * (2 + tie(S, a, b).rel / 20) * tariffFactor((foreignTariff(A) + foreignTariff(B)) / 2));
};
/** What a government earns a year from its treaties with the other governments. */
export const tieTrade = (S: G, a: Rival) => others(a).reduce((s, b) => s + (tie(S, a, b).pact ? tieIncome(S, a, b) : 0), 0);
export const partners = (S: G, a: Rival) => others(a).filter((b) => tie(S, a, b).pact);
/** The neighbours a government distrusts enough to arm against. */
export const rivalsOf = (S: G, a: Rival) => others(a).filter((b) => borders(a, b) && !tie(S, a, b).nap && tie(S, a, b).rel < WARY_BELOW);

/** Each year every pair's standing moves, and treaties are signed or broken. */
export function tiesYear(S: G) {
  for (const [a, b] of PAIRS) {
    const t = tie(S, a, b);
    t.rel = clamp(t.rel + tiePress(S, a, b).reduce((s, p) => s + p.v, 0), 0, 100);
    const names = `${EMPIRES[a].short} and ${EMPIRES[b].short}`;
    if (!t.pact && t.rel >= TIE_PACT && S.war?.enemy !== a && S.war?.enemy !== b) {
      t.pact = true;
      note(S, `${names} signed a trade treaty.`);
    } else if (t.pact && t.rel < TIE_BREAK) {
      t.pact = false;
      note(S, `The treaty between ${names} lapsed as their relations fell below ${TIE_BREAK}.`);
    }
    if (borders(a, b) && !t.nap && t.rel >= NAP_AT && S.war?.enemy !== a && S.war?.enemy !== b) {
      t.nap = true;
      note(S, `${names} signed a non-aggression pact.`);
    } else if (t.nap && t.rel < NAP_BREAK) {
      t.nap = false;
      note(S, `${names} renounced their non-aggression pact.`);
    }
  }
}
