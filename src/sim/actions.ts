// Everything the player can do. Each action checks its own rules and returns
// a short message for the UI to show (an error or a confirmation), or undefined.
import { noBusiness } from './companies';
import { AUTH_COST, CHARTER_YEARS, CO, FOUNDING, PROG, PROG_ABOLISH, PROG_FUND_MAX, PROG_OVER, PROG_RAMP, CONTRACT_OP, DELIVER_COST, REVIEW_AUTH, REVIEW_YEARS, COS, GOV_NAMES, office, IND, LOCK_YEARS, OBL, IMPOSABLE, YEAR } from './data';
import { atMaw, pirateBase, armsTerms, avail, clamp, COTAX_MAX, isCo, coOp, dist, emit, fleetRoute, fleetStr, grantText, grantVal, holder, laneCost, laneOf, darkOf, led, live, local, militia, negChance, note, sys, active, deliveryEff, present, progMaturity } from './core';
import { rand, pickIndex } from './rng';
import { ANTARI_FAMILIES, ANTARI_OP, ANTARI_PLEASE, FOUNDING_GROUPS, groupsFor, SETTLERS, type Settlers } from './peoples';
import { GOV_TYPES } from './government';
import { claimBlock, isClaim, takeClaim } from './claims';
import { cargoCost, gateBlock, GATE_COST, GATE_OUTFIT, KIT_POP, launch, nearestGate } from './gateways';
import type { CoId, Delivery, Econ, GameState as G, Imposable, IndKey, Mode, Obl, Pressure, ProgKey, Sys, Trait } from './types';
import { appointsGov, art, installPuppet, mayImpose } from './autonomy';
import { termLength } from './governors';
import { tariffCap } from './war';
import { invadeBlock } from './conquest';

export type Msg = string | undefined;

function spend(S: G, x: number): Msg {
  if (avail(S) < x) return `Needs ${x} cr; ${avail(S)} left this year.`;
  S.spent += x;
  return undefined;
}

// A charter sale transfers the state's network and, on a switch, the outgoing holder's lanes.
export function networkPrice(S: G, k: IndKey) {
  const old = holder(S, k);
  return k === 'lanes' ? 25 * S.lanes.filter(l => l.o === 'state' || l.o === old).length : 0;
}
export const creditFrozen = (S: G) => S.day < S.flags.squeezeUntil;

/** Each rival bidding for the same charter raises every bid by this share of its usual fee. */
export const TENDER_RIVAL = 0.15;
/** A company bids nothing below this opinion of you. */
export const BID_OP = 25;
export interface Bid { co: CoId; fee: number; share: number; ok: boolean; why?: string; terms: Pressure[] }

/** Will this company bid for this charter at all? (It must be here, work in that industry and trust you enough.) */
const bidder = (S: G, k: IndKey, co: CoId) => holder(S, k) !== co && !noBusiness(S, co, k) && S.co[co].op >= BID_OP;
/** The rivals bidding against a company for a charter put out to tender. */
export const tenderRivals = (S: G, k: IndKey, co: CoId) => active(S).filter((x) => x !== co && bidder(S, k, x));

/**
 * What a company offers for an industry's charter right now, or why it won't bid. Its usual fee, scaled by what it thinks
 * of you (half at opinion 25, half again at 75), raised for each rival bidding against it, and limited by its cash. Its
 * share of earnings moves a point for every 10 opinion away from 50, up to 5 points. `extra` is added to the fee;
 * `tender: false` is a private offer, with no rivals in the room.
 */
export function bid(S: G, k: IndKey, co: CoId, extra = 0, tender = true): Bid {
  const I = CO[co], C = S.co[co], op = C.op, mood = clamp(0.5 + (op - 25) / 50, 0.5, 1.5);
  const share = Math.round(clamp(I.share + clamp((op - 50) / 1000, -0.05, 0.05), 0.1, 0.5) * 100) / 100;
  const n = tender ? tenderRivals(S, k, co).length : 0;
  const terms: Pressure[] = [{ t: 'Its usual fee', v: I.fee }];
  if (mood !== 1) terms.push({ t: `What it thinks of you (opinion ${Math.round(op)})`, v: Math.round(I.fee * (mood - 1)) });
  if (extra) terms.push({ t: 'Extra, to win you over', v: extra });
  if (n) terms.push({ t: `${n} rival${n > 1 ? 's' : ''} bidding against it (${Math.round(TENDER_RIVAL * 100)}% each)`, v: Math.round(I.fee * TENDER_RIVAL * n) });
  let fee = Math.round(terms.reduce((a, x) => a + x.v, 0));
  const b = (ok: boolean, why?: string): Bid => ({ co, fee, share, ok, why, terms });
  if (holder(S, k) === co) return b(false, `${I.short} already holds it.`);
  const nb = noBusiness(S, co, k);
  if (nb) return b(false, nb);
  if (op < BID_OP) return b(false, `${I.short} will not take a charter while it distrusts you.`);
  const net = networkPrice(S, k), spare = Math.floor(C.cash) - net, least = Math.round(I.fee / 2) + extra;
  if (spare < least) return b(false, `${I.short} cannot afford ${least + net} cr${net ? ' including the lanes' : ''}.`);
  if (spare < fee) { terms.push({ t: `All it can spare${net ? ` after buying the lanes (${net} cr)` : ''}`, v: spare - fee }); fee = spare; }
  return b(true);
}

/** What a company would pay you a year for a charter at today's trade, roughly: its share of what the industry earns it. */
export function charterWorth(S: G, E: Econ, k: IndKey, co: CoId, share: number) {
  const pop = live(S).reduce((a, c) => a + c.pop, 0) + sys(S, 0).pop;
  const earns = k === 'ships' ? E.total * CO[co].shipsCut : k === 'arms' ? pop * 0.15 : k === 'lanes' ? Object.values(E.toll).reduce((a, b) => a + b, 0) : 0;
  return earns * share;
}

/**
 * Authority it takes to change who runs an industry. Monopolies are meant to be hard to change:
 * establishing one (state or chartered) takes great political effort; giving one up is cheaper,
 * but hard to undo. `atExpiry`: a charter is running out, so no contract is broken.
 */
export function changeCost(S: G, k: IndKey, to: Mode | CoId, atExpiry = false): number {
  const cur = S.ind[k], m = to === 'state' || to === 'open' ? to : 'charter';
  if (m === cur && m !== 'charter') return 0;
  if (cur === 'open') return m === 'state' ? 60 : 40;           // establishing a monopoly
  if (cur === 'state') return 20;                             // giving up the state monopoly
  if (m === 'state') return (atExpiry ? 40 : 60) + (S.flags.council ? 20 : 0); // nationalising
  return atExpiry ? 0 : 20;                                   // ending or moving a charter
}

/** Why the industry can't be changed that way right now, or undefined if it can. */
export function changeBlock(S: G, k: IndKey, to: Mode | CoId, atExpiry = false): Msg {
  const wait = (S.cooldown[k] ?? 0) - S.day, cost = changeCost(S, k, to, atExpiry);
  if (!atExpiry && wait > 0) return `${IND[k]} was changed recently; it stays as it is for ${Math.ceil(wait / YEAR) > 1 ? `${Math.ceil(wait / YEAR)} more years` : `${wait} more days`}.`;
  if (S.auth < cost) return `That needs ${cost} authority; you have ${S.auth}.`;
  return undefined;
}

/** Closing an open market makes colonies that never accepted monopolies resent it, and shuts out whoever traded there. */
function closeMarket(S: G, k: IndKey, to: 'state' | CoId) {
  const nm = IND[k].toLowerCase(), who = to === 'state' ? 'the state' : CO[to].short;
  for (const c of live(S)) if (!c.compact.mono) led(S, c, `The centre closed the ${nm} trade to all but ${who}`, -4);
  for (const co of active(S)) if (co !== to) coOp(S, co, -8 * CO[co].care);
}

/** Every other company's bid to take over a charter from its holder, best first: those who will bid, by fee, then the rest with their reasons. */
export function challengers(S: G, k: IndKey, co: CoId): Bid[] {
  return active(S).filter((x) => x !== co && CO[x].wants.includes(k)).map((x) => bid(S, k, x)).sort((a, b) => +b.ok - +a.ok || b.fee - a.fee);
}
/** The company best placed to take over a charter from its holder, or undefined if no other company works in that industry. */
export const challenger = (S: G, k: IndKey, co: CoId): Bid | undefined => challengers(S, k, co)[0];

/**
 * What the holder pays to renew a charter: half its usual fee, scaled by what it thinks of you, or the best rival's bid if
 * that is more, as far as its cash allows. `ok`: it can pay at least the half fee.
 */
export function renewOffer(S: G, k: IndKey) {
  const co = S.charters[k]!.co, C = S.co[co], mood = clamp(0.5 + (C.op - 25) / 50, 0.5, 1.5), half = Math.round((CO[co].fee / 2) * mood);
  const best = challenger(S, k, co), match = best?.ok ? best.fee : 0, fee = Math.min(Math.max(half, match), Math.floor(C.cash));
  return { fee, half, matched: match > half && fee >= match, ok: C.cash >= half };
}

/** Give an industry's charter to a company for CHARTER_YEARS. No checks: the caller has made them. */
export function award(S: G, k: IndKey, co: CoId, fee: number, share = CO[co].share) {
  const C = S.co[co];
  S.budget += fee; C.cash -= fee;
  if (k === 'lanes') {
    const st = S.lanes.filter((l) => l.o === 'state');
    if (st.length) { S.budget += st.length * 25; C.cash -= st.length * 25; st.forEach((l) => (l.o = co)); note(S, `Sold ${st.length} state lanes to ${CO[co].short} for ${st.length * 25} cr.`); }
  }
  S.charters[k] = { co, share, until: S.day + CHARTER_YEARS * YEAR };
  S.ind[k] = 'charter';
  S.cooldown[k] = S.day + LOCK_YEARS * YEAR;
}

/**
 * End the current charter on an industry. `to` is what replaces it: the state, an open market, or the rival company.
 * Ending a charter early ('revoke') angers the holder far more than letting it run out ('expire').
 */
function endCharter(S: G, k: IndKey, to: Mode | CoId, how: 'revoke' | 'expire') {
  const ch = S.charters[k];
  if (!ch) return;
  const co = ch.co, I = CO[co], nm = IND[k].toLowerCase(), early = how === 'revoke';
  const hit = to === 'state' ? (early ? I.revoke[0] : 10) : early ? I.revoke[1] : to === 'open' ? 6 : 10;
  coOp(S, co, -hit);
  if (early && to === 'state' && co === 'mer') { S.co.mer.panicUntil = S.day + 3 * YEAR; note(S, `You nationalised Meridian's ${nm} charter. Investors panic.`, 'bad'); }
  else if (early) note(S, `You revoked ${I.name}'s ${nm} charter ${Math.round((ch.until - S.day) / YEAR)} years early.`, 'bad');
  if (early && co === 'ost') { const v = sys(S, I.home); if (!v.sec) led(S, v, 'The centre broke faith with House Ostrevan', -5); }
  if (k === 'lanes' && isCo(to)) {
    const L = S.lanes.filter((l) => l.o === co), x = L.length * 25;
    if (L.length) { S.co[to].cash -= x; S.co[co].cash += x; L.forEach((l) => (l.o = to)); note(S, `${CO[to].short} bought ${L.length} lanes from ${I.short} for ${x} cr.`); }
  }
  delete S.charters[k];
  S.pets = S.pets.filter((p) => !(p.type === 'renew' && p.p.k === k));
}

/** Make an industry a state monopoly or an open market. To charter it, use charterIndustry. `free` skips costs and limits. */
export function setIndustry(S: G, k: IndKey, mode: Mode, free = false): Msg {
  if (mode === 'charter') return 'Choose a company to hold the charter.';
  const cur = S.ind[k], was = holder(S, k);
  if (cur === mode) return undefined;
  const cost = free ? 0 : changeCost(S, k, mode);
  if (!free) { const b = changeBlock(S, k, mode); if (b) return b; }
  S.auth -= cost;
  S.cooldown[k] = S.day + LOCK_YEARS * YEAR;
  const nm = IND[k].toLowerCase();
  if (cur === 'charter') {
    endCharter(S, k, mode, 'revoke');
    if (mode === 'open') note(S, `The ${nm} market is open to all.`);
  }
  if (cur === 'state') note(S, `You gave up the state ${nm} monopoly${mode === 'open' ? '; the market is open to all' : ''}. Winning it back would take great political effort.`);
  if (cur === 'open' && mode === 'state') { closeMarket(S, k, 'state'); note(S, `You made ${nm} a state monopoly.`); }
  if (k === 'lanes' && mode === 'state') {
    const pv = S.lanes.filter((l) => l.o !== 'state');
    if (pv.length) {
      for (const co of COS) {
        if (co === was || !pv.some((l) => l.o === co)) continue; // the holder was already hit for losing its charter
        coOp(S, co, -20);
        if (co === 'mer') S.co.mer.panicUntil = S.day + 3 * YEAR;
      }
      pv.forEach((l) => { l.o = 'state'; delete l.keep; });
      note(S, `Seized ${pv.length} private lanes into the state network.`, 'bad');
    }
  }
  S.ind[k] = mode;
  return undefined;
}

/** Charter an industry to a company, from the policy panel or a company's offer. `extra` is added to the company's usual fee. */
export function charterIndustry(S: G, k: IndKey, co: CoId, extra = 0, tender = true): Msg {
  const b = bid(S, k, co, extra, tender), cur = S.ind[k];
  if (!b.ok) return b.why;
  const block = changeBlock(S, k, co);
  if (block) return block;
  S.auth -= changeCost(S, k, co);
  if (cur === 'charter') endCharter(S, k, co, 'revoke');
  if (cur === 'open') closeMarket(S, k, co);
  award(S, k, co, b.fee, b.share);
  coOp(S, co, 6);
  note(S, `${CO[co].name} paid ${b.fee} cr for the ${IND[k].toLowerCase()} charter, for ${CHARTER_YEARS} years.`);
  return undefined;
}

/** What to do with a charter that is running out (answered through the renewal petition). */
export function settleCharter(S: G, k: IndKey, choice: 'renew' | 'open' | 'state' | CoId) {
  const ch = S.charters[k];
  if (!ch) return;
  const co = ch.co, I = CO[co], nm = IND[k].toLowerCase();
  if (choice === 'renew') {
    const { fee, ok } = renewOffer(S, k);
    if (!ok) return;
    S.budget += fee; S.co[co].cash -= fee; ch.until += CHARTER_YEARS * YEAR;
    coOp(S, co, 4);
    note(S, `You renewed ${I.name}'s ${nm} charter for ${CHARTER_YEARS} years. It paid ${fee} cr.`);
    return;
  }
  if (choice === 'open' || choice === 'state') {
    const L = choice === 'state' && k === 'lanes' ? S.lanes.filter((l) => l.o === co) : [];
    S.auth -= changeCost(S, k, choice, true);
    endCharter(S, k, choice, 'expire');
    if (L.length) { S.spent += L.length * 25; S.co[co].cash += L.length * 25; L.forEach((l) => { l.o = 'state'; delete l.keep; }); }
    S.ind[k] = choice;
    S.cooldown[k] = S.day + LOCK_YEARS * YEAR;
    note(S, choice === 'open' ? `You let ${I.name}'s ${nm} charter lapse. The market is open to all.`
      : `You took ${nm} into state hands as ${I.name}'s charter ran out${L.length ? `, buying its ${L.length} lanes for ${L.length * 25} cr` : ''}.`);
    return;
  }
  const b = bid(S, k, choice);
  if (!b.ok) return;
  const fee = b.fee;
  endCharter(S, k, choice, 'expire');
  award(S, k, choice, fee, b.share);
  coOp(S, choice, 8);
  note(S, `You gave the ${nm} charter to ${CO[choice].name} as ${I.name}'s ran out. It paid ${fee} cr.`);
}

export function setRate(S: G, which: 'tariff' | 'toll' | 'cotax', v: number) {
  S[which] = clamp(Math.round(v), 0, which === 'tariff' ? tariffCap(S) : which === 'cotax' ? COTAX_MAX : 30);
}

export function laneCheck(S: G, a: number, b: number): { ok: boolean; cost: number; why?: string } {
  if (!local(S, a) || !local(S, b)) return { ok: false, cost: 0, why: 'That world belongs to another realm. Commercial treaties do not grant lane rights.' };
  const A = sys(S, a), B = sys(S, b), cost = laneCost(S, a, b), h = holder(S, 'lanes');
  if (h) return { ok: false, cost, why: `${CO[h].short} holds the lane charter: only it may build.` };
  if (A.k === 'haven' || B.k === 'haven') return { ok: false, cost, why: 'No one will build a lane to the Maw.' };
  if (laneOf(S, a, b)) return { ok: false, cost, why: 'A lane already runs here.' };
  if (dist(A, B) > 420 && !darkOf(S, a, b)) return { ok: false, cost, why: 'Too far for a single beacon chain (420 max), unless the Old Trunk runs there.' };
  if (avail(S) < cost) return { ok: false, cost, why: `Needs ${cost} cr; you have ${avail(S)}.` };
  return { ok: true, cost };
}
/** Lanes are no longer drawn directly: they grow from gateways (gateways.ts). Kept so old command logs still read. */
export function buildLane(_S: G, _a: number, _b: number): Msg {
  return 'Lanes are built by lighting gateways: send a gateway ship to the world you want to link.';
}

/** Send a ship carrying only a gateway from Hearth. When it arrives the gateway links to the nearest one. */
export function sendGateway(S: G, id: number): Msg {
  const why = S.sys[id]?.k === 'foreign' ? 'Another empire\'s world: a gateway alone can\'t be lit there. Settle it first.' : gateBlock(S, id);
  if (why) return why;
  const e = spend(S, GATE_COST);
  if (e) return e;
  const v = launch(S, 'state', 0, id, { col: false, kit: false, gate: true }, GATE_OUTFIT);
  return `A gateway ship sets out for ${sys(S, id).name}. It arrives in ${v.arrive - S.day} days and will link to ${nearestGate(S, id)!.name}.`;
}

export function moveFleet(S: G, to: number): Msg {
  if (!local(S, to)) { const why = invadeBlock(S, to); if (why) return S.war ? why : 'The navy cannot enter another realm in peacetime.'; }
  const F = S.fleet;
  if (!F.path.length && F.at === to) return 'The fleet is already there.';
  if (F.path.length) {
    const next = F.path[0];
    F.path = next === to ? [to] : [next, ...fleetRoute(S, next, to).path];
  } else F.path = fleetRoute(S, F.at, to).path;
  return `The fleet sets out for ${sys(S, to).name}.`;
}

export function commission(S: G): Msg {
  const a = armsTerms(S), h = holder(S, 'arms');
  const e = spend(S, a.c);
  if (e) return e;
  S.fleet.ships.push(a.q);
  if (h) S.co[h].cash += 20;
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
  if (!c || c.k !== 'col' || c.unaligned || c.sec) return undefined;
  const v = grantVal(S, c);
  if (!v) return undefined;
  const e = spend(S, 40);
  if (e) return e;
  c.grantReady = S.day + 2 * YEAR;
  led(S, c, grantText, v);
  return undefined;
}
export function grantExemption(S: G, c: Sys, o: Obl) {
  if (!(IMPOSABLE as Obl[]).includes(o)) return;
  const k = o as Imposable;
  c.imp[k] = false;
  led(S, c, `Released from ${OBL[o].toLowerCase().replace(/^the /, '')}`, 5);
}
export function toggleImposition(S: G, id: number, o: Imposable): Msg {
  const c = sys(S, id);
  if (!c || c.k !== 'col' || c.unaligned || c.sec) return undefined;
  if (!c.imp[o] && !mayImpose(c, o)) return `As ${art(c.rung)}, ${c.name} cannot be made to pay it.`;
  // Lifting a burden stops its daily pressure. Only a requested exemption earns a favour.
  const request = S.pets.find((p) => p.type === 'exempt' && p.p.c === id && p.p.o === o);
  if (c.imp[o] && request) {
    grantExemption(S, c, o);
    S.pets = S.pets.filter((p) => p !== request);
  } else c.imp[o] = !c.imp[o];
  return undefined;
}
export function negotiate(S: G, id: number, o: Obl): Msg {
  const c = sys(S, id), n = OBL[o].toLowerCase();
  if (!c || c.k !== 'col' || c.unaligned || c.sec || c.compact[o] || !mayImpose(c, o)) return 'That clause is not up for negotiation.';
  if (S.auth < AUTH_COST.negotiate) return `Negotiating needs ${AUTH_COST.negotiate} authority.`;
  S.auth -= AUTH_COST.negotiate;
  if (rand(S) < negChance(S, c)) {
    c.compact[o] = true;
    S.pets = S.pets.filter(p => !(['offer', 'exempt'].includes(p.type) && p.p.c === id && p.p.o === o));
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
  if (!c || c.k !== 'col' || c.unaligned || c.sec) return 'Outside your jurisdiction.';
  if (!appointsGov(c)) return `${c.name} chooses its own governor.`;
  if (c.gov.known) return 'These accounts have already been audited.';
  if (S.auth < AUTH_COST.audit) return `An audit needs ${AUTH_COST.audit} authority.`;
  const e = spend(S, 25);
  if (e) return e;
  S.auth -= AUTH_COST.audit;
  c.gov.known = true;
  if (c.gov.skimming) {
    note(S, `Audit of ${c.name}: Governor ${c.gov.name} has been keeping a quarter of the colony's remittances.`, 'bad');
    return 'The audit found skimming.';
  }
  return 'The audit found nothing amiss.';
}
export function recall(S: G, id: number): Msg {
  const c = sys(S, id);
  if (!c || c.k !== 'col' || c.unaligned || c.sec) return 'Outside your jurisdiction.';
  if (!appointsGov(c)) return `${c.name} chooses its own governor.`;
  if (S.auth < AUTH_COST.recall) return `Recalling a governor needs ${AUTH_COST.recall} authority.`;
  S.auth -= AUTH_COST.recall;
  const old = c.gov, popular = old.trait === 'autonomist' && c.min;
  const traits = (['loyalist', 'mercantile', 'autonomist', 'corrupt'] as Trait[]).filter((t) => t !== old.trait);
  const t = traits[pickIndex(S, traits.length)];
  const names = GOV_NAMES.filter((x) => !S.sys.some((s) => s.gov.name === x));
  if (old.patron) coOp(S, old.patron, -5);
  c.gov = { ...office(S.day + 3 * YEAR, S.day + termLength(S)), skimming: t === 'corrupt', name: names[pickIndex(S, names.length)], trait: t, known: t !== 'corrupt' };
  led(S, c, `Governor ${old.name} was recalled`, (popular ? -8 : -2) - old.support * 2);
  note(S, `You recalled ${old.name} from ${c.name}. ${c.gov.name} replaces them.`);
  return undefined;
}
export const assaultOdds = (S: G) => fleetStr(S) / (fleetStr(S) + S.pir.str * 1.3);
export function assault(S: G): Msg {
  if (S.day < S.foughtUntil) return 'The fleet is still regrouping.';
  if (!atMaw(S) || !S.fleet.ships.length || pirateBase(S).k !== 'haven') return 'A fleet and the pirates must both be at the Maw.';
  if (S.pir.str < 2) return 'The pirates are scattered; there is nothing to storm.';
  S.foughtUntil = S.day + 60;
  const before = S.pir.str, win = rand(S) < assaultOdds(S), F = S.fleet;
  if (win) {
    S.pir.str = 1;
    S.flags.navyWon = S.day + YEAR;
    const lost = Math.floor(F.ships.length * 0.15);
    F.ships.splice(0, lost);
    const v = Math.round(Math.min(8, before));
    for (const c of live(S)) led(S, c, 'The navy smashed the pirates of the Maw', v);
    note(S, `The navy stormed the Maw and scattered the pirates${lost ? `, losing ${lost} warship${lost > 1 ? 's' : ''}` : ''}.`, 'good');
    return 'Victory at the Maw.';
  }
  const lost = Math.min(F.ships.length, Math.max(1, Math.round(F.ships.length * 0.4)));
  F.ships.splice(0, lost);
  S.pir.str *= 0.8;
  S.flags.navyLost = S.day + YEAR;
  note(S, `The assault on the Maw failed. ${lost} warship${lost > 1 ? 's' : ''} lost.`, 'bad');
  return 'The assault failed.';
}
export const restoreOdds = (S: G, id: number) => { const c = sys(S, id), fs = fleetStr(S); return fs / (fs + c.rebels * 1.2 + militia(S, c)); };
export function restore(S: G, id: number): Msg {
  const c = sys(S, id), F = S.fleet;
  if (!c?.sec || F.path.length || F.at !== id) return 'Bring the fleet to a breakaway colony first.';
  if (S.day < S.foughtUntil) return 'The fleet is still regrouping.';
  S.foughtUntil = S.day + 60;
  if (rand(S) < restoreOdds(S, id)) {
    c.sec = false; c.owner = S.player; c.gw = 25; c.rebels = 0; c.warned = false; c.compact.head = false; installPuppet(S, c);
    led(S, c, 'Reconquered by force', -10);
    for (const o of live(S)) if (o !== c) led(S, o, `Watched the reconquest of ${c.name}`, -3);
    note(S, `The navy restored ${c.name} to the cluster, under a puppet government. Its compact now grants less.`, 'good');
    return `${c.name} restored.`;
  }
  const lost = Math.min(F.ships.length, Math.max(1, Math.round(F.ships.length * 0.4)));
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
  S.budget += a; S.debt += a; S.co.mer.cash -= a;
  note(S, `Borrowed ${a} cr from Meridian.`);
}
export function requestLoan(S: G): Msg {
  if (creditFrozen(S)) return 'Meridian has frozen its credit line after the council dispute.';
  if (S.co.mer.op < 30) return "Meridian won't lend while it distrusts you.";
  if (S.co.mer.cash < 100) return 'Meridian lacks the cash right now.';
  borrow(S, 100);
  return 'Borrowed 100 cr.';
}
export function repay(S: G): Msg {
  const x = Math.min(50, Math.round(S.debt), avail(S));
  if (x < 1) return undefined;
  S.spent += x; S.debt -= x; S.co.mer.cash += x;
  if (S.debt < 1) S.debt = 0;
  return undefined;
}

/** Send an expedition to found a colony on an unsettled world. Paid in full from this year's budget. */
/** Send a colony ship from Hearth: colonists, and if you choose, construction materials and a gateway. */
/** Why these settlers can't sail now, or undefined. */
export function settlersBlock(S: G, who: Settlers): string | undefined {
  if (who === 'antari' && S.co.ost.op < ANTARI_OP) return `House Ostrevan sends volunteers only while its opinion of you is ${ANTARI_OP} or more (now ${Math.round(S.co.ost.op)}).`;
  return undefined;
}
export function colonize(S: G, id: number, kit = false, gate = true, who: Settlers = 'human'): Msg {
  const s = S.sys[id];
  if (!s || (s.k !== 'wild' && !isClaim(s))) return 'There is no unsettled world there.';
  if (s.k === 'foreign') { const why = claimBlock(S, s); if (why) return why; }
  if (s.found >= 0) return 'An expedition is already on its way.';
  if (S.ind.colonies === 'charter') return `The colonization charter gives that right to ${CO[holder(S, 'colonies')!].name} alone.`;
  if (!SETTLERS[who]) return 'No such settlers.';
  const no = settlersBlock(S, who);
  if (no) return no;
  const cargo = { col: true, kit, gate: gate && !gateBlock(S, id), who }, cost = cargoCost(S, cargo);
  if (avail(S) < cost) return `This colony ship costs ${cost} cr: more than you have, even with the reserve. Borrow first.`;
  S.spent += cost;
  launch(S, 'state', 0, id, cargo);
  if (who === 'antari') {
    coOp(S, 'ost', ANTARI_PLEASE);
    if (GOV_TYPES[S.regime.type].blocs.includes('families')) S.regime.blocs.families = clamp(S.regime.blocs.families - ANTARI_FAMILIES, 0, 100);
  }
  note(S, `A colony ship for ${s.name} is outfitting with ${SETTLERS[who].name.toLowerCase()}${kit ? ', construction materials' : ''}${cargo.gate ? ' and a gateway' : ''}. Its colonists should land in about ${s.found - S.day} days.`);
  return undefined;
}
/** The colonists land: the world becomes a young colony. With construction materials it starts bigger and needs support for less long. */
export function land(S: G, s: Sys, kit = false, who: Settlers = 'human') {
  const gov = GOV_NAMES.find((x) => !S.sys.some((o) => o.gov.name === x)) ?? GOV_NAMES[s.id % GOV_NAMES.length];
  const by = s.by ?? 'state', F = FOUNDING[by], mine = by === 'state' && SETTLERS[who] ? who : null;
  if (s.k === 'foreign') takeClaim(S, s);
  Object.assign(s, {
    k: 'col', owner: by === 'ind' ? null : S.player, unaligned: by === 'ind', pop: F.pop * (kit ? KIT_POP : 1), groups: groupsFor(mine ? SETTLERS[mine].groups : FOUNDING_GROUPS[by]), kit, gw: F.gw, consent: F.consent, found: S.day, by, compact: { ...F.compact }, imp: { head: false, levy: by === 'state' }, min: mine === 'antari' || F.min,
    gov: { ...office(S.day + 3 * YEAR, S.day + termLength(S)), name: gov, trait: F.trait, known: true },
  });
  s.base = s.prod;
  led(S, s, F.led, 0);
  note(S, `Colonists have landed at ${s.name}${kit ? ' with construction materials' : ''}. Governor ${gov} takes charge.`, 'good');
  emit(S, 'info', `Colonists have landed at ${s.name}.`, s.id);
}

/** Establish a program. It costs authority now, and its bureaucracy and work from then on. */
export function establish(S: G, k: ProgKey): Msg {
  const I = PROG[k];
  if (S.progs[k]) return `${I.name} already exists.`;
  if (S.auth < I.est) return `Establishing ${I.name.toLowerCase()} needs ${I.est} authority; you have ${S.auth}.`;
  S.auth -= I.est;
  S.progs[k] = { fund: I.scale, over: PROG_OVER, since: S.day, run: 'bureau', rev: -1 };
  note(S, `You established ${I.name.toLowerCase()}. It will take ${PROG_RAMP} years to reach full strength.`, 'good');
  return undefined;
}
/** Set how much a program spends on its work, in cr a year. Its bureaucracy is paid regardless. */
export function fundProgram(S: G, k: ProgKey, v: number): Msg {
  const P = S.progs[k];
  if (!P) return `${PROG[k].name} doesn't exist.`;
  P.fund = clamp(Math.round(v / 5) * 5, 0, PROG_FUND_MAX);
  return undefined;
}
/** Who could run a program: the state bureau, the colonies on grants (some programs only), and the companies that do such work. */
export const deliverers = (S: G, k: ProgKey): Delivery[] => [
  'bureau', ...(PROG[k].grants ? ['grants' as const] : []), ...active(S).filter((co) => CO[co].deliver[k] !== undefined),
];
/** What it would cost to hand a program to someone else: half its establishing cost in authority. */
export const deliverCost = (k: ProgKey) => Math.ceil(PROG[k].est * DELIVER_COST);
export const deliveryName = (by: Delivery) => by === 'bureau' ? 'a state bureau' : by === 'grants' ? 'the colonies, on grants' : `${CO[by].short}, under contract`;
/** Why a program can't be handed to someone, if it can't. */
export function deliverBlock(S: G, k: ProgKey, by: Delivery): string | undefined {
  const P = S.progs[k], I = PROG[k];
  if (!P) return `${I.name} doesn't exist.`;
  if (P.run === by) return `${I.name} is already run by ${deliveryName(by)}.`;
  if (by === 'grants' && !I.grants) return `The colonies can't run ${I.name.toLowerCase()} themselves.`;
  if (isCo(by)) {
    if (!present(S, by)) return `${CO[by].name} has no office in your realm.`;
    if (CO[by].deliver[k] === undefined) return `${CO[by].name} doesn't do that kind of work.`;
    if (S.co[by].op < CONTRACT_OP) return `${CO[by].short} won't take a contract from you while its opinion of you is below ${CONTRACT_OP}.`;
  }
  if (S.auth < deliverCost(k)) return `Reorganising ${I.name.toLowerCase()} needs ${deliverCost(k)} authority; you have ${S.auth}.`;
  return undefined;
}
/**
 * Hand a program to a state bureau, a company under contract, or the colonies on grants. The reorganisation costs authority
 * and sets the program back to half of how far it had grown. A new state bureau starts with a fresh, small overhead.
 */
export function deliver(S: G, k: ProgKey, by: Delivery): Msg {
  const no = deliverBlock(S, k, by);
  if (no) return no;
  const P = S.progs[k]!, I = PROG[k], was = P.run;
  S.auth -= deliverCost(k);
  if (isCo(was)) coOp(S, was, -5);
  P.since = S.day - (progMaturity(S, k) * PROG_RAMP * YEAR) / 2;
  P.run = by;
  if (by === 'bureau') { P.over = PROG_OVER; P.rev = -1; }
  const eff = Math.round(deliveryEff(k, by) * 100);
  note(S, `${I.name} is now run by ${deliveryName(by)}${eff !== 100 ? `, at ${eff}% of a state bureau's effect` : ''}.${isCo(was) ? ` ${CO[was].short} resents losing the contract.` : ''}`);
  return undefined;
}
/** Why a program's bureau can't be reviewed now, if it can't. */
export function reviewBlock(S: G, k: ProgKey): string | undefined {
  const P = S.progs[k], I = PROG[k];
  if (!P) return `${I.name} doesn't exist.`;
  if (P.run !== 'bureau') return `${I.name} has no state bureau to review.`;
  if (P.rev >= 0 && S.day - P.rev < REVIEW_YEARS * YEAR) return `${I.name} was reviewed less than ${REVIEW_YEARS} years ago.`;
  if (P.over <= PROG_OVER + 0.5) return `${I.name}'s bureau is still lean.`;
  if (S.auth < REVIEW_AUTH) return `A review needs ${REVIEW_AUTH} authority; you have ${S.auth}.`;
  return undefined;
}
/** Review a program's bureau: its overhead falls back to what a new one costs. The Chancery resents it for a few years. */
export function review(S: G, k: ProgKey): Msg {
  const no = reviewBlock(S, k);
  if (no) return no;
  const P = S.progs[k]!, was = P.over;
  S.auth -= REVIEW_AUTH;
  P.over = PROG_OVER; P.rev = S.day;
  note(S, `A review of ${PROG[k].name.toLowerCase()} cut its bureau's overhead from ${Math.round(was)} to ${PROG_OVER} cr a year. The Chancery is not pleased.`);
  return undefined;
}
export const abolishCost = (k: ProgKey) => PROG[k].est * PROG_ABOLISH;
/** Abolish a program: far harder than establishing it, and those it served remember. */
export function abolish(S: G, k: ProgKey): Msg {
  const I = PROG[k], cost = abolishCost(k);
  if (!S.progs[k]) return `${I.name} doesn't exist.`;
  if (S.auth < cost) return `Abolishing ${I.name.toLowerCase()} needs ${cost} authority; you have ${S.auth}. Its staff and clients will fight for it.`;
  S.auth -= cost;
  const by = S.progs[k]!.run;
  if (isCo(by)) coOp(S, by, -5);
  delete S.progs[k];
  if (k === 'welfare') for (const c of live(S)) led(S, c, 'The centre ended colonial relief', -6);
  if (k === 'antari') { for (const c of live(S).filter((x) => x.min)) led(S, c, 'The centre closed the Office of Antari affairs', -8); coOp(S, 'ost', -10); }
  note(S, `You abolished ${I.name.toLowerCase()}.`, 'bad');
  return undefined;
}
