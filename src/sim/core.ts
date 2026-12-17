// Shared helpers and the economic model. Everything here reads state; the
// only writers are note/emit/led/merOp, which make small bookkeeping changes.
import { FLEET_SPEED, YEAR } from './data';
import type { CostKey, Econ, EventType, GameState as G, IndKey, Mode, Obl, Owner, Pressure, RevKey, Sys, Tone } from './types';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const sys = (S: G, i: number): Sys => S.sys[i];
export const cols = (S: G) => S.sys.filter((s) => s.k === 'col');
export const live = (S: G) => cols(S).filter((c) => !c.sec);
export const avail = (S: G) => S.budget - S.spent;
export const yearOf = (S: G) => Math.floor(S.day / YEAR) + 1;
export const dayOfYear = (S: G) => S.day % YEAR;
export const eff = (S: G) => 1 / (1 + S.reserve / 300);
export const lev = (S: G) => S.debt / Math.max(60, S.lastRev);
export const rateAt = (S: G, d: number) => (d > 0 ? 0.06 + (0.03 * d) / Math.max(60, S.lastRev) + S.mer.prem : 0);
export const rate = (S: G) => rateAt(S, S.debt);
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const laneOf = (S: G, a: number, b: number) => S.lanes.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
export const tollOf = (S: G, o: Owner) => (o === 'state' ? S.toll : o === 'mer' ? S.mer.toll : 5);
export const fleetAt = (S: G) => (S.fleet.path.length ? -1 : S.fleet.at);
export const indCount = (S: G, m: Mode) => (Object.values(S.ind) as Mode[]).filter((x) => x === m).length;
export const hostile = (S: G) => S.mer.op < 20;
export const panicking = (S: G) => S.day < S.mer.panicUntil;
export const freight = (S: G) => ({ state: 0.75, charter: 0.95, open: 1.15 })[S.ind.ships] * (panicking(S) ? 0.85 : 1);
export const innov = (S: G) => ({ state: 0.6, charter: 1, open: 1.35 })[S.ind.ships];
export const armsFactor = (S: G) => ({ state: 1, charter: 1.1, open: 1.5 })[S.ind.arms];

export function note(S: G, t: string, k: Tone = 'info') {
  S.log.unshift({ day: S.day, t, k });
  if (S.log.length > 200) S.log.length = 200;
}
export function emit(S: G, type: EventType, t: string) {
  S.events.push({ type, t });
}
/** A remembered event that changes a colony's goodwill once. */
export function led(S: G, c: Sys, t: string, v: number) {
  c.gw = clamp(c.gw + v, 0, 100);
  c.ledger.unshift({ day: S.day, t, v });
  if (c.ledger.length > 12) c.ledger.length = 12;
}
export const merOp = (S: G, v: number) => { S.mer.op = clamp(S.mer.op + v, 0, 100); };

/** Share of an obligation actually collected at a colony. */
export function coll(S: G, c: Sys, o: Obl): number {
  if (c.k !== 'col') return 1;
  if (c.sec) return 0;
  if (o === 'duty' && c.free) return 0;
  if (c.compact[o]) return 1;
  const here = fleetAt(S) === c.id;
  let v = here ? 0.9 : 0.5;
  if (c.gov.trait === 'autonomist' && !here) v *= 0.6; // obeys but does not comply
  return v;
}
export const skim = (c: Sys) => (c.k === 'col' && c.gov.trait === 'corrupt' ? 0.75 : 1);
export function imposed(S: G, c: Sys, o: Obl): boolean {
  if (o === 'duty') return S.tariff > 0 && !c.free;
  if (o === 'mono') return indCount(S, 'open') < 3;
  return c.imp[o];
}
export const levyStr = (S: G) => live(S).reduce((a, c) => a + (c.imp.levy ? c.pop * 0.05 * coll(S, c, 'levy') : 0), 0);
export const hullStr = (S: G) => S.fleet.ships.reduce((a, b) => a + b, 0);
export const mercStr = (S: G) => (S.day < S.mercs.until ? S.mercs.str : 0);
export const fleetStr = (S: G) => hullStr(S) + levyStr(S) + mercStr(S);
export const militia = (S: G, c: Sys) => (S.ind.arms === 'open' ? c.pop * 0.1 : S.ind.arms === 'charter' ? c.pop * 0.04 : 0);
export function outOf(s: Sys): number {
  if (s.k === 'cap') return s.pop * s.prod;
  if (s.k === 'col') return s.pop * s.prod * (1 - s.raided);
  if (s.k === 'site') return s.dev ? 10 * (1 - s.raided) : 0;
  return 0;
}
export const merPower = (S: G) =>
  indCount(S, 'charter') * 25 + Math.max(0, S.mer.cash) / 10 +
  S.lanes.filter((l) => l.o === 'mer').length * 4 + S.sys.filter((s) => s.dev === 'mer').length * 6;
const GRANT_TEXT = 'Received a grant from the centre';
export const grantText = GRANT_TEXT;
/** Repeated grants within 90 days have less effect. */
export const grantVal = (S: G, c: Sys) => Math.round(10 * 0.55 ** c.ledger.filter((e) => e.day > S.day - 90 && e.t === GRANT_TEXT).length);
export const negChance = (S: G, c: Sys) =>
  clamp((c.gw - 30) / 50 + c.ledger.filter((e) => e.day > S.day - 3 * YEAR).reduce((a, e) => a + Math.sign(e.v), 0) * 0.04, 0.05, 0.9);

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

/** Trade, revenue, costs and Meridian income at the current moment (per year). */
export function econ(S: G): Econ {
  const n = S.sys.length, M = S.sys.find((s) => s.k === 'haven')!, W: number[][] = [], O: (Owner | null)[][] = [];
  for (let i = 0; i < n; i++) {
    W.push([]); O.push([]);
    for (let j = 0; j < n; j++) {
      const a = sys(S, i), b = sys(S, j);
      if (i === j || a.k === 'haven' || b.k === 'haven') { W[i].push(Infinity); O[i].push(null); continue; }
      const d = dist(a, b), l = laneOf(S, i, j);
      let c = l ? (d / 400) * (1 + tollOf(S, l.o) / 50) : d / 100;
      if (Math.hypot((a.x + b.x) / 2 - M.x, (a.y + b.y) / 2 - M.y) < 260) c *= 1 + S.pir.str / 20; // pirate risk
      W[i].push(c); O[i].push(l ? l.o : null);
    }
  }
  const out = S.sys.map(outOf), fr = freight(S), tv = Array(n).fill(0) as number[], use: Record<string, number> = {};
  const toll: Record<Owner, number> = { state: 0, mer: 0, ind: 0 };
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (!out[i]) continue;
    const { d, p } = dijk(W, i);
    for (let j = i + 1; j < n; j++) {
      if (!out[j] || !isFinite(d[j])) continue;
      const v = ((0.25 * out[i] * out[j]) / (d[j] ** 1.2 + 1)) * fr; // gravity model
      total += v; tv[i] += v; tv[j] += v;
      const seg: [number, number, number][] = [];
      let tot = 0;
      for (let k = j; p[k] >= 0; k = p[k]) { const L = dist(sys(S, p[k]), sys(S, k)); tot += L; seg.push([p[k], k, L]); }
      for (const [a, b, L] of seg) {
        const o = O[a][b];
        if (!o) continue;
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        use[key] = (use[key] || 0) + v;
        toll[o] += ((v * L) / tot) * tollOf(S, o) / 100;
      }
    }
  }
  const rev: Record<RevKey, number> = { core: out[0] * 1.2, duty: 0, head: 0, mono: 0, arms: 0, tolls: toll.state, fees: 0, outposts: 0 };
  const rm: Record<number, number> = {}, sk: Record<number, number> = {}, t = S.tariff / 100;
  for (const s of S.sys) {
    if (s.k === 'site') {
      if (s.dev) { rev.duty += (tv[s.id] / 2) * t; if (S.ind.ships === 'state') rev.mono += (tv[s.id] / 2) * 0.12; }
      if (s.dev === 'state') rev.outposts += 12;
      continue;
    }
    if (s.k !== 'col' && s.k !== 'cap') continue;
    const half = tv[s.id] / 2;
    const du = half * t * coll(S, s, 'duty');
    const mo = S.ind.ships === 'state' ? half * 0.12 * coll(S, s, 'mono') : 0;
    const ar = S.ind.arms === 'state' ? s.pop * 0.25 * coll(S, s, 'mono') : 0;
    const hd = s.k === 'col' && s.imp.head ? s.pop * 1.2 * coll(S, s, 'head') : 0;
    const f = skim(s), hx = hostile(S) ? 0.85 : 1; // hostile Meridian runs contraband yards
    rev.duty += du * f; rev.mono += mo * f * hx; rev.arms += ar * f * hx; rev.head += hd * f;
    if (s.k === 'col') { rm[s.id] = (du + (mo + ar) * hx + hd) * f; sk[s.id] = (du + (mo + ar) * hx + hd) * (1 - f); }
  }
  const pop = live(S).reduce((a, c) => a + c.pop, 0) + sys(S, 0).pop;
  const mi = {
    base: 8 + total * 0.03,
    ships: S.ind.ships === 'charter' ? total * 0.1 : 0,
    arms: S.ind.arms === 'charter' ? pop * 0.15 : 0,
    tolls: toll.mer,
    works: S.sys.filter((s) => s.dev === 'mer').length * 10,
  };
  rev.fees = (mi.ships + mi.arms + (S.ind.lanes === 'charter' ? mi.tolls : 0)) * 0.25;
  const nState = S.lanes.filter((l) => l.o === 'state').length;
  const cost: Record<CostKey, number> = {
    fleet: S.fleet.ships.length * 5,
    lanes: nState ? 2 * nState ** 1.35 : 0,
    yards: S.ind.ships === 'state' ? total * 0.05 : 0,
    arsenal: S.ind.arms === 'state' ? 6 + pop * 0.06 : 0,
    interest: S.debt * rate(S),
    advance: S.adv * 1.3, // charged in one lump at year end
  };
  const revT = Object.values(rev).reduce((a, b) => a + b, 0), costT = Object.values(cost).reduce((a, b) => a + b, 0);
  return { out, tv, total, use, toll, rev, rm, sk, mi, cost, revT, costT, net: revT - costT };
}

/** Why a colony's goodwill is moving, per year. The UI shows this list verbatim. */
export function pressures(S: G, c: Sys, E?: Econ): Pressure[] {
  if (c.sec) return [];
  const L: Pressure[] = [], m = (c.min ? 1.5 : 1) * (c.gov.trait === 'loyalist' ? 0.7 : 1);
  const push = (t: string, v: number) => { if (Math.abs(v) >= 0.05) L.push({ t, v }); };
  push('Settling back toward neutral', (50 - c.gw) * 0.1);
  if (imposed(S, c, 'duty') && !c.compact.duty) push(`Trade duties at ${S.tariff}%, outside the compact`, -(1 + S.tariff / 10) * m);
  for (const o of ['head', 'levy'] as const) if (c.imp[o] && !c.compact[o]) push(`${o === 'head' ? 'Head tax' : 'Military levy'}, outside the compact`, -3 * m);
  if (!c.compact.mono) {
    const ns = indCount(S, 'state'), nc = indCount(S, 'charter');
    if (ns + nc) push(`Monopolies never agreed to (${ns} state, ${nc} charter)`, -(ns + nc * 0.5) * m);
  }
  if (c.gov.trait === 'mercantile') {
    if (S.tariff > 12) push('Merchant houses resent the tariff', -(S.tariff - 12) * 0.3);
    const nc = indCount(S, 'charter');
    if (nc) push('Merchant houses profit from Meridian charters', nc * 0.8);
  }
  if (c.id === 2 && S.mer.op < 25) push('Meridian money behind the opposition', -1.5);
  if (fleetAt(S) === c.id) {
    const anyImp = (['duty', 'head', 'levy', 'mono'] as Obl[]).some((o) => imposed(S, c, o) && !c.compact[o]);
    const maw = S.sys.find((s) => s.k === 'haven')!;
    if (S.pir.str > 4 && dist(c, maw) < 450) push('The navy guards them', 1);
    else if (anyImp) push('A garrison enforcing unwelcome rules', -1);
  }
  if (E) { const o = E.out[c.id] || 1; push('Prosperity from trade', Math.min(2, E.tv[c.id] / o / 5)); }
  return L;
}

/** Why Meridian's opinion of you is moving, per year. */
export function merPress(S: G): Pressure[] {
  const L: Pressure[] = [], push = (t: string, v: number) => { if (Math.abs(v) >= 0.05) L.push({ t, v }); };
  push('Settling back toward neutral', (50 - S.mer.op) * 0.1);
  if (S.tariff > 12) push(`Tariffs at ${S.tariff}%`, -(S.tariff - 12) * 0.3);
  const nc = indCount(S, 'charter'), ns = indCount(S, 'state');
  if (nc) push('Charters it holds', nc * 1.5);
  if (ns) push('State monopolies shutting it out', -ns);
  if (S.debt > 0) push('You are a good client', 0.5);
  if (S.flags.council) push('Its seat on your council', 1);
  return L;
}
export const sumP = (L: Pressure[]) => L.reduce((a, x) => a + x.v, 0);

/** Shortest distances using lanes only, for every pair. */
export function laneDist(S: G): number[][] {
  const n = S.sys.length, W: number[][] = [];
  for (let i = 0; i < n; i++) { W.push([]); for (let j = 0; j < n; j++) W[i].push(i !== j && laneOf(S, i, j) ? dist(sys(S, i), sys(S, j)) : Infinity); }
  return W.map((_, i) => dijk(W, i).d);
}
export const laneCost = (S: G, a: number, b: number) => Math.round(30 + dist(sys(S, a), sys(S, b)) / 6);

/** The lane an AI builder would open next, or null. Skips lanes that merely shortcut an existing route. */
export function bestLane(S: G, who: 'mer' | 'ind', E: Econ) {
  let best: { a: number; b: number; sc: number; cost: number } | null = null;
  const LD = laneDist(S);
  for (let i = 0; i < S.sys.length; i++) for (let j = i + 1; j < S.sys.length; j++) {
    const a = sys(S, i), b = sys(S, j);
    if (a.k === 'haven' || b.k === 'haven' || laneOf(S, i, j)) continue;
    const d = dist(a, b);
    if (d > 400 || LD[i][j] < 1.6 * d) continue;
    let sc: number;
    if (who === 'ind') {
      if (!['cap', 'col'].includes(a.k) || !['cap', 'col'].includes(b.k)) continue;
      sc = (E.out[i] * E.out[j]) / d;
    } else {
      sc = ((E.out[i] + 8) * (E.out[j] + 8)) / d + ((a.k === 'site' && !a.dev) || (b.k === 'site' && !b.dev) ? 25 : 0) + (i === 2 || j === 2 ? 5 : 0);
      if (a.k === 'site' && b.k === 'site') sc -= 20;
    }
    if (!best || sc > best.sc) best = { a: i, b: j, sc, cost: laneCost(S, i, j) };
  }
  return best;
}

/** Fastest fleet route as a list of waypoints (excluding the start) and its length in days. */
export function fleetRoute(S: G, from: number, to: number) {
  const n = S.sys.length, W: number[][] = [];
  for (let i = 0; i < n; i++) {
    W.push([]);
    for (let j = 0; j < n; j++) {
      if (i === j) { W[i].push(Infinity); continue; }
      const d = dist(sys(S, i), sys(S, j));
      W[i].push((d / (laneOf(S, i, j) ? FLEET_SPEED.lane : FLEET_SPEED.off)) * YEAR);
    }
  }
  const { d, p } = dijk(W, from), path: number[] = [];
  for (let k = to; k !== from && k >= 0; k = p[k]) path.unshift(k);
  return { path, days: Math.ceil(d[to]) };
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
export function score(S: G) {
  const lv = live(S), sec = cols(S).length - lv.length, avg = lv.reduce((a, c) => a + c.gw, 0) / Math.max(1, lv.length);
  return { score: Math.round(gdp(S) * 2 + avg * 3 - S.debt / 4 - sec * 60), gdp: Math.round(gdp(S)), avg: Math.round(avg), debt: Math.round(S.debt), held: lv.length };
}
export type { IndKey };
