// Everything the player can do. Each action checks its own rules and returns
// a short message for the UI to show (an error or a confirmation), or undefined.
import { ARMS, GOV_NAMES, IND, OBL, YEAR } from './data';
import {
  avail, clamp, dist, fleetRoute, fleetStr, grantText, grantVal, laneCost, laneOf, led, live, merOp, militia, negChance, note, sys,
} from './core';
import { rand, pickIndex } from './rng';
import type { GameState as G, IndKey, Mode, Obl, Trait } from './types';

export type Msg = string | undefined;

function spend(S: G, x: number): Msg {
  if (avail(S) < x) return `Needs ${x} cr; ${avail(S)} left this year.`;
  S.spent += x;
  return undefined;
}

/** Change who runs an industry. `free` skips costs and limits (used by petitions). */
export function setIndustry(S: G, k: IndKey, mode: Mode, free = false): Msg {
  const cur = S.ind[k];
  if (cur === mode) return undefined;
  const nat = mode === 'state' && (cur === 'charter' || (k === 'lanes' && S.lanes.some((l) => l.o === 'mer')));
  const cost = free ? 0 : nat ? (S.flags.council ? 5 : 3) : 1;
  if (!free) {
    if ((S.cooldown[k] ?? 0) > S.day) return `${IND[k]} changed recently; wait ${S.cooldown[k]! - S.day} days.`;
    if (S.auth < cost) return `That needs ${cost} authority.`;
    if (mode === 'charter' && S.mer.op < 25) return 'Meridian will not take a charter while it distrusts you.';
    if (mode === 'charter' && S.mer.cash < 40) return 'Meridian cannot afford the charter fee right now.';
  }
  S.auth -= cost;
  S.cooldown[k] = S.day + 180;
  const nm = IND[k].toLowerCase();
  if (cur === 'charter') {
    if (mode === 'state') { merOp(S, -30); S.mer.panicUntil = S.day + 3 * YEAR; note(S, `You nationalised the ${nm} charter. Investors panic.`, 'bad'); }
    else { merOp(S, -12); note(S, `You revoked Meridian's ${nm} charter and opened the market.`); }
  }
  if (cur === 'open' && mode === 'state' && k !== 'lanes') merOp(S, -8);
  if (mode === 'charter' && !free) { S.budget += 40; S.mer.cash -= 40; merOp(S, 6); note(S, `Meridian paid 40 cr for the ${nm} charter.`); }
  if (k === 'lanes') {
    if (mode === 'charter') {
      const st = S.lanes.filter((l) => l.o === 'state');
      if (st.length) { S.budget += st.length * 25; S.mer.cash -= st.length * 25; st.forEach((l) => (l.o = 'mer')); note(S, `Sold ${st.length} state lanes to Meridian for ${st.length * 25} cr.`); }
    }
    if (mode === 'state') {
      const pv = S.lanes.filter((l) => l.o !== 'state');
      if (pv.length) {
        if (cur !== 'charter' && pv.some((l) => l.o === 'mer')) { merOp(S, -20); S.mer.panicUntil = S.day + 3 * YEAR; }
        pv.forEach((l) => (l.o = 'state'));
        note(S, `Seized ${pv.length} private lanes into the state network.`, 'bad');
      }
    }
  }
  S.ind[k] = mode;
  return undefined;
}

export function setRate(S: G, which: 'tariff' | 'toll', v: number) {
  S[which] = clamp(Math.round(v), 0, 30);
}

export function laneCheck(S: G, a: number, b: number): { ok: boolean; cost: number; why?: string } {
  const A = sys(S, a), B = sys(S, b), cost = laneCost(S, a, b);
  if (S.ind.lanes === 'charter') return { ok: false, cost, why: 'Meridian holds the lane charter: only it may build.' };
  if (A.k === 'haven' || B.k === 'haven') return { ok: false, cost, why: 'No one will build a lane to the Maw.' };
  if (laneOf(S, a, b)) return { ok: false, cost, why: 'A lane already runs here.' };
  if (dist(A, B) > 420) return { ok: false, cost, why: 'Too far for a single beacon chain (420 max).' };
  if (avail(S) < cost) return { ok: false, cost, why: `Needs ${cost} cr; you have ${avail(S)}.` };
  return { ok: true, cost };
}
export function buildLane(S: G, a: number, b: number): Msg {
  const c = laneCheck(S, a, b);
  if (!c.ok) return c.why;
  S.spent += c.cost;
  S.lanes.push({ a, b, o: 'state' });
  note(S, `You built a lane: ${sys(S, a).name} – ${sys(S, b).name}.`);
  return undefined;
}

export function moveFleet(S: G, to: number): Msg {
  const F = S.fleet;
  if (!F.path.length && F.at === to) return 'The fleet is already there.';
  if (F.path.length) {
    const next = F.path[0];
    F.path = next === to ? [to] : [next, ...fleetRoute(S, next, to).path];
  } else F.path = fleetRoute(S, F.at, to).path;
  return `The fleet sets out for ${sys(S, to).name}.`;
}

export function commission(S: G): Msg {
  const a = ARMS[S.ind.arms];
  const e = spend(S, a.c);
  if (e) return e;
  S.fleet.ships.push(a.q);
  if (S.ind.arms === 'charter') S.mer.cash += 20;
  return 'A warship joins the fleet.';
}
export function hireMercs(S: G): Msg {
  if (S.ind.arms !== 'open') return 'Mercenaries are only for hire on an open arms market.';
  const e = spend(S, 70);
  if (e) return e;
  S.mercs = { str: 3, until: S.day + 3 * YEAR };
  return 'Mercenaries signed for three years.';
}
export function develop(S: G, id: number): Msg {
  const s = sys(S, id);
  if (s.k !== 'site' || s.dev) return 'Nothing to develop here.';
  if (!S.lanes.some((l) => l.a === id || l.b === id)) return 'A lane must reach it first.';
  const e = spend(S, 110);
  if (e) return e;
  s.dev = 'state';
  note(S, `You founded a state outpost at ${s.name}.`);
  return undefined;
}
export function grant(S: G, id: number): Msg {
  const c = sys(S, id);
  if (c.k !== 'col' || c.sec) return undefined;
  const v = grantVal(S, c), e = spend(S, 40);
  if (e) return e;
  led(S, c, grantText, v);
  return undefined;
}
export function toggleImposition(S: G, id: number, o: 'head' | 'levy'): Msg {
  const c = sys(S, id);
  c.imp[o] = !c.imp[o];
  if (!c.imp[o]) led(S, c, `The ${OBL[o].toLowerCase()} was lifted`, 2);
  return undefined;
}
export function negotiate(S: G, id: number, o: Obl): Msg {
  const c = sys(S, id), n = OBL[o].toLowerCase();
  if (S.auth < 2) return 'Negotiating needs 2 authority.';
  S.auth -= 2;
  if (rand(S) < negChance(S, c)) {
    c.compact[o] = true;
    led(S, c, `Agreed to add the ${n} to the compact`, 1);
    note(S, `${c.name} accepted the ${n} into its compact.`, 'good');
    return `${c.name} agreed.`;
  }
  led(S, c, `Rejected a demand to add the ${n}`, -4);
  note(S, `${c.name} refused to accept the ${n}.`, 'bad');
  return `${c.name} refused.`;
}
export function audit(S: G, id: number): Msg {
  const c = sys(S, id);
  if (S.auth < 1) return 'An audit needs 1 authority.';
  const e = spend(S, 25);
  if (e) return e;
  S.auth--;
  c.gov.known = true;
  if (c.gov.trait === 'corrupt') {
    note(S, `Audit of ${c.name}: Governor ${c.gov.name} has been keeping a quarter of the colony's remittances.`, 'bad');
    return 'The audit found skimming.';
  }
  return 'The audit found nothing amiss.';
}
export function recall(S: G, id: number): Msg {
  const c = sys(S, id);
  if (S.auth < 2) return 'Recalling a governor needs 2 authority.';
  S.auth -= 2;
  const old = c.gov, popular = old.trait === 'autonomist' && c.min;
  const traits = (['loyalist', 'mercantile', 'autonomist', 'corrupt'] as Trait[]).filter((t) => t !== old.trait);
  const t = traits[pickIndex(S, traits.length)];
  const names = GOV_NAMES.filter((x) => !S.sys.some((s) => s.gov.name === x));
  c.gov = { name: names[pickIndex(S, names.length)], trait: t, known: t !== 'corrupt' };
  led(S, c, `Governor ${old.name} was recalled`, popular ? -8 : -2);
  note(S, `You recalled ${old.name} from ${c.name}. ${c.gov.name} replaces them.`);
  return undefined;
}
export const assaultOdds = (S: G) => fleetStr(S) / (fleetStr(S) + S.pir.str * 1.3);
export function assault(S: G): Msg {
  if (S.day < S.foughtUntil) return 'The fleet is still regrouping.';
  if (S.pir.str < 2) return 'The pirates are scattered; there is nothing to storm.';
  S.foughtUntil = S.day + 60;
  const before = S.pir.str, win = rand(S) < assaultOdds(S), F = S.fleet;
  if (win) {
    S.pir.str = 1;
    const lost = Math.floor(F.ships.length * 0.15);
    F.ships.splice(0, lost);
    const v = Math.round(Math.min(8, before));
    for (const c of live(S)) led(S, c, 'The navy smashed the pirates of the Maw', v);
    note(S, `The navy stormed the Maw and scattered the pirates${lost ? `, losing ${lost} warship${lost > 1 ? 's' : ''}` : ''}.`, 'good');
    return 'Victory at the Maw.';
  }
  const lost = Math.max(1, Math.round(F.ships.length * 0.4));
  F.ships.splice(0, lost);
  S.pir.str *= 0.8;
  note(S, `The assault on the Maw failed. ${lost} warship${lost > 1 ? 's' : ''} lost.`, 'bad');
  return 'The assault failed.';
}
export const restoreOdds = (S: G, id: number) => { const c = sys(S, id), fs = fleetStr(S); return fs / (fs + c.rebels * 1.2 + militia(S, c)); };
export function restore(S: G, id: number): Msg {
  const c = sys(S, id), F = S.fleet;
  if (S.day < S.foughtUntil) return 'The fleet is still regrouping.';
  S.foughtUntil = S.day + 60;
  if (rand(S) < restoreOdds(S, id)) {
    c.sec = false; c.gw = 25; c.rebels = 0; c.warned = false; c.compact.head = false; c.compact.mono = false;
    led(S, c, 'Reconquered by force', -10);
    for (const o of live(S)) if (o !== c) led(S, o, `Watched the reconquest of ${c.name}`, -3);
    note(S, `The navy restored ${c.name} to the cluster. Its compact now grants less.`, 'good');
    return `${c.name} restored.`;
  }
  const lost = Math.max(1, Math.round(F.ships.length * 0.4));
  F.ships.splice(0, lost);
  note(S, `The attempt to restore ${c.name} failed. ${lost} warship${lost > 1 ? 's' : ''} lost.`, 'bad');
  return 'The attempt failed.';
}
export function drawReserve(S: G): Msg {
  const x = Math.min(50, Math.floor(S.reserve));
  if (x < 1) return 'The reserve is empty.';
  S.reserve -= x; S.budget += x;
  return undefined;
}
export function takeAdvance(S: G): Msg {
  if (S.adv >= 120) return 'You can advance at most 120 a year.';
  S.budget += 60; S.adv += 60;
  return '60 cr advanced. Next year repays 78.';
}
export function borrow(S: G, a: number) {
  S.budget += a; S.debt += a; S.mer.cash -= a;
  note(S, `Borrowed ${a} cr from Meridian.`);
}
export function requestLoan(S: G): Msg {
  if (S.mer.op < 30) return "Meridian won't lend while it distrusts you.";
  if (S.mer.cash < 100) return 'Meridian lacks the cash right now.';
  borrow(S, 100);
  return 'Borrowed 100 cr.';
}
export function repay(S: G): Msg {
  const x = Math.min(50, Math.round(S.debt), avail(S));
  if (x < 1) return undefined;
  S.spent += x; S.debt -= x; S.mer.cash += x;
  if (S.debt < 1) S.debt = 0;
  return undefined;
}
