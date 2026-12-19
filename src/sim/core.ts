// Shared helpers and the economic model. Everything here reads state; the
// only writers are note/emit/led/coOp, which make small bookkeeping changes.
import { customs, RIVALS, transit } from './neighbours';
import { garrisonCost, rulePress, tribute } from './conquest';
import { FUEL, fuelFactor } from './fuel';
import { abroadIncome, abroadPress, BRANCHES } from './abroad';
/** Years of support a colony founded with construction materials needs (gateways.ts). */
const KIT_SUPPORT_YEARS = 5;
import { OBL, OBLS, IMPOSABLE, OUTSIDE, ARMS, CO, COMPANY_TOWN_CUT, TRADE_INDS, COLONY_OUTFIT, COLONY_SUPPORT, COLONY_SUPPORT_YEARS, COS, EXPECT_CO, EXPECT_COL, FLEET_SPEED, PROG, PROG_RAMP, CONTRACT_MARGIN, GRANT_EFF, GRANT_OVER, REVIEW_MEMORY, REVENUE_AVOID, REVENUE_COLLECT, REVENUE_SKIM, TRADE_EFF, SETTLE_CUT, SETTLE_SUPPORT, COLONY_COST, YEAR } from './data';
import type { CoId, CoIncome, CostKey, Delivery, Econ, EventType, GameState as G, IndKey, Lane, Mode, Obl, Owner, Pressure, ProgKey, RevKey, Sys, Tone } from './types';
import { RUNGS } from './autonomy';
import { peoplePress } from './migration';
import { crowdPress } from './worlds';
import { COMMS } from './comms';
import { inflPress, mintRate } from './mint';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const sys = (S: G, i: number): Sys => S.sys[i];
/** Is this one of the systems the player's economy, lanes and fleet work on: not a world of another empire or a free world? */
export const local = (S: G, i: number) => !!S.sys[i] && S.sys[i].k !== 'foreign';
/** The ids of the local systems, in order: your realm and the unsettled worlds first, then other empires' claims you have settled. */
export const localIds = (S: G) => S.sys.filter((s) => s.k !== 'foreign').map((s) => s.id);
export const cols = (S: G) => S.sys.filter((s) => s.k === 'col' && !s.unaligned);
export const live = (S: G) => cols(S).filter((c) => !c.sec);
/** What you can spend now: what is left of this year's budget, then the reserve. */
export const avail = (S: G) => Math.floor(S.budget - S.spent + S.reserve);
export const budgetLeft = (S: G) => S.budget - S.spent;
export const yearOf = (S: G) => Math.floor(S.day / YEAR) + 1;
export const dayOfYear = (S: G) => S.day % YEAR;
export const lev = (S: G) => S.debt / Math.max(60, S.lastRev);
export const rateAt = (S: G, d: number) => (d > 0 ? 0.06 + (0.03 * d) / Math.max(60, S.lastRev) + S.co.mer.prem + mintRate(S).reduce((a, p) => a + p.v, 0) : 0);
export const rate = (S: G) => rateAt(S, S.debt);
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const laneOf = (S: G, a: number, b: number) => S.lanes.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
export const tollOf = (S: G, o: Owner) => (o === 'state' ? S.toll : o === 'ind' ? 5 : S.co[o].toll);
export const fleetAt = (S: G) => (S.fleet.path.length ? -1 : S.fleet.at);
/** How many of the trade industries (not colonization) are run this way. */
export const indCount = (S: G, m: Mode) => TRADE_INDS.filter((k) => S.ind[k] === m).length;
/** The company holding an industry's charter, or null. */
export const holder = (S: G, k: IndKey): CoId | null => S.charters[k]?.co ?? null;
export const chartersOf = (S: G, co: CoId) => (Object.keys(S.charters) as IndKey[]).filter((k) => S.charters[k]!.co === co);
/** Has this company begun business in your realm? Newcomers open an office during the game (companies.ts). */
export const present = (S: G, co: CoId) => S.co[co].since >= 0;
/** The companies doing business in your realm now, in their usual order. */
export const active = (S: G) => COS.filter((co) => present(S, co));
/** The other companies: those competing with this one for your charters. */
export const rivals = (co: CoId): CoId[] => COS.filter((x) => x !== co);
/** Is this owner a company (not the state, nor independent haulers)? */
export const isCo = (o: string | null | undefined): o is CoId => !!o && (COS as string[]).includes(o);
export const hostile = (S: G, co: CoId = 'mer') => S.co[co].op < 20;
export const panicking = (S: G) => COS.some((co) => S.day < S.co[co].panicUntil);
/** A value that depends on who runs an industry: the state, the charter holder, or the open market. */
const byMode = (S: G, k: IndKey, state: number, open: number, charter: (co: CoId) => number) =>
  S.ind[k] === 'state' ? state : S.ind[k] === 'open' ? open : charter(holder(S, k)!);
export const freight = (S: G) => byMode(S, 'ships', 0.75, 1.15, (co) => CO[co].freight) * (panicking(S) ? 0.85 : 1) * (1 + TRADE_EFF * progE(S, 'trade'));
/**
 * How strong a program is, from 0 (none) to 1 (full): diminishing returns on its work funding,
 * times how far it has grown since it was established. Bureaucracy costs money but does nothing.
 */
/** What share of a program's full effect a given work funding buys, once the program is fully grown. Diminishing returns. */
export const fundingAt = (k: ProgKey, fund: number) => 1 - Math.exp(-fund / PROG[k].scale);
export function progFunding(S: G, k: ProgKey) { const P = S.progs[k]; return P ? fundingAt(k, P.fund + (P.bonus ?? 0)) : 0; }
export function progMaturity(S: G, k: ProgKey) { const P = S.progs[k]; return P ? Math.min(1, (S.day - P.since) / (PROG_RAMP * YEAR)) : 0; }
/** How well whoever runs a program does its work, against a state bureau (1). */
export const deliveryEff = (k: ProgKey, by: Delivery) => by === 'bureau' ? 1 : by === 'grants' ? GRANT_EFF : CO[by].deliver[k] ?? 0;
export const progMult = (S: G, k: ProgKey) => { const P = S.progs[k]; return P ? deliveryEff(k, P.run) : 0; };
export const progE = (S: G, k: ProgKey) => progFunding(S, k) * progMaturity(S, k) * progMult(S, k);
/** What a program costs a year on top of its work: its bureau's overhead, a contractor's margin, or the small grants office. */
export function progOver(S: G, k: ProgKey) {
  const P = S.progs[k];
  if (!P) return 0;
  return P.run === 'bureau' ? P.over : P.run === 'grants' ? GRANT_OVER : CONTRACT_MARGIN * P.fund;
}
/** What a company earns a year from the programs it runs under contract: its margin. */
export const contractPay = (S: G, co: CoId) => (Object.keys(S.progs) as ProgKey[]).reduce((a, k) => a + (S.progs[k]!.run === co ? progOver(S, k) : 0), 0);
/** The programs run under contract by a company, or on grants by the colonies. */
/** Programs whose bureau was reviewed recently enough that the Chancery still resents it. */
export const reviewed = (S: G) => (Object.keys(S.progs) as ProgKey[]).filter((k) => { const r = S.progs[k]!.rev; return r >= 0 && S.day - r < REVIEW_MEMORY * YEAR; });
export const runBy = (S: G, by: Delivery) => (Object.keys(S.progs) as ProgKey[]).filter((k) => S.progs[k]!.run === by);
/** What all programs cost a year: bureaucracy plus work. */
/** Yearly instalments to House Ostrevan, and yearly interest on treasury bonds. */
export const ostCost = (S: G) => S.loans.reduce((a, L) => a + L.pay, 0);
export const bondCost = (S: G) => S.bonds.reduce((a, b) => a + b.amt * b.rate, 0);
/** Everything you owe: Meridian, Ostrevan and bondholders. */
export const totalDebt = (S: G) => S.debt + S.loans.reduce((a, L) => a + L.left, 0) + S.bonds.reduce((a, b) => a + b.amt, 0);
/** What all your debts cost a year: Meridian's interest, Ostrevan's instalments, bond interest. */
export const debtService = (S: G) => S.debt * rate(S) + ostCost(S) + bondCost(S);
/** Days until colonists sent now would land: outfitting, then the voyage from Hearth. */
export const voyage = (S: G, id: number) => COLONY_OUTFIT + fleetRoute(S, 0, id).days;
/** What the young colonies you founded cost a year to support. */
export const settlerCost = (S: G) => cols(S).filter((c) => c.by === 'state' && c.found >= 0 && !c.sec && S.day - c.found < (c.kit ? KIT_SUPPORT_YEARS : COLONY_SUPPORT_YEARS) * YEAR).length * COLONY_SUPPORT * (1 - SETTLE_SUPPORT * progE(S, 'settlement'));
/** The average productivity of your live colonies: the development bank lends to those below it. */
export const avgProd = (S: G) => { const L = live(S); return L.length ? L.reduce((a, c) => a + c.prod, 0) / L.length : 0; };
/** What your colonists cost to send, before construction materials and a gateway: less with a settlement office. */
export const colonyCost = (S: G) => Math.round(COLONY_COST * (1 - SETTLE_CUT * progE(S, 'settlement')));
export const progCost = (S: G) => (Object.keys(S.progs) as ProgKey[]).reduce((a, k) => a + progOver(S, k) + S.progs[k]!.fund, 0);
export const innov = (S: G) => byMode(S, 'ships', 0.6, 1.35, (co) => CO[co].innov) * (1 + 0.5 * progE(S, 'research'));
export const armsFactor = (S: G) => byMode(S, 'arms', 1, 1.5, (co) => CO[co].leak);
/** What a new warship costs and how good it is under the current arms policy. */
export const armsTerms = (S: G) => (S.ind.arms === 'charter' ? CO[holder(S, 'arms')!].arms : ARMS[S.ind.arms]);

export function note(S: G, t: string, k: Tone = 'info') {
  S.log.unshift({ day: S.day, t, k });
  if (S.log.length > 200) S.log.length = 200;
}
export function emit(S: G, type: EventType, t: string, ref?: number) {
  S.events.push(ref == null ? { type, t } : { type, t, ref });
}
/** A remembered event that changes a colony's goodwill once. */
export function led(S: G, c: Sys, t: string, v: number) {
  c.gw = clamp(c.gw + v, 0, 100);
  c.ledger.unshift({ day: S.day, t, v });
  if (c.ledger.length > 12) c.ledger.length = 12;
}
export const coOp = (S: G, co: CoId, v: number) => { S.co[co].op = clamp(S.co[co].op + v, 0, 100); };

/** Share of an obligation actually collected at a colony. */
export function coll(S: G, c: Sys, o: Obl): number {
  if (c.k !== 'col') return 1;
  if (c.sec || c.unaligned || c.rung === 'protectorate') return 0;
  if (o === 'duty' && c.free) return 0;
  if (c.compact[o]) return 1;
  const here = fleetAt(S) === c.id;
  let v = here ? 0.9 : 0.5 + 0.3 * progE(S, 'civil');
  if (c.gov.trait === 'autonomist' && !here) v *= 0.6; // obeys but does not comply
  return v;
}
/** Share of a colony's remittances that reaches you: a skimming governor keeps a quarter, less what the revenue service claws back. */
export const skim = (S: G, c: Sys) => (c.k === 'col' && c.gov.skimming ? 0.75 + REVENUE_SKIM * progE(S, 'revenue') : 1);
export function imposed(S: G, c: Sys, o: Obl): boolean {
  if (c.k === 'col' && (c.rung === 'protectorate' || (c.rung === 'autonomous' && (o === 'head' || o === 'levy' || o === 'creed')))) return false;
  if (o === 'aid' || o === 'appoint') return c.compact[o]; // only by agreement
  if (o === 'duty') return S.tariff > 0 && !c.free;
  if (o === 'mono') return indCount(S, 'open') < 3;
  return c.imp[o];
}
export const levyStr = (S: G) => live(S).reduce((a, c) => a + (c.imp.levy ? c.pop * 0.05 * coll(S, c, 'levy') : 0), 0);
export const hullStr = (S: G) => S.fleet.ships.reduce((a, b) => a + b, 0) * (1 + 0.3 * progE(S, 'academy'));
export const mercStr = (S: G) => (S.day < S.mercs.until ? S.mercs.str : 0);
export const fleetStr = (S: G) => hullStr(S) + levyStr(S) + mercStr(S);
export const militia = (S: G, c: Sys) => (S.ind.arms === 'open' ? c.pop * 0.1 : S.ind.arms === 'charter' ? c.pop * 0.04 : 0);
export function outOf(s: Sys): number {
  if (s.k === 'cap') return s.pop * s.prod;
  if (s.k === 'col') return s.pop * s.prod * (1 - s.raided);
  if (s.k === 'site') return s.dev ? 10 * (1 - s.raided) : 0;
  return 0;
}
/** A company's political weight, broken down: charters, cash, lanes and works. */
export function powerPress(S: G, co: CoId): Pressure[] {
  const ch = chartersOf(S, co).length, ln = S.lanes.filter((l) => l.o === co).length, wk = S.sys.filter((s) => s.dev === co).length;
  return [
    { t: 'Allied governors (10 each)', v: live(S).filter(c => c.gov.patron === co).length * 10 },
    { t: `Charters held (${ch}, 25 each)`, v: ch * 25 }, { t: 'Cash (a tenth of it)', v: Math.max(0, S.co[co].cash) / 10 },
    { t: `Lanes owned (${ln}, 4 each)`, v: ln * 4 }, { t: `Works at outposts (${wk}, 6 each)`, v: wk * 6 },
    ...(townsOf(S, co).length ? [{ t: `Colonies it founded (${townsOf(S, co).length}, 15 each)`, v: townsOf(S, co).length * 15 }] : []),
  ];
}
export const coPower = (S: G, co: CoId) => sumP(powerPress(S, co));
const GRANT_TEXT = 'Received a grant from the centre';
export const grantText = GRANT_TEXT;
// Emergency relief cannot buy an assembly vote or lift contentment above neutral.
export const grantVal = (S: G, c: Sys) => S.day < c.grantReady ? 0 : clamp(Math.floor(50 - c.gw), 0, 10);
export function grantLabel(S: G, c: Sys) {
  if (S.day < c.grantReady) return `Relief available in ${c.grantReady - S.day} days`;
  const v = grantVal(S, c);
  return v ? `Send relief (40 cr, goodwill +${v})` : 'No emergency relief needed';
}

/**
 * Colonies come of age: the consent an assembly settles toward starts from its tradition and falls as the colony grows
 * larger (1 a million over AGE_POP), older under your rule (1 every AGE_YEARS years) and farther from Hearth (1 every
 * AGE_FAR_K beyond AGE_FAR), each by at most AGE_MAX; never below AGE_FLOOR.
 */
export const AGE_POP = 5, AGE_YEARS = 3, AGE_FAR = 250, AGE_FAR_K = 50, AGE_MAX = 10, AGE_FLOOR = 15;
export function consentParts(S: G, c: Sys): Pressure[] {
  const L: Pressure[] = [{ t: c.by === 'ind' ? 'Free settler tradition' : c.min ? 'Antari tradition' : 'Local tradition', v: c.by === 'ind' ? 45 : c.min ? 55 : 70 }];
  const big = Math.min(AGE_MAX, Math.floor(c.pop - AGE_POP)), yrs = Math.floor((S.day - Math.max(0, c.found)) / YEAR);
  const age = Math.min(AGE_MAX, Math.floor(yrs / AGE_YEARS)), far = Math.min(AGE_MAX, Math.floor((dist(sys(S, 0), c) - AGE_FAR) / AGE_FAR_K));
  if (big > 0) L.push({ t: `Grown to ${Math.round(c.pop)} million: big enough to stand alone`, v: -big });
  if (age > 0) L.push({ t: `${yrs} years under your rule: a generation that knows only this world`, v: -age });
  if (far > 0) L.push({ t: 'Far from Hearth', v: -far });
  return L;
}
/** How far a colony has come of age: the consent it has lost to size, years and distance (0 to 3 × AGE_MAX). */
export const maturity = (S: G, c: Sys) => -consentParts(S, c).slice(1).reduce((a, p) => a + p.v, 0);
/** A colony come of age wants more say: a point of goodwill a year for every AGE_GW_K of maturity while it is a chartered
 *  colony. Nothing once it governs itself, or once it is a core province, part of the realm proper (which misses its
 *  home rule in its own way: see RUNGS). */
export const AGE_GW_K = 15;
export function agePress(S: G, c: Sys): Pressure | undefined {
  const m = maturity(S, c);
  if (!m || c.rung !== 'chartered') return;
  return { t: 'Come of age: it wants more say in its own affairs', v: -m / AGE_GW_K };
}
/** The consent a colony's assembly settles toward. */
export const consentTarget = (S: G, c: Sys) => Math.max(AGE_FLOOR, sumP(consentParts(S, c)));
/** Consent grows as government respects the compact. A garrison cannot compel a vote. */
export function consentPress(S: G, c: Sys): Pressure[] {
  const outside = OBLS.filter(o => imposed(S, c, o) && !c.compact[o]);
  const target = consentTarget(S, c);
  return [
    { t: `Settling toward ${target}, what it expects of itself`, v: (target - c.consent) / 10 },
    ...outside.map(o => ({ t: `${OBL[o]} outside the compact`, v: c.min ? -3 : -2 })),
  ];
}
export function negPress(_S: G, c: Sys): Pressure[] {
  const L = [{ t: `Assembly consent ${Math.round(c.consent)}`, v: c.consent / 100 },
    { t: 'Governor and local supporters', v: c.gov.support * (c.gov.trait === 'loyalist' ? 0.04 : -0.04) },
    { t: 'Autonomist opposition', v: c.gov.trait === 'autonomist' ? -0.1 : 0 }];
  if (c.rung === 'puppet') L.push({ t: 'A puppet assembly', v: 0.15 });
  return L;
}
export const negChance = (S: G, c: Sys) => clamp(sumP(negPress(S, c)), 0.05, 0.9);

export function dijk(W: number[][], s: number) {
  const n = W.length, d = Array(n).fill(Infinity) as number[], p = Array(n).fill(-1) as number[], u = Array(n).fill(false) as boolean[];
  d[s] = 0;
  for (let k = 0; k < n; k++) {
    let m = -1;
    for (let i = 0; i < n; i++) if (!u[i] && (m < 0 || d[i] < d[m])) m = i;
    if (m < 0 || !isFinite(d[m])) break;
    u[m] = true;
    for (let j = 0; j < n; j++) if (!u[j] && d[m] + W[m][j] < d[j]) { d[j] = d[m] + W[m][j]; p[j] = m; }
  }
  return { d, p };
}

/** The most the profits tax can be, in percent. */
export const COTAX_MAX = 40;
/** What a company earns in your realm a year that the profits tax can reach: everything but its trade abroad, after its charter fees. */
export const taxable = (E: Pick<Econ, 'ci' | 'paid'>, co: CoId) => { const I = E.ci[co]; return Math.max(0, I.base + I.ships + I.arms + I.tolls + I.works + I.colonies + I.contracts - E.paid[co]); };
/** Why a company keeps part of its profits from the taxman (fractions; at most 80% in all). */
export function avoidPress(S: G, co: CoId): Pressure[] {
  const L: Pressure[] = [], w = coPower(S, co);
  if (w >= 1) L.push({ t: `Its weight (${Math.round(w)}): lawyers, and friends at court`, v: Math.min(0.4, w / 400) });
  if (S.co[co].op < 25) L.push({ t: `It distrusts you (opinion ${Math.round(S.co[co].op)})`, v: 0.2 });
  const rv = REVENUE_AVOID * progE(S, 'revenue');
  if (rv >= 0.005) L.push({ t: 'Your revenue service', v: -rv });
  return L;
}
export const avoided = (S: G, co: CoId) => clamp(sumP(avoidPress(S, co)), 0, 0.8);

/** Which part of a company's income comes from holding an industry's charter. */
const earnsFrom = (k: IndKey) => (k === 'lanes' ? 'tolls' : k);
/** Live colonies founded by a company. */
export const townsOf = (S: G, co: CoId) => live(S).filter((c) => c.by === co);
/** What the holder of an industry's charter pays you for it, per year. */
export const charterPay = (S: G, E: Econ, k: IndKey) => { const ch = S.charters[k]; return ch ? E.ci[ch.co][earnsFrom(k)] * ch.share : 0; };

/** Trade, revenue, costs and company income at the current moment (per year). */
export function econ(S: G): Econ {
  // Trade runs between local systems only. W and O are indexed by position in `ids`; out, tv and lane keys by system id.
  const ids = localIds(S), n = ids.length, M = pirateBase(S), W: number[][] = [], O: (Owner | null)[][] = [];
  for (let i = 0; i < n; i++) {
    W.push([]); O.push([]);
    for (let j = 0; j < n; j++) {
      const a = sys(S, ids[i]), b = sys(S, ids[j]);
      if (i === j || a.k === 'haven' || b.k === 'haven') { W[i].push(Infinity); O[i].push(null); continue; }
      const d = dist(a, b), l = laneOf(S, a.id, b.id);
      let c = l ? (d / 400) * (1 + tollOf(S, l.o) / 50) : d / 100;
      if (Math.hypot((a.x + b.x) / 2 - M.x, (a.y + b.y) / 2 - M.y) < 260) c *= 1 + S.pir.str / 20; // pirate risk
      W[i].push(c); O[i].push(l ? l.o : null);
    }
  }
  const out = S.sys.map((s) => (s.k === 'foreign' ? 0 : outOf(s))), fr = freight(S), tv = Array(S.sys.length).fill(0) as number[], use: Record<string, number> = {}, lt: Record<string, number> = {};
  const toll = { state: 0, ind: 0, ...Object.fromEntries(COS.map((co) => [co, 0])) } as Record<Owner, number>;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const I = ids[i];
    if (!out[I]) continue;
    const { d, p } = dijk(W, i);
    for (let j = i + 1; j < n; j++) {
      const J = ids[j];
      if (!out[J] || !isFinite(d[j])) continue;
      const v = ((0.25 * out[I] * out[J]) / (d[j] ** 1.2 + 1)) * fr; // gravity model
      total += v; tv[I] += v; tv[J] += v;
      const seg: [number, number, number][] = [];
      let tot = 0;
      for (let k = j; p[k] >= 0; k = p[k]) { const L = dist(sys(S, ids[p[k]]), sys(S, ids[k])); tot += L; seg.push([p[k], k, L]); }
      for (const [a, b, L] of seg) {
        const o = O[a][b];
        if (!o) continue;
        const key = Math.min(ids[a], ids[b]) + '-' + Math.max(ids[a], ids[b]);
        use[key] = (use[key] || 0) + v;
        const tl = ((v * L) / tot) * tollOf(S, o) / 100;
        toll[o] += tl; lt[key] = (lt[key] || 0) + tl;
      }
    }
  }
  const rx = 1 + REVENUE_COLLECT * progE(S, 'revenue'); // the revenue service collects more of what is owed
  const rev = { customs: customs(S) * rx, core: out[0] * 1.2, duty: 0, head: 0, mono: 0, arms: 0, tolls: toll.state, ...Object.fromEntries(COS.map((co) => [`fees_${co}`, 0])), cotax: 0, outposts: 0, tribute: 0 } as Record<RevKey, number>;
  const rm: Record<number, number> = {}, sk: Record<number, number> = {}, rp: Econ['rp'] = {}, t = S.tariff / 100;
  for (const s of S.sys) {
    if (s.k === 'site') {
      if (s.dev) { rev.duty += (tv[s.id] / 2) * t * rx; if (S.ind.ships === 'state') rev.mono += (tv[s.id] / 2) * 0.12 * rx; }
      if (s.dev === 'state') rev.outposts += 12;
      continue;
    }
    if (s.k !== 'col' && s.k !== 'cap') continue;
    const half = tv[s.id] / 2;
    const du = half * t * coll(S, s, 'duty') * rx;
    const mo = S.ind.ships === 'state' ? half * 0.12 * coll(S, s, 'mono') * rx : 0;
    const ar = S.ind.arms === 'state' ? s.pop * 0.25 * coll(S, s, 'mono') * rx : 0;
    const hd = s.k === 'col' && s.imp.head ? s.pop * 1.2 * coll(S, s, 'head') * rx : 0;
    const f = skim(S, s), hx = hostile(S, 'mer') ? 0.85 : 1; // hostile Meridian runs contraband yards
    const tr = tribute(s);
    rev.duty += du * f; rev.mono += mo * f * hx; rev.arms += ar * f * hx; rev.head += hd * f; rev.tribute += tr;
    if (s.k === 'col') {
      rm[s.id] = (du + (mo + ar) * hx + hd) * f + tr; sk[s.id] = (du + (mo + ar) * hx + hd) * (1 - f);
      rp[s.id] = { duty: du * f, mono: mo * hx * f, arms: ar * hx * f, head: hd * f, tribute: tr };
    }
  }
  const pop = live(S).reduce((a, c) => a + c.pop, 0) + sys(S, 0).pop;
  const ci = {} as Record<CoId, CoIncome>, paid = {} as Record<CoId, number>, tax = {} as Record<CoId, number>;
  for (const co of COS) {
    const I = CO[co], has = (k: IndKey) => holder(S, k) === co;
    if (!present(S, co)) { ci[co] = { base: 0, ships: 0, arms: 0, tolls: 0, works: 0, colonies: 0, contracts: 0, abroad: 0 }; paid[co] = 0; continue; }
    ci[co] = {
      base: I.base[0] + total * I.base[1],
      ships: has('ships') ? total * I.shipsCut : 0,
      arms: has('arms') ? pop * 0.15 : 0,
      tolls: toll[co] + (has('lanes') ? RIVALS.reduce((a, id) => a + transit(S.neighbours[id]), 0) : 0),
      works: S.sys.filter((s) => s.dev === co).length * 10,
      colonies: townsOf(S, co).reduce((a, c) => a + outOf(c) * COMPANY_TOWN_CUT, 0),
      contracts: contractPay(S, co),
      abroad: abroadIncome(S, co),
    };
    // A charter holder pays you its share of what it earns from the chartered industry.
    paid[co] = chartersOf(S, co).reduce((a, k) => a + ci[co][earnsFrom(k)] * S.charters[k]!.share, 0);
  }
  for (const co of COS) {
    rev[`fees_${co}`] = paid[co];
    tax[co] = S.cotax && present(S, co) ? taxable({ ci, paid }, co) * (S.cotax / 100) * (1 - avoided(S, co)) : 0;
    rev.cotax += tax[co];
  }
  const nState = S.lanes.filter((l) => l.o === 'state' && l.keep !== false).length;
  const cost: Record<CostKey, number> = {
    fleet: S.fleet.ships.length * 5,
    campaign: S.war ? campaignCost(S) : 0,
    indemnity: S.day < S.flags.indemnityUntil ? 40 : 0,
    infrastructure: 2 * Math.max(0, live(S).length - 3) ** 1.5 + Math.max(0, total - 800) * 0.015,
    supply: atMaw(S) ? S.fleet.ships.length * 3 * fuelFactor(S).v : 0,
    lanes: nState ? 2 * nState ** 1.35 : 0,
    yards: S.ind.ships === 'state' ? total * 0.05 : 0,
    arsenal: S.ind.arms === 'state' ? 6 + pop * 0.06 : 0,
    interest: S.debt * rate(S),
    advance: S.adv * 1.3, // charged in one lump at year end
    programs: progCost(S),
    ostrevan: ostCost(S),
    bonds: bondCost(S),
    settlers: settlerCost(S),
    garrison: garrisonCost(S),
    depots: FUEL[S.fuel].upkeep,
  };
  const revT = Object.values(rev).reduce((a, b) => a + b, 0), costT = Object.values(cost).reduce((a, b) => a + b, 0);
  return { out, tv, total, use, lt, toll, rev, rm, rp, sk, ci, paid, tax, cost, revT, costT, net: revT - costT };
}

/** Prosperity from trade: a point of goodwill a year for every PROSPER_K of trade per unit of its output, up to PROSPER_MAX. */
export const PROSPER_K = 7, PROSPER_MAX = 1.5;
/** Loyalty to a founding company: a point of goodwill a year for every LOYALTY_K points of its opinion above 50. Merchant houses gain at most MERCH_MAX from Meridian charters. */
export const LOYALTY_K = 30, MERCH_MAX = 1.5;
/** Far from Hearth: beyond FAR_FROM, a colony feels the centre less, a point of goodwill a year for every FAR_K, up to FAR_MAX. */
export const FAR_FROM = 300, FAR_K = 400, FAR_MAX = 1;
export function farPress(S: G, c: Sys): Pressure | undefined {
  const d = dist(sys(S, 0), c);
  if (d <= FAR_FROM) return;
  return { t: 'Far from Hearth: the centre feels distant', v: -Math.min(FAR_MAX, (d - FAR_FROM) / FAR_K) };
}
/** Why a colony's goodwill is moving, per year. The UI shows this list verbatim. */
export function pressures(S: G, c: Sys, E?: Econ): Pressure[] {
  if (c.sec || c.unaligned) return [];
  const L: Pressure[] = [], m = (c.min ? 1.5 : 1) * (c.gov.trait === 'loyalist' ? 0.7 : 1);
  const push = (t: string, v: number) => { if (Math.abs(v) >= 0.05) L.push({ t, v }); };
  push('Settling back toward neutral', (50 - c.gw) * 0.1);
  if (imposed(S, c, 'duty') && !c.compact.duty) push(`Trade duties at ${S.tariff}%, outside the compact`, -(1 + S.tariff / 10) * m);
  for (const o of IMPOSABLE) if (imposed(S, c, o) && !c.compact[o]) push(`${OBL[o]}, outside the compact`, -OUTSIDE[o] * m);
  if (!c.compact.mono) {
    const ns = indCount(S, 'state'), nc = indCount(S, 'charter');
    if (ns + nc) push(`Monopolies never agreed to (${ns} state, ${nc} charter)`, -(ns + nc * 0.5) * m);
  }
  const wy = weariness(S);
  if (wy) push(wy.t, wy.v);
  if (FUEL[S.fuel].gw) push(FUEL[S.fuel].why, FUEL[S.fuel].gw);
  for (const p of rulePress(S, c)) push(p.t, p.v);
  if (S.regime.type === 'assembly') push('Its deputies sit in your assembly', 1);
  for (const p of peoplePress(S, c)) push(p.t, p.v);
  const cr = crowdPress(c);
  if (cr) push(cr.t, cr.v);
  if (COMMS[S.comms].gw) push(COMMS[S.comms].why, COMMS[S.comms].gw);
  for (const p of inflPress(S)) push(p.t, p.v);
  if (RUNGS[c.rung].gw) push(`${RUNGS[c.rung].why} (${RUNGS[c.rung].name.toLowerCase()})`, RUNGS[c.rung].gw);
  if (c.gov.patron) push(`Governor allied with ${CO[c.gov.patron].short}`, (S.co[c.gov.patron].op - 50) / 50);
  if (isCo(c.by)) {
    const co = c.by;
    push(`Loyalty to founding company (${CO[co].short})`, (S.co[co].op - 50) / LOYALTY_K);
    const ch = holder(S, 'colonies');
    if (ch && ch !== co) push('A rival holds the colonization charter', -1);
  }
  if (c.by === 'ind') push('Independent settler traditions', -1);
  if (c.gov.trait === 'mercantile') {
    if (S.tariff > 12) push('Merchant houses resent the tariff', -(S.tariff - 12) * 0.3);
    const nc = chartersOf(S, 'mer').length;
    if (nc) push('Merchant houses profit from Meridian charters', Math.min(MERCH_MAX, nc * 0.5));
  }
  if (c.id === CO.ost.home) {
    const n = chartersOf(S, 'ost').length;
    if (n) push('House Ostrevan prospers under your charters', n * 0.8);
  }
  if (S.day < S.flags.oppositionUntil && (c.id === CO.mer.home || c.by === 'mer')) push('Meridian funds the opposition', -2);
  if (c.id === CO.mer.home && S.co.mer.op < 25) push('Meridian money behind the opposition', -1.5);
  if (c.id === CO.ost.home && S.co.ost.op < 25) push('House Ostrevan backs the autonomists', -1.5);
  if (fleetAt(S) === c.id) {
    const anyImp = (['duty', 'head', 'levy', 'mono'] as Obl[]).some((o) => imposed(S, c, o) && !c.compact[o]);
    const maw = pirateBase(S);
    if (S.pir.str > 4 && dist(c, maw) < 450) push('The navy guards them', 1);
    else if (anyImp) push('A garrison enforcing unwelcome rules', -1);
  }
  if (E) { const o = E.out[c.id] || 1; push('Prosperity from trade', Math.min(PROSPER_MAX, E.tv[c.id] / o / PROSPER_K)); }
  const far = farPress(S, c);
  if (far) push(far.t, far.v);
  const age = agePress(S, c);
  if (age) push(age.t, age.v);
  const g = growth(c);
  if (g > 1) push(`Rising expectations (${g.toFixed(1)}× richer per head than at the start)`, -EXPECT_COL * Math.log(g));
  push('Colonial relief', 3 * progE(S, 'welfare'));
  if (c.min) push('The Office of Antari affairs', 3 * progE(S, 'antari'));
  const gr = runBy(S, 'grants').length;
  if (gr) push(`Grants from the centre to run ${gr} program${gr > 1 ? 's' : ''} itself`, Math.min(1.5, 0.5 * gr));
  return L;
}

/** The arms lobby: the company holding the arms charter likes a war (+2 opinion a year) and urges one on you. */
export const ARMS_WAR = 2;
/** War weariness: −1 goodwill a year in every colony, −0.5 more for each year of war and each defeat, up to −4. */
export const WEARY_BASE = 1, WEARY_YEAR = 0.5, WEARY_LOSS = 0.5, WEARY_MAX = 4;
export function weariness(S: G): Pressure | undefined {
  const w = S.war;
  if (!w) return;
  const yrs = Math.floor((S.day - w.since) / YEAR), v = Math.min(WEARY_MAX, WEARY_BASE + WEARY_YEAR * yrs + WEARY_LOSS * w.losses);
  return { t: `War weariness (${yrs ? `${yrs} year${yrs > 1 ? 's' : ''} of war` : 'war this year'}${w.losses ? `, ${w.losses} defeat${w.losses > 1 ? 's' : ''}` : ''})`, v: -v };
}
/** Neighbours go to war at 15 relations or less, with four warships and 60 cr; you are warned from 25. */

/**
 * A campaign costs 12 cr a year plus 4 per warship; 3 more per warship while the navy is in enemy space, beyond its
 * supply lines; all times what fuel costs (fuel.ts).
 */
export function campaignCost(S: G) {
  const n = S.fleet.ships.length, abroad = S.fleet.at >= 0 && S.sys[S.fleet.path.length ? S.fleet.path[S.fleet.path.length - 1] : S.fleet.at].k === 'foreign';
  return (12 + 4 * n + (abroad ? 3 * n : 0)) * fuelFactor(S).v;
}

/** Why a company's opinion of you is moving, per year. */
export function coPress(S: G, co: CoId): Pressure[] {
  const L: Pressure[] = [], push = (t: string, v: number) => { if (Math.abs(v) >= 0.05) L.push({ t, v }); };
  const I = CO[co];
  push('Settling back toward neutral', (50 - S.co[co].op) * I.settle);
  if (S.tariff > 12) push(`Tariffs at ${S.tariff}%`, -(S.tariff - 12) * 0.3 * I.care);
  if (S.cotax) push(`Profits tax at ${S.cotax}%`, -(S.cotax / 20) * I.care);
  const mine = chartersOf(S, co).length, ns = indCount(S, 'state');
  if (mine) push('Charters it holds', mine * 1.5);
  const R = rivals(co).filter((r) => chartersOf(S, r).length), theirs = R.reduce((a, r) => a + chartersOf(S, r).length, 0);
  if (theirs) push(`Charters you gave ${R.map((r) => CO[r].short).join(' and ')}`, -theirs * 0.75 * I.care);
  if (ns) push('State monopolies shutting it out', -ns * I.care);
  if (S.war && holder(S, 'arms') === co) push('War orders for its arms works', ARMS_WAR);
  if (S.fuel === 'company' && co === 'mer' && S.war && !BRANCHES.mer.where.includes(S.war.enemy)) push('Selling fuel to your campaign', 1);
  if (holder(S, 'lanes') === co) { const n = RIVALS.filter((id) => S.neighbours[id].lanes).length; if (n) push(`Foreign traders pay tolls on its lanes (${n} ${n === 1 ? 'empire' : 'empires'})`, 0.5 * n); }
  for (const p of abroadPress(S, co)) push(p.t, p.v);
  if (co === 'mer' && S.mint !== 'charter') push(S.mint === 'state' ? 'The state mint competes with its notes' : 'Private banks compete with it', S.mint === 'state' ? -0.5 : -1);
  if (co === 'mer' && S.debt > 0) push('You are a good client', 0.5);
  if (co === 'ost' && S.loans.length) push('You owe it money', 0.5);
  if (co === 'mer' && S.flags.council) push('Its seat on your council', 1);
  if (co === 'ost' && S.flags.precedence) push('Its ancient precedence is honoured', 1);
  if (co === 'ost') push('The Office of Antari affairs', progE(S, 'antari'));
  const run = runBy(S, co);
  if (run.length) push(`Programs it runs for you (${run.map((k) => PROG[k].name.toLowerCase()).join(', ')})`, run.length);
  const h = heavy(S, co);
  if (h > 0) push(`Grown used to its weight (${Math.round(coPower(S, co))})`, -EXPECT_CO * h * I.care);
  return L;
}
/** How many times richer per head a system is than when the game began. Population growth doesn't count. */
export const growth = (c: Sys) => (c.base > 0 ? c.prod / c.base : 1);
/** A heavy company expects more of you: opinion per year lost per 100 weight above 60. */
export function heavy(S: G, co: CoId) { return Math.max(0, coPower(S, co) - 60) / 100; }
export function sumP(L: Pressure[]) { return L.reduce((a, x) => a + x.v, 0); }

export const atMaw = (S: G) => S.sys[fleetAt(S)]?.k === 'haven';
export function pirateBase(S: G) {
  return S.pir.refuge != null && S.day < S.pir.until ? sys(S, S.pir.refuge) : S.sys.find(s => s.k === 'haven')!;
}
export function blockade(S: G) {
  if (!atMaw(S) || pirateBase(S).k !== 'haven' || !S.fleet.ships.length) return 0;
  return Math.min(1, fleetStr(S) / Math.max(1, S.pir.str)) * (S.fleet.stores > 0 ? 1 : 0.2);
}
export const raidsPerYear = (S: G) => S.pir.str < 2 ? 0 : 0.55 * (1 - 0.85 * blockade(S));
export function patrolReport(S: G) {
  const base = pirateBase(S);
  return `Raids from ${base.name} · ${raidsPerYear(S).toFixed(2)} a year · blockade ${Math.round(blockade(S) * 100)}% · stores ${S.fleet.stores} days${S.fleet.wear ? ` · ${YEAR - S.fleet.wear} unsupplied days until a ship is lost` : ''}.`;
}

/** The effective rate includes both patrols and the blockade. */
export function pirPress(S: G, E: Econ): Pressure[] {
  const ah = holder(S, 'arms');
  const L: Pressure[] = [
    { t: `Arms reaching them (${S.ind.arms === 'state' ? 'state arsenals' : S.ind.arms === 'open' ? 'open market' : CO[ah!].short + ' charter'})`, v: 0.3 * armsFactor(S) },
    { t: 'Feeding on the cluster\'s trade', v: E.total * 0.0006 },
    { t: 'Arms sold by a hostile Meridian', v: hostile(S, 'mer') ? 0.3 : 0 },
  ];
  if (FUEL[S.fuel].pirates) L.push({ t: S.fuel === 'open' ? 'Fuel they buy on the open market' : 'No fuel for them at state depots', v: FUEL[S.fuel].pirates });
  const k = progE(S, 'constabulary');
  if (k) L.push({ t: 'The Frontier constabulary', v: -0.6 * k * sumP(L) });
  const b = blockade(S);
  if (b) L.push({ t: 'Blockade of the Maw', v: -0.6 * b * sumP(L) });
  return L;
}

/** The interest rate on your debt, broken down (fractions per year). */
export function ratePress(S: G): Pressure[] {
  if (S.debt <= 0) return [];
  const L: Pressure[] = [{ t: 'Base rate', v: 0.06 }, { t: 'How much you owe against your revenue', v: (0.03 * S.debt) / Math.max(60, S.lastRev) }];
  if (S.co.mer.prem) L.push({ t: 'Penalty for refusing to repay', v: S.co.mer.prem });
  return L;
}

/** The dark lane between two systems, if the Hegemony left one there. */
export const darkOf = (S: G, a: number, b: number) => S.dark.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
/** What a lane costs to build: more the longer it is. Relighting a dark lane costs half. */
export const laneCost = (S: G, a: number, b: number) => Math.round((30 + dist(sys(S, a), sys(S, b)) / 6) * (darkOf(S, a, b) ? 0.5 : 1));
/** Open a lane. If it follows a dark lane, that lane is lit again. */
export function addLane(S: G, l: Omit<Lane, 'cond' | 'keep'>) {
  S.lanes.push({ ...l, cond: 100 });
  S.dark = S.dark.filter((d) => !((d.a === l.a && d.b === l.b) || (d.a === l.b && d.b === l.a)));
}

/** Fastest fleet route as a list of waypoints (excluding the start) and its length in days. */
export function fleetRoute(S: G, from: number, to: number) {
  // Through local systems, plus the two ends (a colony ship may be bound for another empire's empty claim).
  const ids = [...new Set([...localIds(S), from, to])], n = ids.length, W: number[][] = [];
  for (let i = 0; i < n; i++) {
    W.push([]);
    for (let j = 0; j < n; j++) {
      if (i === j) { W[i].push(Infinity); continue; }
      const d = dist(sys(S, ids[i]), sys(S, ids[j]));
      W[i].push((d / (laneOf(S, ids[i], ids[j]) ? FLEET_SPEED.lane : FLEET_SPEED.off)) * YEAR);
    }
  }
  const T = ids.indexOf(to), { d, p } = dijk(W, ids.indexOf(from)), path: number[] = [];
  for (let k = T; ids[k] !== from && k >= 0; k = p[k]) path.unshift(ids[k]);
  return { path, days: Math.ceil(d[T]) };
}
/** Days for the fleet to reach a system from where it is now. */
export function fleetEta(S: G, to: number): number {
  const F = S.fleet;
  if (!F.path.length) return fleetRoute(S, F.at, to).days;
  const next = F.path[0], r = fleetRoute(S, next, to), d = dist(F, sys(S, next));
  return Math.ceil((d / (laneOf(S, F.at, next) ? FLEET_SPEED.lane : FLEET_SPEED.off)) * YEAR + (next === to ? 0 : r.days));
}

export function gdp(S: G) {
  return outOf(sys(S, 0)) + live(S).reduce((a, c) => a + outOf(c), 0) + S.sys.filter((s) => s.k === 'site' && s.dev).length * 10;
}
/** Your standing (the score), broken down. */
export function standing(S: G): Pressure[] {
  const lv = live(S), sec = cols(S).length - lv.length, avg = lv.reduce((a, c) => a + c.gw, 0) / Math.max(1, lv.length), d = totalDebt(S);
  const L: Pressure[] = [{ t: `Cluster output ${Math.round(gdp(S))}, counted twice`, v: gdp(S) * 2 }, { t: `Average goodwill ${Math.round(avg)}, counted three times`, v: avg * 3 }];
  if (d >= 1) L.push({ t: `Debt ${Math.round(d)} cr, a point for every 4 cr`, v: -d / 4 });
  if (sec) L.push({ t: `${sec} colon${sec > 1 ? 'ies' : 'y'} lost, 60 each`, v: -sec * 60 });
  return L;
}
export function score(S: G) {
  const lv = live(S), avg = lv.reduce((a, c) => a + c.gw, 0) / Math.max(1, lv.length);
  return { score: Math.round(sumP(standing(S))), gdp: Math.round(gdp(S)), avg: Math.round(avg), debt: Math.round(totalDebt(S)), held: lv.length };
}
export type { IndKey };
