// Rendering: pure functions from (game state, UI state) to HTML/SVG strings.
// No game rules live here; anything the player can learn comes from src/sim.
import {
  AUTH_COST, AUTH_MAX, CHARTER_YEARS, PROG, PROGS, PROG_ABOLISH, PROG_CREEP, PROG_FUND_MAX, PROG_RAMP, PROG_OVER, abolishCost, fundingAt, progE, progMaturity, progMult, progOver, deliverers, deliverBlock, deliverCost, deliveryEff, reviewBlock, REVIEW_AUTH, CO, COS, authPress, IND, IND_INFO, LOCK_YEARS, MODE_LABEL, changeCost, OBL, OBL_DESC, TRAIT, YEAR, armsTerms, assaultOdds, avail, bid, charterPay,
  score, forces, invadeBlock, defenders, GARRISON_COST, warRisk, demandText, peaceBlock, tariffCap, escortBlock, escortStr, ESCORT_COST, declarationBlock, frontier, ambition, constituency, creditFrozen, chartersOf, coPower, coPress, cols, dayOfYear, budgetLeft, OVERFLOW, OVERFLOWS, fleetAt, fleetEta, fleetStr, grantLabel, grantVal, holder, hostile, hullStr, imposed, lev,
  levyStr, mercStr, militia, negChance, pirPress, pirateBase, patrolReport, pressures, rate, restoreOdds, sumP, sys, yearOf, PETITIONS,
  FOUNDER, COLONISTS, colonyCost, COLONY_SUPPORT, COLONY_SUPPORT_YEARS, voyage, BOND_BLOCK, BOND_YEARS, OST_LOAN, OST_YEARS, bondCost, bondRate, bondRoom, creditPress, debtService, instalment, ostCost, ostRate, ostRefusal, totalDebt,
  EMPIRES, HOME, REALM, midName, REALM_LANES, DARK_LANES, REGION_BOX, realmWorld, emptyClaims, foreignColonies, foreignWorld, currentWorld, canTrade, tradeIncome, dispatchCost, outlook, relPress, POLICY, others, tie, borders, foreignTariff, tariffOnYou, BRANCHES, abroadIncome, tradesIn, canNap, canOpenLanes, transit, LANES_AT, NAP_AT, NAP_COST,
  COMMS, COMMS_LIST, COMMS_COST, COMMS_LOCK, commsBlock, FUEL, FUEL_LIST, FUEL_COST, FUEL_LOCK, fuelBlock,
  MINT, MINT_LIST, MINT_COST, MINT_LOCK, PRINT_STEP, PRINT_MAX, INFL_PER_CR, mintBlock, printBlock, printed,
  OBLS, IMPOSABLE, EMIG, EMIGS, EMIG_COST, EMIG_LOCK, emigBlock,
  WORLDS, thrives, SETTLERS, SETTLERS_LIST, settlersBlock, type Settlers, RUNGS, INTEGRATE_COST, appointsGov, art, integrateBlock, looser, mayImpose, tighter,
  BLOCS, GOV_TYPES, REFORM_COST, age, blocPress, reformBlock, reignYears, askNow, askText, demandOf, met,
  claimBlock, claimProd, isClaim, nearestHeld, CLAIM_ANGER, REACH,
  groupName, groupSize, mood, local, upkeep, laneKey, laneTolls, relightBlock, yearsLeft, RELIGHT_COST, DARK_LANES as TRUNK_LANES,
  cargoCost, gateBlock, gateBound, nearestGate, trunkWakes, shipPos, GATE_COST, GATE_OUTFIT, KIT_COST, KIT_POP, KIT_SUPPORT_YEARS, OWNER_NAME, fleetRoute,
  type ProgKey, type CoId, type EmpId, type Econ, type EventType, type GameState, type Imposable, type IndKey, type Obl, type Pressure, type RealmWorld, type Sys,
  active, present, ARRIVAL, TENDER_RIVAL, charterWorth, COTAX_MAX, COTAX_FREE, avoided,
} from '../sim';
import { nextHint } from './guide';
import { seals } from './insignia';
import { lk } from './tips';

export type Tab = 'pet' | 'pol' | 'sys' | 'log' | 'ledger' | 'guide';
export interface Attn { pets: number[]; sys: number[]; year: boolean; flash: number | null }
export interface UI {
  open?: boolean;
  paper?: string;
  layer?: 'realm' | 'trade' | 'navy';
  voice?: 'hearth' | CoId | 'local';
  tab: Tab; sel: number;
  cargo: { kit: boolean; gate: boolean; who?: Settlers }; // what the next colony ship carries: who settles, and what else
  bids: IndKey | null; // the industry whose charter bids are open in the policy panel
  hideOver: boolean; ask: boolean; paused: boolean; speed: number;
  auto: Record<EventType, boolean> & { quietCharters?: boolean };
  seen: string[]; hints: boolean; // first-game hints already dismissed, and whether to show them
  autoLock: boolean; // tooltips lock by themselves after a second (for mice without a wheel button)
  attn: Attn; // what paused the game, glowing until you resume
  scrollTo: string | null; // a card in the panel to scroll to after the next render ('top' for the top)
  view: { x: number; y: number; w: number }; // the part of the region the map shows (map units; height is w × MAP_ASPECT)
}
export const MAP_ASPECT = 0.65;
/** The map's view of your own realm, where the game opens. */
export const HOME_VIEW = { x: 0, y: 0, w: 1000 };

const r0 = Math.round, r1 = (v: number) => Math.round(v * 10) / 10, pct = (v: number) => Math.round(v * 100);
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Millions of people: tenths for a small world, whole millions for a big one. */
const mil = (v: number) => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v));
const sg = (v: number) => (v < 0 ? '−' : '+') + Math.abs(r1(v));
const art2 = (w: string) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;
const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
const rows = (L: Pressure[]) => L.map((x) => `<div class="row"><span>${esc(x.t)}</span><span class="${x.v >= 0 ? 'pos' : 'neg'}">${sg(x.v)}/yr</span></div>`).join('');
const rowsF = (L: Pressure[], f: (v: number) => string) => L.map((x) => `<div class="row"><span>${esc(x.t)}</span><span>${f(x.v)}</span></div>`).join('');
const dis = (b: boolean) => (b ? ' disabled' : '');

const COLC: Record<number, [string, string]> = {
  1: ['#d6edb9', '#5c8a43'], 2: ['#d2e8f7', '#4a7aa1'], 3: ['#f2d6ec', '#93598a'], 4: ['#f4dfc6', '#a3744a'], 10: ['#cdeef0', '#3f8c94'], 11: ['#efe9c2', '#8f8a46'], 12: ['#e3e3ea', '#6d6f86'],
  13: ['#cfe6f5', '#3d6f99'], 14: ['#e2f0c4', '#6c8f3a'], 15: ['#f3d2c4', '#a0573f'], 16: ['#efe0c8', '#8f7046'], 17: ['#dcebc8', '#62804a'], 18: ['#d8dde8', '#5d6a86'], 19: ['#e8d8f0', '#7b5a96'],
};
const colc = (id: number) => COLC[id] ?? COLC[1 + (id % 4)];

export function layers(ui: UI) {
  return Object.entries({realm: 'Jurisdiction', trade: 'Commerce', navy: 'Defence'}).map(([key,label]) =>
    `<button data-a="layer" data-layer="${key}" aria-pressed="${(ui.layer ?? 'realm') === key}">${label}</button>`).join('');
}
const B = REGION_BOX;
const STARS = (() => { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 2380 }, (_, i) => [i < 800 ? r() * 1000 : B.x + r() * B.w, i < 800 ? r() * 650 : B.y + r() * B.h, r() ** 3 * 1.3 + 0.35, r() * 0.56 + 0.18]); })();
const grad = (id: string, a: string, b: string) => `<radialGradient id="${id}" cx=".35" cy=".32" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const rad = (s: Sys) => (s.k === 'cap' ? 21 : s.k === 'col' ? Math.min(19, 9 + s.pop / 3) : s.k === 'site' ? 9 : s.k === 'wild' ? 8 : 17);

/* ---------- header ---------- */
export function clock(S: GameState, ui: UI) {
  const d = dayOfYear(S);
  return `<div class="date${ui.attn.year ? ' attn' : ''}"><b>Year ${Math.min(yearOf(S), S.years)}</b> <small title="Budget renews in ${YEAR - d} days">Day ${d} / ${YEAR}</small><div class="yearbar"><i style="width:${(d / YEAR) * 100}%"></i></div></div>
  <button class="play" data-a="pause"${dis(!!S.over)}>${S.over ? 'Ended' : ui.paused ? 'Resume' : 'Pause'}</button>
  <div class="speeds" role="group" aria-label="Speed">${[1, 2, 4].map((s) => `<button data-a="speed" data-s="${s}" aria-pressed="${ui.speed === s}">${s}×</button>`).join('')}</div>`;
}
export function stats(S: GameState) {
  const st = (f: string, tip: string, l: string, v: string | number, sm: string) => `<button class="st" data-a="tab" data-t="pol" data-f="${f}" data-tip="${tip}" aria-label="${l} ${v} ${sm}"><span>${l}</span><b class="n">${v}</b></button>`;
  return st('books', 'budget', 'Budget left', r0(budgetLeft(S)), `of ${S.budget} cr`) + st('treasury', 'reserve', 'Reserve', r0(S.reserve), 'spend it any time')
    + st('treasury', 'debt', 'Debt', r0(totalDebt(S)), totalDebt(S) ? `${r0(debtService(S))} cr a year` : 'none') + st('auth', 'auth', 'Authority', S.auth, `of ${AUTH_MAX}`)
    + `<div class="st" data-tip="standing" tabindex="0" aria-label="Standing ${score(S).score} ${sinceLast(S)}"><span>Standing</span><b class="n">${score(S).score}</b></div>`;
}
/** How standing moved since the end of last year. */
function sinceLast(S: GameState) {
  const h = S.hist[S.hist.length - 1];
  return h == null ? 'your score' : `${sg(score(S).score - h)} this year`;
}
/** A line of standing, year by year, ending with today. */
export function spark(S: GameState, w = 300, h = 60) {
  const v = [...S.hist, score(S).score];
  if (v.length < 2) return '';
  const lo = Math.min(0, ...v), hi = Math.max(...v, 1), x = (i: number) => (i / (v.length - 1)) * w, y = (n: number) => h - ((n - lo) / (hi - lo)) * h;
  return `<svg class="spark" viewBox="-2 -4 ${w + 4} ${h + 8}" width="${w}" height="${h}" role="img" aria-label="Standing year by year"><polyline points="${v.map((n, i) => `${x(i).toFixed(1)},${y(n).toFixed(1)}`).join(' ')}" fill="none" stroke="#f1e6cc" stroke-width="2"/>${lo < 0 ? `<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="#ffffff33" stroke-dasharray="3 4"/>` : ''}</svg>`;
}

/* ---------- map ---------- */
/** How much bigger to draw symbols and labels as you zoom out, so they stay readable. */
export const glyphScale = (ui: UI) => (ui.view.w / 1000) ** 0.7;
/** Zoomed out this far, labels under names give way to the names of empires. */
const FAR = 1.8;
/** Any world on the map: one of yours (or unsettled), or a world of another realm. */
export const world = (S: GameState, id: number): Sys | RealmWorld | undefined => local(S, id) ? S.sys[id] : foreignWorld(S, id);
const darkLine = (a: { x: number; y: number }, b: { x: number; y: number }, s: number) =>
  `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#c9b98f" stroke-opacity=".6" stroke-width="${(2.2 * s).toFixed(1)}" stroke-dasharray="${(7 * s).toFixed(1)} ${(7 * s).toFixed(1)}"/>`;
const realmRad = (r: RealmWorld) => (r.cap ? 13 : r.pop ? Math.min(11, 5 + r.pop / 2) : 6);
const empName = (e: EmpId, s: number) => { const [x, y] = EMPIRES[e].label; return `<text class="emp" x="${x}" y="${y}" text-anchor="middle" style="fill:${EMPIRES[e].color};font-size:${(20 * s).toFixed(0)}px">${esc(EMPIRES[e].name.toUpperCase())}</text>`; };

/**
 * Background layer with the stars and foreign realms, also updated after annual investment.
 * Kept apart from map() so it isn't rebuilt every frame.
 */
export function mapBg(S: GameState, ui: UI) {
  const s = glyphScale(ui), far = ui.view.w / 1000 >= FAR, W: string[] = [];
  W.push(`<defs>${grad('gcap', '#fff8e6', '#b59f73')}${S.sys.map((x) => grad('g' + x.id, ...colc(x.id))).join('')}${grad('gsite', '#c3ccd3', '#59636b')}
  <radialGradient id="neb"><stop offset="0" stop-color="#9771a2" stop-opacity=".38"/><stop offset="1" stop-color="#9771a2" stop-opacity="0"/></radialGradient>
  <radialGradient id="neb2"><stop offset="0" stop-color="#b05d52" stop-opacity=".34"/><stop offset="1" stop-color="#b05d52" stop-opacity="0"/></radialGradient></defs>`);
  W.push('<ellipse cx="300" cy="300" rx="380" ry="220" fill="url(#neb)"/><ellipse cx="880" cy="560" rx="260" ry="170" fill="url(#neb2)"/>'
    + '<ellipse cx="-700" cy="-300" rx="700" ry="420" fill="url(#neb)" opacity=".7"/><ellipse cx="1700" cy="1000" rx="650" ry="380" fill="url(#neb)" opacity=".6"/><ellipse cx="1600" cy="-500" rx="600" ry="300" fill="url(#neb2)" opacity=".6"/>');
  const hearth = S.sys[0];
  if (!far) W.push([90,180,270,360,450,540].map(r =>
    `<circle cx="${hearth.x}" cy="${hearth.y}" r="${r}" fill="none" stroke="#ffe0bf17"/>`).join(''));
  W.push(STARS.map((t) => `<circle cx="${t[0].toFixed(0)}" cy="${t[1].toFixed(0)}" r="${(t[2] * Math.sqrt(s)).toFixed(2)}" fill="#fff" opacity="${t[3].toFixed(2)}"/>`).join(''));
  const others = (Object.keys(EMPIRES) as EmpId[]).filter((e) => e !== HOME);
  for (const e of others) W.push(`<g fill="${EMPIRES[e].color}" opacity=".075">${foreignColonies(S, e).map((r) => `<circle cx="${r.x}" cy="${r.y}" r="175"/>`).join('')}</g>`);
  for (const [i, j] of DARK_LANES) {
    if (local(S, i) && local(S, j)) continue; // dark lanes in your realm are drawn live, in map()
    const a = world(S, i)!, b = world(S, j)!;
    W.push(darkLine(a, b, s));
  }
  for (const l of REALM_LANES) {
    const a = realmWorld(l.a)!, b = realmWorld(l.b)!;
    W.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${EMPIRES[l.emp].color}" stroke-opacity=".45" stroke-width="${(2 * s).toFixed(1)}" stroke-linecap="round"/>`);
  }
  if (far) for (const e of others) W.push(empName(e, s));
  for (const initial of REALM) {
    if (local(S, initial.id)) continue; // a claim you settled is drawn as your own, in map()
    const r = currentWorld(S, initial);
    const rr = realmRad(r), c = r.emp ? EMPIRES[r.emp].color : '#9eabb3';
    const g = !r.pop ? `<circle r="${rr}" fill="#ffffff08" stroke="${c}" stroke-opacity=".6" stroke-width="1.5" stroke-dasharray="3 4"/>`
      : `<circle r="${rr}" fill="${c}" fill-opacity="${r.emp ? 0.55 : 0.25}" stroke="${c}" stroke-width="1.5"/>${r.cap ? `<circle r="${rr + 5}" fill="none" stroke="${c}" stroke-width="2" stroke-opacity=".8"/>` : ''}`;
    const sub = !r.pop ? `Unsettled · ${EMPIRES[r.emp!].short} claim` : r.emp ? EMPIRES[r.emp].short : 'Free world';
    W.push(`<g class="sys realm" data-a="sel" data-id="${r.id}" tabindex="0" data-tip="sys:${r.id}" transform="translate(${r.x},${r.y}) scale(${s.toFixed(3)})" role="button" aria-label="${esc(r.name)}">${g}<circle class="hit" r="30"/><text class="lbl" y="${rr + 26}" text-anchor="middle">${esc(r.name)}</text>${far ? '' : `<text class="sub" y="${rr + 47}" text-anchor="middle">${esc(sub)}</text>`}</g>`);
  }
  return W.join('');
}

/** Your realm, live: lanes, worlds, the fleet. */
export function map(S: GameState, ui: UI, E: Econ) {
  const W: string[] = [], s = glyphScale(ui), far = ui.view.w / 1000 >= FAR, sw = (v: number) => (v * s).toFixed(1);
  const trade = ui.layer === 'trade', defence = ui.layer === 'navy';
  const mine = S.sys.filter((x) => x.k === 'cap' || (x.k === 'col' && !x.sec && !x.unaligned) || x.k === 'site');
  W.push(`<g fill="${EMPIRES[HOME].color}" opacity="${trade || defence ? 0.015 : 0.032}">${mine.map((x) => `<circle cx="${x.x}" cy="${x.y}" r="175"/>`).join('')}</g>`);
  if (far) W.push(empName(HOME, s));
  const M = pirateBase(S);
  if (!trade) W.push(`<circle cx="${M.x}" cy="${M.y}" r="260" fill="#ff5964" fill-opacity="${Math.min(0.12, 0.02 + S.pir.str / 150).toFixed(3)}" stroke="#ff5964" stroke-opacity=".35" stroke-width="${sw(1)}" stroke-dasharray="${sw(4)} ${sw(9)}"/>`);
  for (const d of S.dark) W.push(darkLine(sys(S, d.a), sys(S, d.b), s));
  for (const l of S.lanes) {
    const a = sys(S, l.a), b = sys(S, l.b), u = E.use[Math.min(l.a, l.b) + '-' + Math.max(l.a, l.b)] || 0;
    const worn = l.cond < 100, dash = worn ? ` stroke-dasharray="${sw(10)} ${sw(4 + (100 - l.cond) / 8)}"` : '';
    W.push(`<line class="ln ln-${l.o}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke-width="${sw(trade ? 2 + Math.min(10, u / 22) : 1.7)}" opacity="${(defence ? .35 : .85) * (worn ? 0.45 + l.cond / 200 : 1)}"${dash}/>`
      + `<line class="ln-hit" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="transparent" stroke-width="${sw(12)}" data-tip="lane:${laneKey(l)}"/>`);
  }
  // Ships in flight: a dotted line to where they are going, and the ship itself.
  for (const v of S.voyages) {
    const p = shipPos(S, v), t = sys(S, v.to), col = v.by === 'state' ? '#f1e6cc' : `var(--${v.by})`;
    W.push(`<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${t.x}" y2="${t.y}" stroke="${col}" stroke-opacity=".5" stroke-width="${sw(1.5)}" stroke-dasharray="${sw(2)} ${sw(6)}" pointer-events="none"/>`);
    W.push(`<g transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${s.toFixed(3)})" data-tip="ship:${v.id}"><circle class="hit" r="14"/><path d="M-9,6 L0,-9 L9,6 Z" fill="${col}" stroke="#0d1418" stroke-width="1.5"/>${v.cargo.gate ? '<circle r="13" fill="none" stroke="#3cc3cb" stroke-width="1.5"/>' : ''}</g>`);
  }
  const F = S.fleet;
  if (F.path.length) {
    const pts = [[F.x, F.y], ...F.path.map((i) => [sys(S, i).x, sys(S, i).y])];
    W.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#f1e6cc" stroke-opacity=".6" stroke-width="${sw(2)}" stroke-dasharray="${sw(3)} ${sw(7)}"/>`);
  }
  const R = ui.open && ui.tab === 'sys' ? realmWorld(ui.sel) : undefined;
  if (R) W.push(`<circle cx="${R.x}" cy="${R.y}" r="${((realmRad(R) + 17) * s).toFixed(1)}" fill="none" stroke="#f1e6cc" stroke-width="${sw(1.5)}" stroke-dasharray="${sw(6)} ${sw(5)}" pointer-events="none"/>`);
  for (const x of S.sys) {
    if (x.k === 'foreign') continue; // drawn with their realms, in mapBg()
    const r = rad(x);
    let g = '';
    if (x.k === 'cap') g = `<ellipse rx="${r + 12}" ry="${(r + 12) * 0.32}" fill="none" stroke="#f1e6cc" stroke-opacity=".55" stroke-width="2" transform="rotate(-18)"/><circle r="${r}" fill="url(#gcap)"/><path d="M${-(r + 12)},0 A${r + 12},${(r + 12) * 0.32} 0 0 0 ${r + 12},0" fill="none" stroke="#f1e6cc" stroke-width="2" transform="rotate(-18)"/>`;
    else if (x.k === 'col') {
      const R2 = r + 6, C = 2 * Math.PI * R2, cl = x.gw >= 55 ? 'gw-hi' : x.gw >= 30 ? 'gw-mid' : 'gw-lo';
      g = x.unaligned ? `<circle r="${R2}" fill="none" stroke="var(--ind)" stroke-width="2" stroke-dasharray="3 4"/>` : x.sec ? `<circle r="${R2}" fill="none" stroke="#ff5964" stroke-width="2.5" stroke-dasharray="5 5"/>`
        : `<circle r="${R2}" fill="none" stroke="#ffffff22" stroke-width="3"/><circle class="${cl}" r="${R2}" fill="none" stroke-width="3.5" stroke-dasharray="${((C * x.gw) / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90)" stroke-linecap="round"/>`;
      g += `<circle r="${r}" fill="url(#g${x.id})"/><path d="M${-r * 0.7},${-r * 0.2} q${r * 0.7},${r * 0.35} ${r * 1.4},0" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>`;
    } else if (x.k === 'site') {
      const f = x.dev === 'state' ? 'var(--st)' : x.dev ? `var(--${x.dev})` : 'url(#gsite)';
      g = `<rect x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" rx="2" transform="rotate(45)" fill="${f}" stroke="#0d1418" stroke-width="2"/>${x.dev ? '<circle r="3" fill="#0d1418"/>' : ''}`;
    } else if (x.k === 'wild') {
      g = `<circle r="${r}" fill="#ffffff10" stroke="#9eabb3" stroke-width="1.5" stroke-dasharray="3 4"/>${x.found >= 0 ? `<circle r="${r + 7}" fill="none" stroke="#f1e6cc" stroke-width="1.5" stroke-dasharray="2 6"/>` : ''}`;
    } else {
      const pts: string[] = [];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? r * 0.55 : r * 1.1; pts.push((Math.cos(a) * rr).toFixed(1) + ',' + (Math.sin(a) * rr).toFixed(1)); }
      g = `<polygon points="${pts.join(' ')}" fill="#ff5964" stroke="#3a0d12" stroke-width="2"/><circle r="${r * 0.35}" fill="#2a0a0e"/>`;
    }
    if (x.raided > 0) g += `<circle r="${r + 12}" fill="none" stroke="#ff5964" stroke-width="2.5" stroke-dasharray="2 5" opacity="${Math.min(1, 0.3 + x.raided * 2).toFixed(2)}"/>`;
    if (ui.open && ui.sel === x.id && ui.tab === 'sys') g += `<circle r="${r + 17}" fill="none" stroke="#f1e6cc" stroke-width="1.5" stroke-dasharray="6 5"/>`;
    if (x.gate) g += `<g class="gate" transform="translate(${-(r + 9)},${-(r + 9)})"><circle r="5.5" fill="#0d1418" stroke="#3cc3cb" stroke-width="2"/><circle r="2" fill="#3cc3cb"/></g>`;
    if (ui.attn.sys.includes(x.id)) g += `<circle class="attn-ring" r="${r + 24}"/>`;
    if (defence && S.war?.front === x.id) g += `<circle r="${r+28}" fill="none" stroke="var(--pir)" stroke-width="4"/>`;
    const sub = defence && S.war?.front === x.id ? 'Battle in ' + (S.war.battle - S.day) + ' days'
      : defence && x.k === 'col' ? `Militia ${r1(militia(S,x))}`
      : trade && x.k === 'col' ? `${r1(x.pop)}m · ${x.by && x.by !== 'state' && x.by !== 'ind' ? CO[x.by].short : x.unaligned ? 'Free' : 'Local'}`
      : x.k === 'cap' ? 'Capital' : x.k === 'col' ? (x.unaligned ? 'Free settlement' : x.sec ? 'Independent' : `Goodwill ${r0(x.gw)}`)
      : x.k === 'site' ? x.res + (x.dev === 'state' ? ' · state' : x.dev ? ' · ' + CO[x.dev].short : '')
      : x.k === 'wild' ? (x.found >= 0 ? `${x.by === 'state' ? 'Your colonists' : x.by === 'ind' ? 'Settlers' : CO[x.by as CoId].short} in ${x.found - S.day} days` : 'Unsettled') : `Pirates ${r1(S.pir.str)}`;
    W.push(`<g class="sys ${x.k}${x.k === 'wild' && x.found >= 0 ? ' inbound' : ''}" data-a="sel" data-id="${x.id}" data-tip="sys:${x.id}" transform="translate(${x.x},${x.y}) scale(${s.toFixed(3)})" tabindex="0" role="button" aria-label="${esc(x.name)}">${g}<circle class="hit" r="38"/><text class="lbl" y="${r + 28}" text-anchor="middle">${esc(x.name)}</text>${far ? '' : `<text class="sub" y="${r + 49}" text-anchor="middle">${esc(sub)}</text>`}</g>`);
  }
  let fx = F.x, fy = F.y;
  if (!F.path.length) { const a = sys(S, F.at), r = rad(a) * s; fx = a.x + r + 20 * s; fy = a.y - r - 10 * s; }
  W.push(`<g transform="translate(${fx.toFixed(1)},${fy.toFixed(1)}) scale(${s.toFixed(3)})" pointer-events="none"><path d="M-11,9 L0,-13 L11,9 L0,3 Z" fill="#f1e6cc" stroke="#0d1418" stroke-width="2"/>${far ? '' : `<text class="sub" x="16" y="7" style="fill:#f1e6cc">Navy ${r1(fleetStr(S))}</text>`}</g>`);
  return W.join('');
}

export function hint(S: GameState, ui: UI) {
  if (ui.layer === 'navy') return `<span><span class="tt" data-tip="t:militia">Militia</span> strength · <b class="k-pir">Pirate reach and contested ports</b> · <span class="tt" data-tip="fleet">Fleet stores ${r0(S.fleet.stores)} days</span></span>`;
  if (ui.layer !== 'trade') return `<span>Rings show goodwill · <span class="tt" data-tip="t:gate">Turquoise dots are gateways</span> · <b class="k-pir">Pirate reach</b> · Drag to pan, scroll to zoom</span>`;
  return `<span>Lanes: <b class="k-state">state</b> · ${COS.map((co) => `<b class="k-${co}">${CO[co].short}</b>`).join(' · ')} · <b class="k-ind">independent</b>. Thicker means more traffic. <span class="tt" data-tip="t:dark">Dashed</span> = the Old Trunk, which wakes where <span class="tt" data-tip="t:gate">gateways</span> burn at both ends. Population in millions.</span>`;
}

export function glance(S: GameState, ui: UI) {
  return cols(S).map((c) => `<button class="gl${ui.attn.sys.includes(c.id) ? ' attn' : ''}" data-a="sel" data-id="${c.id}" data-tip="gw:${c.id}"><span class="dim">${esc(c.name)} goodwill</span><b class="n">${c.sec ? 'Gone' : r0(c.gw)}</b><small class="${c.sec ? 'neg' : c.trend >= 0 ? 'pos' : 'neg'}">${c.sec ? 'Independent' : sg(c.trend) + ' a year'}</small></button>`).join('')
    + `<button class="gl" data-a="sel" data-id="9" data-tip="pir"><span class="dim">Pirate strength</span><b class="n">${r1(S.pir.str)}</b><small class="dim">${S.pir.str < 2 ? 'Too weak to raid' : 'Raiding'}</small></button>`
    + active(S).map((co) => `<button class="gl" data-a="tab" data-t="pol" data-f="co-${co}" data-tip="op:${co}"><span class="dim">${CO[co].short} opinion</span><b class="n">${r0(S.co[co].op)}</b><small class="dim">Weight ${r0(coPower(S, co))}</small></button>`).join('');
}

/* ---------- panel ---------- */
const offices = {
  pet: ['Council', 'M3 20h18M5 17h14M6 9v8m4-8v8m4-8v8m4-8v8M2 7l10-5 10 5H2Z'],
  pol: ['Chancery', 'M5 20 16 9M8 17l1-8 9-6 4 1-2 8-6 4-6 1ZM3 22h14M14 8l3 1 1 3'],
  ledger: ['Ledger', 'M3 4h18v16H3zM3 9h18M9 9v11m7-11v11M3 14.5h18'],
  log: ['Journal', 'M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15M6 9l2 .4m-2 3 2 .4M18 9l-2 .4'],
  guide: ['Guide', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1'],
};

export function office(S: GameState, ui: UI) {
  return ui.tab === 'sys' ? world(S, ui.sel)?.name ?? 'System' : offices[ui.tab][0];
}

export function tabs(ui: UI) {
  return Object.entries(offices).map(([k, [label, path]]) =>
    `<button data-a="office" data-t="${k}" aria-controls="drawer" aria-expanded="${!!ui.open && ui.tab === k}">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}</button>`).join('');
}

/** Keep the map usable when an event pauses time. Each notice leads to its decision. */
export function alerts(S: GameState, ui: UI) {
  const notices = [];
  if (S.war) notices.push(`<button data-a="tab" data-t="pet" class="urgent">Battle at ${esc(sys(S, S.war.front).name)} · ${days(S.war.battle - S.day)}</button>`);
  if (S.pets.length) {
    const first = S.pets.reduce((a, b) => a.due <= b.due ? a : b);
    const left = Math.max(0, first.due - S.day);
    notices.push(`<button data-a="tab" data-t="pet" data-f="pet-${first.id}" class="${left < 30 ? 'urgent' : ''}"><svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 1h18v14H1zM1 2l9 7 9-7"/></svg>${S.pets.length} petition${S.pets.length > 1 ? 's' : ''} · ${days(left)}</button>`);
  }
  for (const id of new Set(ui.attn.sys)) notices.push(`<button class="urgent" data-a="sel" data-id="${id}">! ${esc(sys(S, id).name)}</button>`);
  if (ui.attn.year) notices.push('<button data-a="tab" data-t="pol" data-f="books">New budget</button>');
  return notices.join('');
}

const papers = { industries:'Industries', rates:'Rates', auth:'Authority', programs:'Programs', books:'Accounts', treasury:'Treasury', companies:'Companies' };
export function panel(S: GameState, ui: UI, E: Econ) {
  switch (ui.tab) {
    case 'sys': return system(S, ui, E);
    case 'ledger': return `<div class="glance">${glance(S, ui)}</div>`;
    case 'guide': return (guide(S, ui, E) || '<p>No current hints.</p><button data-a="hintsagain">Show hints again</button>')
      + `<h3>Map key</h3><div class="hint">${hint(S, ui)}</div><p>Space pauses time. Esc returns to the map.</p>`;
    case 'log': return logTab(S, ui);
    case 'pet': return warPanel(S) + desk(S, ui) + chamber(S, ui);
    case 'pol': {
      const paper = ui.paper ?? 'industries';
      return `<div class="folio"><nav aria-label="Cabinet papers">${Object.entries(papers).map(([id,label]) =>
        `<button data-a="tab" data-t="pol" data-f="${id}" aria-pressed="${paper === id}">${label}</button>`).join('')}</nav></div>`
        + policy(S, ui, E);
    }
  }
}

/** The first-game hint whose moment has come, if any. */
function guide(S: GameState, ui: UI, E: Econ) {
  const h = ui.hints && !S.over ? nextHint(S, E, ui.seen) : null;
  if (!h) return '';
  const g = h.go;
  return `<div class="card tip" role="note"><div class="who"><span>Hint</span></div><h3>${esc(h.title)}</h3><p>${lk(h.text)}</p>
    <div class="btns"><button data-a="hintok" data-h="${h.id}">Got it</button>${g ? `<button data-a="hintgo" data-h="${h.id}" data-t="${g.tab}"${g.sel != null ? ` data-id="${g.sel}"` : ''}${g.scroll ? ` data-f="${g.scroll}"` : ''}>${esc(g.label)}</button>` : ''}<button data-a="hintoff">Turn hints off</button></div></div>`;
}

function warPanel(S: GameState) {
  const w = S.war;
  if (!w) return '';
  const c = sys(S, w.front), f = forces(S, w);
  const list = f.parts.map(p => `<div class="row"><span class="tt" data-tip="force:${p.k}">${esc(p.t)}</span><span>${r1(p.v)}</span></div><p class="small">${lk(p.why)}</p>`).join('')
    + (f.turncoats ? `<div class="row"><span class="tt" data-tip="force:mercs">Turncoat mercenaries</span><span class="neg">+${r1(f.turncoats)} to the enemy</span></div>` : '');
  const hire = active(S).map(co => { const why = escortBlock(S, co);
    return why && w.hired.includes(co) ? '' : `<button data-a="escort" data-co="${co}"${why ? ` disabled title="${esc(why)}"` : ''}>Hire the ${CO[co].short} fleet (${ESCORT_COST} cr, strength ${r1(escortStr(S, co))})</button>`; }).join('');
  const why = active(S).map(co => escortBlock(S, co)).filter((x): x is string => !!x && !x.includes('already') && !x.startsWith('A contract')).map(x => `<p class="small">${lk(x)}</p>`).join('');
  return `<div class="card"><h3 data-tip="t:war">${EMPIRES[w.enemy].short} at ${c.name} · ${w.wins}–${w.losses}</h3>
    <p class="small">Over: ${w.cause.map(esc).join('; ')}.</p>
    ${f.at ? `<p class="tt" data-tip="t:conquest">The navy stands at ${esc(f.at.name)}: the next battle is an assault on it, against ${f.enemy} warships and ${r1(f.defence)} of its defenders. Win, and you hold it until the peace.</p>` : ''}
    ${w.held.length ? `<p class="small">You hold ${w.held.map((i) => esc(sys(S, i).name)).join(' and ')}.</p>` : ''}
    <p>Battle in ${w.battle - S.day} days. Our strength ${r1(f.ours)} against ${f.enemy} warships${f.turncoats ? ` and ${r1(f.turncoats)} turncoats` : ''}. Current odds ${pct(f.odds)}%. First to two wins.</p>
    ${list}${why}
    <div class="btns"><button data-a="fleet" data-id="${c.id}"${dis(fleetAt(S) === c.id)}>Defend ${c.name} (${fleetEta(S, c.id)} days)</button>${hire}
    ${S.ind.arms === 'open' && !mercStr(S) ? `<button data-a="mercs"${dis(avail(S) < 70)}>Hire mercenaries (70 cr, 3 years)</button>` : ''}
    <button data-a="peace"${peaceBlock(S) ? ` disabled title="${esc(peaceBlock(S)!)}"` : ''}>Offer peace without terms</button>
    <button data-a="concede">Concede: ${esc(demandText(w))}</button></div>
    ${peaceBlock(S) ? `<p class="small">${esc(peaceBlock(S)!)}</p>` : ''}
    ${w.report.length ? `<details><summary>Last battle</summary>${w.report.map(l => `<p class="small">${lk(l)}</p>`).join('')}</details>` : ''}</div>`;
}

function chamber(S: GameState, ui: UI) {
  const local = S.pets.find(p => p.p.c != null)?.p.c;
  const c = local == null ? undefined : S.sys[local];
  const voices = [
    {id:'hearth', name:'Hearth', icon:0, stat: `${S.auth} authority`, tip:'auth',
      detail: `${r0(budgetLeft(S))} cr left this year. ${r0(S.reserve)} cr in reserve.`, target:'books'},
    ...active(S).map((co) => ({id:co, name:CO[co].short, icon:COS.indexOf(co)+1, stat:`${r0(S.co[co].op)} opinion`, tip:'op:'+co,
      detail:`${CO[co].name} · ${r0(coPower(S,co))} political weight · ${r0(S.co[co].cash)} cr in cash`, target:'co-'+co})),
    ...(c ? [{id:'local',name:c.name,icon:2,stat:`${r0(c.gw)} goodwill`,tip:'gw:'+c.id,
      detail:`${c.name} · Governor ${c.gov.name} · ${constituency(c.gov)}`,target:''}] : [])
  ];
  const v = voices.find(a=>a.id === ui.voice) ?? voices[0];
  return `<section class="chamber"><h3>Delegates</h3>
    <div class="delegates">${voices.map(a=>`<button data-a="voice" data-voice="${a.id}" aria-pressed="${a===v}"><span>${seals[a.icon]}</span>${esc(a.name)}<small data-tip="${a.tip}">${a.stat}</small></button>`).join('')}</div>
    <button class="dossier" ${v.target ? `data-a="tab" data-t="pol" data-f="${v.target}"` : `data-a="sel" data-id="${local}"`}>${esc(v.detail)} →</button>
    </section>`;
}

function desk(S: GameState, ui: UI) {
  let h = '';
  h += S.pets.length ? S.pets.map((P) => {
    const v = PETITIONS[P.type](S, P.p), left = P.due - S.day;
    const a = ui.attn.pets.includes(P.id) ? ' attn' : '';
    return `<div class="card${a}" id="pet-${P.id}"><div class="who ${v.k}"><span>${esc(v.who)}</span><span class="due${left < 30 ? ' soon' : ''}">${days(Math.max(0, left))} to answer</span></div><h3>${esc(v.title)}</h3><p>${lk(v.text)}</p>
      <div class="opts">${v.opts.map((o, i) => `<button data-a="ans" data-id="${P.id}" data-i="${i}"${dis(o.ok === false)}>${esc(o.l)}<small>${lk(o.h)}</small></button>`).join('')}</div></div>`;
  }).join('') : '<p class="dim">No petitions on your desk.</p>';
  if (S.pets.length) h += '<p class="small">If a deadline passes, the cautious option is taken for you.</p>';
  return h;
}

const RL: Record<string, string> = { customs: 'Treaty receipts', core: 'Core taxes at Hearth', duty: 'Trade duties', head: 'Head tax', mono: 'Shipyard monopoly fees', arms: 'State arms sales', tolls: 'State lane tolls', ...Object.fromEntries(COS.map((co) => [`fees_${co}`, `Charter fees from ${CO[co].name}`])), cotax: 'Company profits tax', outposts: 'State outposts', tribute: 'Tribute from conquered worlds' };
const CL: Record<string, string> = { campaign: 'Campaign', indemnity: 'Indemnities', infrastructure: 'Frontier and port upkeep', fleet: 'Fleet upkeep', supply: 'Blockade supply', lanes: 'Lane administration', yards: 'Running state shipyards', arsenal: 'Running state arsenals', interest: 'Interest to Meridian', advance: 'Repaying advances (at year end)', programs: 'Programs', ostrevan: 'Ostrevan loans', bonds: 'Bond interest', settlers: 'Colony support', garrison: 'Garrisons on conquered worlds', depots: 'Running state fuel depots' };
export function books(E: Econ) {
  const rv = Object.entries(E.rev).filter((x) => x[1] >= 0.5), cs = Object.entries(E.cost).filter((x) => x[1] >= 0.5);
  const mx = Math.max(1, ...rv.map((x) => x[1]), ...cs.map((x) => x[1]));
  const br = (l: string, tip: string, v: number, c: string) => `<div class="r"><span data-tip="${tip}">${l}</span><div class="bar"><i class="${c}" style="width:${((v / mx) * 100).toFixed(1)}%"></i></div><span>${r0(v)}</span></div>`;
  return `<h3>The books, per year</h3><p class="small" style="margin-top:0">At today's rates. Next year's budget is what actually comes in.</p>
    <div class="bars">${rv.map(([k, v]) => br(RL[k], 'rev:' + k, v, '')).join('')}</div>
    <div class="bars" style="margin-top:8px">${cs.map(([k, v]) => br(CL[k], 'cost:' + k, v, 'c')).join('')}</div>
    <div class="row" style="margin-top:6px"><span><b>Net per year</b></span><span><b>${r0(E.net)} cr</b></span></div>`;
}

/** The tender for an industry's charter: every company here that works in that industry, with its bid and why. */
function bids(S: GameState, k: IndKey, E: Econ) {
  const ch = S.charters[k], nm = IND[k].toLowerCase(), who = active(S).filter((co) => CO[co].wants.includes(k));
  const B = who.map((co) => bid(S, k, co)).sort((a, b) => +b.ok - +a.ok || b.fee - a.fee);
  return `<div class="bids"><p class="small" style="margin-top:0">Who should hold the ${nm} charter for the next ${CHARTER_YEARS} years? ${lk(`Every company here that works in ${nm} bids; each rival in the room raises every bid by ${pct(TENDER_RIVAL)}%.`)} ${ch ? `Taking it from ${CO[ch.co].short} before it runs out costs ${changeCost(S, k, 'mer')} authority and angers it.` : `Chartering it costs ${changeCost(S, k, 'mer')} authority.`}</p>
    ${B.map((b) => {
      const co = b.co, worth = charterWorth(S, E, k, co, b.share);
      return `<div class="bid"><div class="who ${co}"><span>${CO[co].name}</span>${b.ok ? `<span class="tt" data-tip="bid:${k}-${co}">${b.fee} cr now · ${pct(b.share)}% a year${worth >= 1 ? ` (about ${r0(worth)} cr)` : ''}</span>` : ''}</div><p class="small">${esc(CO[co].run[k])}</p>
        <button data-a="award" data-k="${k}" data-co="${co}"${dis(!b.ok)}>${b.ok ? `Charter it to ${CO[co].short}` : esc(b.why)}</button></div>`;
    }).join('') || '<p class="dim">No company here works in this industry.</p>'}
    <div class="btns"><button data-a="nobids">Cancel</button></div></div>`;
}

/** The last year a charter running out on `day` is in force. */
const thru = (day: number) => Math.floor((day - 1) / YEAR) + 1;
const MOOD: Record<CoId, { hostile: string; cold: string; warm: string }> = {
  mer: {
    hostile: 'Hostile. It runs contraband yards that cut your monopoly income by 15%, sells arms to the Maw, hikes tolls where it can and funds the opposition in Kessa Ring.',
    cold: 'Cold. It funds the opposition in Kessa Ring and hikes tolls where it can.',
    warm: 'Friendly. It wants more charters and will lend freely.',
  },
  ost: {
    hostile: 'Hostile. It funds the autonomists in Velan Reach and will not bid for your charters.',
    cold: 'Cold. It funds the autonomists in Velan Reach and will not bid for your charters.',
    warm: 'Friendly. It wants more charters and honour for its house.',
  },
  sab: {
    hostile: 'Hostile. It will not bid for your charters, and its brokers steer Free Port freight away from your worlds.',
    cold: 'Cold. It will not bid for your charters until your tariffs come down.',
    warm: 'Friendly. It wants the shipyards and the lanes, and low tariffs to fill them.',
  },
  cor: {
    hostile: 'Hostile. It will not bid for your charters, and the Integrate hears of it.',
    cold: 'Cold. It will not bid for your charters.',
    warm: 'Friendly. It wants your arms contracts, and patience with its prices.',
  },
  lan: {
    hostile: 'Hostile. It will not sell to you, and its stock goes to whoever pays.',
    cold: 'Cold. It will not take your contracts.',
    warm: 'Friendly. Its captains will sail for you when you are at war.',
  },
};
const WEIGHT: Record<CoId, string> = {
  mer: 'Weight comes from charters, cash, lanes and works. At 70 Meridian starts making demands; at 110 it wants a seat on your council.',
  ost: 'Weight comes from charters, cash, lanes and works. At 60 the house asks your court to honour its ancient precedence.',
  sab: 'Weight comes from charters, cash, lanes and works.',
  cor: 'Weight comes from charters, cash, lanes and works.',
  lan: 'Weight comes from charters, cash, lanes and works.',
};
/** The companies that have not yet opened an office in your realm, and what would bring them. */
function newcomers(S: GameState) {
  const away = COS.filter((co) => !present(S, co));
  if (!away.length) return '';
  return `<div class="card"><h3>Companies not yet here</h3>${away.map((co) => `<div class="who ${co}"><span class="tt" data-tip="t:${CO[co].tip}">${CO[co].name}</span></div><p class="small">${esc(ARRIVAL[co]?.why ?? '')} It would bid for ${CO[co].wants.map((k) => IND[k].toLowerCase()).join(' and ')} charters.</p>`).join('')}</div>`;
}
function company(S: GameState, co: CoId, E: Econ) {
  const C = S.co[co], I = CO[co], held = chartersOf(S, co);
  const mood = hostile(S, co) ? MOOD[co].hostile : C.op < 25 ? MOOD[co].cold : C.op > 70 ? MOOD[co].warm : 'Businesslike.';
  return `<div class="card"><div class="who ${co}"><span>${I.name}</span></div><p class="small" style="margin-top:0">${lk(I.desc, I.tip)}</p>
    <div class="big" data-tip="op:${co}"><b>${r0(C.op)}</b><span class="dim">opinion of you</span></div><div class="bar" style="margin:8px 0"><i style="width:${C.op}%;background:var(--${co})"></i></div>
    <p class="small">${mood}</p>${rows(coPress(S, co))}
    <div class="row"><span>Cash</span><span>${r0(C.cash)} cr</span></div>
    <div class="row"><span class="tt" data-tip="invest:${co}">Its surplus last year</span><span>${C.inv.home ? `${r0(C.inv.home)} cr invested in your worlds` : C.inv.out ? `<span class="neg">${r0(C.inv.out)} cr moved abroad</span>` : C.inv.div ? `${r0(C.inv.div)} cr paid to shareholders` : 'None to spare'}</span></div>
    <div class="row"><span class="tt" data-tip="t:charter">Charters held</span><span>${held.length ? held.map((k) => `${IND[k]} (through year ${thru(S.charters[k]!.until)})`).join(', ') : 'None'}</span></div>
    ${S.cotax ? `<div class="row"><span class="tt" data-tip="avoid:${co}">Profits tax paid · kept from you</span><span>${r1(E.tax[co])} cr a year · ${pct(avoided(S, co))}%</span></div>` : ''}
    <div class="row"><span>Lanes owned · toll</span><span>${S.lanes.filter((l) => l.o === co).length} · ${C.toll}%</span></div>
    <div class="row"><span>Works at outposts</span><span>${S.sys.filter((s) => s.dev === co).length}</span></div>
    <div class="row"><span class="tt" data-tip="abroad:${co}">Trades abroad</span><span>${BRANCHES[co].where.map((id) => esc(EMPIRES[id].short)).join(', ')} · ${r1(abroadIncome(S, co))} cr a year</span></div>
    ${co === 'mer' && creditFrozen(S) ? `<p data-tip="t:leverage">Credit frozen for ${S.flags.squeezeUntil - S.day} days</p>` : ''}
    ${co === 'mer' ? `<div class="row"><span class="tt" data-tip="t:leverage">Leverage over you</span><span>${S.debt ? lev(S).toFixed(1) + '×' : 'None'}</span></div>` : ''}
    <div class="row"><span class="tt" data-tip="weight:${co}">Political weight</span><span>${r0(coPower(S, co))}${co === 'mer' && S.flags.council ? ' · sits on your council' : ''}${co === 'ost' && S.flags.precedence ? ' · precedence honoured' : ''}</span></div>
    <p class="small">${WEIGHT[co]}</p></div>`;
}

const SPEND: [string, string][] = [
  ['Negotiating a clause into a colony\'s compact', `${AUTH_COST.negotiate}`], ['Recalling a governor', `${AUTH_COST.recall}`], ['Auditing a governor', `${AUTH_COST.audit} and 25 cr`],
  ['Changing who runs an industry', '0 to 80'], ['Overriding some petitions', '10 or 20'],
];
/** Your government: its type, its leader and the power blocs behind it, and the reform that would change it. */
function government(S: GameState) {
  const R = S.regime, T = GOV_TYPES[R.type], L = R.leader, mon = R.type === 'monarchy', no = reformBlock(S);
  const term = mon ? `Reigning ${reignYears(S)} years` : `In office ${reignYears(S)} years · election in ${Math.max(0, Math.ceil((R.election! - S.day) / YEAR))} years`;
  return `<div class="row" style="margin-top:8px"><span class="tt" data-tip="t:${R.type}"><b>${T.name}</b></span><span class="tt" data-tip="leader">${T.leader} ${esc(L.name)}${mon ? `, ${age(S, L)}` : ''}</span></div>
    <div class="row"><span class="dim">${term}</span><span class="dim">${mon ? 'favours' : 'from'} ${BLOCS[L.lean].short}</span></div>
    ${T.blocs.map((b) => { const v = Math.round(R.blocs[b]), d = sumP(blocPress(S, b)); return `<div class="row"><span class="tt" data-tip="bloc:${b}">${BLOCS[b].name}</span><span>support ${v} <span class="${d >= 0 ? 'pos' : 'neg'}">${sg(Math.round(d))}</span></span></div>${((q) => (q ? `<div class="row small"><span class="tt" data-tip="t:demands">Demands: ${esc(askText(q).toLowerCase())}${askNow(S, q) ? ` (${askNow(S, q)})` : ''}</span><span class="${met(S, q) ? 'pos' : 'neg'}">${met(S, q) ? 'met' : q.due - S.day > YEAR ? `${r1((q.due - S.day) / YEAR)} years left` : `${days(q.due - S.day)} left`}</span></div>` : ''))(demandOf(S, b))}
    <div class="bar"><i style="width:${v}%;background:${v < 25 ? 'var(--bad, #c55)' : 'var(--st)'}"></i></div>`; }).join('')}
    <button data-a="reform" data-tip="t:reform"${dis(!!no)} style="margin-top:8px">${mon ? 'Grant a constitution' : 'Restore the crown'} (${REFORM_COST} authority)</button>${no ? `<p class="small dim">${esc(no)}</p>` : ''}`;
}
function authority(S: GameState) {
  const L = authPress(S), d = sumP(L);
  return `<h3>Authority</h3><div class="big"><b>${S.auth}</b><span class="dim">of ${AUTH_MAX} · ${sg(d)} at the end of the year</span></div>
    <div class="bar" style="margin:8px 0"><i style="width:${(S.auth / AUTH_MAX) * 100}%;background:var(--st)"></i></div>
    ${L.map((x) => `<div class="row"><span>${esc(x.t)}</span><span class="${x.v >= 0 ? 'pos' : 'neg'}">${sg(x.v)}</span></div>`).join('')}
    <p class="small">${lk(`Authority is political capital, gained once a year, and most of it comes from the power blocs that back your government. It buys moves the colonies and companies would rather you didn't make. Anything above ${AUTH_MAX} is lost.`, 'authority')}</p>
    ${government(S)}
    ${SPEND.map(([t, c]) => `<div class="row"><span class="dim">${t}</span><span class="dim">${c}</span></div>`).join('')}`;
}

/** The programs card: those running, with their funding, and those you could establish. */
/** Funding levels shown on a program's curve, in cr a year. */
const CURVE = [0, 10, 20, 30, 40, 50, 60, 80, 100, 125, 150];
/** The funding slider's label and what that funding buys once the program is fully grown. Also used while dragging. */
/** What a work funding buys. m is how well whoever runs the program does its work (1 = a state bureau). */
export function fundText(k: ProgKey, fund: number, m = 1) {
  const f = fundingAt(k, fund) * m, next = fundingAt(k, Math.min(PROG_FUND_MAX, fund + 10)) * m - f;
  return {
    v: `${fund} cr a year · ${pct(f)}% of full effect`,
    e: esc(`Fully grown, this funding gives: ${PROG[k].effect(f)}.${fund < PROG_FUND_MAX ? ` Another 10 cr a year would add ${r1(next * 100)}% of the full effect.` : ''}`),
  };
}
/** Bars: what share of the full effect each funding level buys. The bar at or just below the current funding is lit. */
export function curve(k: ProgKey, fund: number) {
  const on = Math.max(...CURVE.filter((f) => f <= fund));
  return CURVE.map((f) => `<span class="${f === on ? 'on' : ''}"><i style="height:${Math.max(2, pct(fundingAt(k, f)) * 0.7)}%"></i><small>${f}</small></span>`).join('');
}
/** A program's yearly cost line: bureaucracy plus work. */
const OVER_LABEL = (S: GameState, k: ProgKey) => { const by = S.progs[k]!.run; return by === 'bureau' ? 'bureaucracy' : by === 'grants' ? 'grants office' : 'margin'; };
export const progCostRow = (S: GameState, k: ProgKey) => { const over = progOver(S, k), fund = S.progs[k]!.fund; return `<span>Costs ${r0(over + fund)} cr a year (${r1((over + fund) / 12)} a month)</span><span class="dim">${OVER_LABEL(S, k)} ${r0(over)} · work ${fund}</span>`; };
const DELIVERY_LABEL = (by: string) => by === 'bureau' ? 'State bureau' : by === 'grants' ? 'Colonies' : CO[by as CoId].short;
/** Who runs a program, and the buttons to hand it to someone else. */
function delivery(S: GameState, k: ProgKey) {
  const P = S.progs[k]!, D = deliverers(S, k);
  const btn = D.map((by) => {
    const on = P.run === by, no = on ? undefined : deliverBlock(S, k, by);
    return `<button data-a="deliver" data-p="${k}" data-by="${by}" data-tip="deliver:${k}-${by}" aria-pressed="${on}"${dis(!!no)}>${DELIVERY_LABEL(by)}<small>${pct(deliveryEff(k, by))}% effect${on ? '' : ` · ${deliverCost(k)} authority`}</small></button>`;
  }).join('');
  const no = P.run === 'bureau' ? reviewBlock(S, k) : undefined;
  const rv = P.run === 'bureau' ? `<div class="btns"><button data-a="review" data-p="${k}" data-tip="review:${k}"${dis(!!no)}>Review its bureau (${REVIEW_AUTH} authority)</button></div>` : '';
  if (D.length === 1) return `<p class="small">${lk('Only a state bureau can run it: no company does this work, and the colonies cannot run it on grants.')}</p>${rv}`;
  return `<div class="rl" style="margin-top:12px"><span class="tt" data-tip="t:delivery">Who runs it</span></div><div class="seg" role="group" aria-label="Who runs ${PROG[k].name}" style="grid-template-columns:repeat(${D.length},minmax(0,1fr))">${btn}</div>
    ${rv}`;
}
function programs(S: GameState) {
  const have = PROGS.filter((k) => S.progs[k]), not = PROGS.filter((k) => !S.progs[k]);
  const run = have.map((k) => {
    const P = S.progs[k]!, I = PROG[k], m = progMaturity(S, k);
    return `<div class="prog"><div class="h"><b class="tt" data-tip="prog:${k}">${I.name}</b><span class="small" style="margin:0">${pct(progE(S, k))}% strength${m < 1 ? ` · growing, full in ${days(Math.ceil((1 - m) * PROG_RAMP * YEAR))}` : ''}</span></div>
      <div class="row" id="fund-${k}K">${progCostRow(S, k)}</div>
      <p class="eff">${m < 1 ? 'Now, still growing' : 'Now'}: ${esc(I.effect(progE(S, k)))}.</p>
      <div class="rl"><label for="fund-${k}">Funding for its work</label><b id="fund-${k}V">${fundText(k, P.fund, progMult(S, k)).v}</b></div><input type="range" id="fund-${k}" data-in="fund" data-p="${k}" min="0" max="${PROG_FUND_MAX}" step="5" value="${P.fund}">
      <p class="small" id="fund-${k}E">${fundText(k, P.fund, progMult(S, k)).e}</p>
      <div class="curvel small">Share of the full effect at each funding level (cr a year):</div><div class="curve" id="fund-${k}C" aria-hidden="true">${curve(k, P.fund)}</div>
      ${delivery(S, k)}
      <div class="btns"><button data-a="abolish" data-p="${k}"${dis(S.auth < abolishCost(k))}>Abolish (${abolishCost(k)} authority)</button></div></div>`;
  }).join('');
  const add = not.map((k) => `<div class="bid"><div class="h"><b class="tt" data-tip="prog:${k}">${PROG[k].name}</b></div><p class="small">${lk(PROG[k].desc)}</p>
    <p class="small">${lk(`It starts with its work funded at ${PROG[k].scale} cr a year, which buys ${pct(fundingAt(k, PROG[k].scale))}% of the full effect (${PROG[k].effect(fundingAt(k, PROG[k].scale))}), reached gradually over ${PROG_RAMP} years. Its bureaucracy costs another ${PROG_OVER} cr a year. You can change the funding at any time.`)}</p>
    <button data-a="establish" data-p="${k}"${dis(S.auth < PROG[k].est)}>Establish (${PROG[k].est} authority)</button></div>`).join('');
  return `<h3 class="tt" data-tip="t:program">Programs</h3><p class="small" style="margin-top:0">${lk(`Institutions the state funds. Establishing one costs authority; abolishing one costs ${PROG_ABOLISH} times as much, and those it served resent it. Each has a budget for its work, where the first credits do the most. A state bureau runs it at first, and its overhead grows ${pct(PROG_CREEP)}% a year by itself until you review it; some programs can be handed to a company under contract or to the colonies on grants instead.`)}</p>
    ${run || '<p class="dim">No programs yet.</p>'}${add ? `<details${have.length ? '' : ' open'}><summary>Establish a program</summary>${add}</details>` : ''}`;
}

function policy(S: GameState, ui: UI, E: Econ) {
  const ind = (Object.keys(IND) as IndKey[]).map((k) => {
    const cd = (S.cooldown[k] ?? 0) - S.day, ch = S.charters[k];
    const held = ch ? `<p class="small"><b class="k-${ch.co}">${CO[ch.co].name}</b> holds it through year ${thru(ch.until)} (${days(ch.until - S.day)} left) and pays you ${pct(ch.share)}% of what it earns from it: ${r0(charterPay(S, E, k))} cr a year. ${esc(CO[ch.co].run[k])}</p>` : '';
    return `<div class="ind"><div class="h"><b class="tt" data-tip="ind:${k}">${IND[k]}</b><span class="small" style="margin:0">${cd > 0 ? `Can change again in ${cd > YEAR ? `${Math.ceil(cd / YEAR)} years` : days(cd)}` : ''}</span></div>
      <div class="seg" role="group" aria-label="${IND[k]}">${(['state', 'charter', 'open'] as const).map((m) => {
        const on = S.ind[k] === m && m !== 'charter', c = changeCost(S, k, m === 'charter' ? 'mer' : m);
        return `<button data-a="ind" data-k="${k}" data-m="${m}" data-tip="t:${m === 'state' ? 'monopoly' : m}" aria-pressed="${S.ind[k] === m}">${MODE_LABEL[m]}${on ? '' : `<small>${S.ind[k] === m ? 'Change holder · ' : ''}${c} authority</small>`}</button>`;
      }).join('')}</div>
      <p class="small">${lk(IND_INFO[k][S.ind[k]])}</p>${held}${ui.bids === k ? bids(S, k, E) : ''}</div>`;
  }).join('');
  return `<div class="card" id="industries"><h3>Who runs what</h3><p class="small" style="margin-top:0">Monopolies are hard to change. Making an open market a monopoly takes great political effort; giving up a state monopoly is cheaper, but winning it back is hard. After a change, an industry stays as it is for ${LOCK_YEARS} years. Charters run ${CHARTER_YEARS} years; when one runs out you can renew it, give it to another company or open the market without spending authority.</p>${ind}${emigration(S)}${relays(S)}${depots(S)}${mint(S)}</div>
  <div class="card" id="rates"><h3>Rates</h3>
    <div class="rl"><label for="tariff" class="tt" data-tip="t:tariff">Tariff on trade</label><b id="tariffV">${S.tariff}%</b></div><input type="range" id="tariff" data-in="tariff" min="0" max="${tariffCap(S)}" step="1" value="${S.tariff}">${tariffCap(S) < 30 ? `<p class="small">A lost war's terms cap your tariff at ${tariffCap(S)}% until year ${Math.floor(S.flags.tariffCapUntil / YEAR) + 1}.</p>` : ''}
    <div class="rl"><label for="toll" class="tt" data-tip="t:toll">Toll on state lanes</label><b id="tollV">${S.toll}%</b></div><input type="range" id="toll" data-in="toll" min="0" max="30" step="1" value="${S.toll}">
    <p class="small">Higher tolls earn more per hauler but slow trade along your lanes.</p>
    <div class="rl"><label for="cotax" class="tt" data-tip="cotax">Tax on company profits</label><b id="cotaxV">${S.cotax}%</b></div><input type="range" id="cotax" data-in="cotax" min="0" max="${COTAX_MAX}" step="1" value="${S.cotax}">
    <p class="small">${lk(`Earns ${r0(E.rev.cotax)} cr a year. Companies mind every point; above ${COTAX_FREE}% the merchant interest does too.`)}</p></div>
  <div class="card" id="auth">${authority(S)}</div>
  <div class="card" id="programs">${programs(S)}</div>
  <div class="card" id="books">${books(E)}</div>
  <div class="card" id="treasury">${treasury(S)}</div>
  <div id="companies">${active(S).map((co) => `<div id="co-${co}">${company(S, co, E)}</div>`).join('')}${newcomers(S)}</div>`;
}

/** The mint and credit sector: who issues money, and the printing press under a state mint. */
function mint(S: GameState) {
  const cd = (S.flags.mintNext ?? 0) - S.day, pb = printBlock(S);
  return `<div class="ind"><div class="h"><b class="tt" data-tip="t:mint">Mint and credit</b><span class="small" style="margin:0">${cd > 0 ? `Can change again in ${cd > YEAR ? `${Math.ceil(cd / YEAR)} years` : days(cd)}` : ''}</span></div>
    <div class="seg" role="group" aria-label="Mint and credit">${MINT_LIST.map((m) => `<button data-a="mint" data-to="${m}" data-tip="t:mint_${m}" aria-pressed="${S.mint === m}"${dis(S.mint !== m && !!mintBlock(S, m))}>${MINT[m].name}${S.mint === m ? '' : `<small>${MINT_COST} authority</small>`}</button>`).join('')}</div>
    <p class="small">${lk(MINT[S.mint].desc)} After a change it stays for ${MINT_LOCK} years.</p>
    ${S.mint === 'state' ? `<div class="btns"><button data-a="print" data-tip="t:inflation"${dis(!!pb)}${pb ? ` title="${esc(pb)}"` : ''}>Print ${PRINT_STEP} cr (+${r1(PRINT_STEP * INFL_PER_CR)}% inflation)</button><span class="small">${printed(S)} of ${PRINT_MAX} cr printed this year</span></div>` : ''}
    ${S.infl >= 0.1 ? `<p class="small tt" data-tip="t:inflation">Inflation ${r1(S.infl)}%: half of it will be gone next year.</p>` : ''}</div>`;
}

/** The fuel sector: who runs the depots that fuel warships. */
function depots(S: GameState) {
  const cd = (S.flags.fuelNext ?? 0) - S.day;
  return `<div class="ind"><div class="h"><b class="tt" data-tip="t:fuel">Fuel</b><span class="small" style="margin:0">${cd > 0 ? `Can change again in ${cd > YEAR ? `${Math.ceil(cd / YEAR)} years` : days(cd)}` : ''}</span></div>
    <div class="seg" role="group" aria-label="Fuel">${FUEL_LIST.map((m) => `<button data-a="fuel" data-to="${m}" data-tip="t:fuel_${m}" aria-pressed="${S.fuel === m}"${dis(S.fuel !== m && !!fuelBlock(S, m))}>${FUEL[m].name}${S.fuel === m ? '' : `<small>${FUEL_COST} authority</small>`}</button>`).join('')}</div>
    <p class="small">${lk(FUEL[S.fuel].desc)} After a change it stays for ${FUEL_LOCK} years.</p></div>`;
}

/** The communications sector: who runs the news relays. */
function relays(S: GameState) {
  const cd = (S.flags.commsNext ?? 0) - S.day;
  return `<div class="ind"><div class="h"><b class="tt" data-tip="t:comms">Communications</b><span class="small" style="margin:0">${cd > 0 ? `Can change again in ${cd > YEAR ? `${Math.ceil(cd / YEAR)} years` : days(cd)}` : ''}</span></div>
    <div class="seg" role="group" aria-label="Communications">${COMMS_LIST.map((m) => `<button data-a="comms" data-to="${m}" data-tip="t:comms_${m}" aria-pressed="${S.comms === m}"${dis(S.comms !== m && !!commsBlock(S, m))}>${COMMS[m].name}${S.comms === m ? '' : `<small>${COMMS_COST} authority</small>`}</button>`).join('')}</div>
    <p class="small">${lk(COMMS[S.comms].desc)} After a change it stays for ${COMMS_LOCK} years.</p></div>`;
}

/** The emigration sector: who may leave, and where they go. */
function emigration(S: GameState) {
  const cd = (S.flags.emigNext ?? 0) - S.day, M = S.migr;
  return `<div class="ind"><div class="h"><b class="tt" data-tip="t:emigration">Emigration</b><span class="small" style="margin:0">${cd > 0 ? `Can change again in ${cd > YEAR ? `${Math.ceil(cd / YEAR)} years` : days(cd)}` : ''}</span></div>
    <div class="seg" role="group" aria-label="Emigration">${EMIGS.map((m) => `<button data-a="emig" data-to="${m}" data-tip="t:emig_${m}" aria-pressed="${S.emig === m}"${dis(S.emig !== m && !!emigBlock(S, m))}>${EMIG[m].name}${S.emig === m ? '' : `<small>${EMIG_COST} authority</small>`}</button>`).join('')}</div>
    <p class="small">${lk(EMIG[S.emig].desc)} After a change it stays for ${EMIG_LOCK} years.</p>
    <p class="small dim">Last year: ${r1(M.moved)}m moved between your worlds${M.room >= 0.05 ? ` (${r1(M.room)}m of them seeking room)` : ''} · ${r1(M.left)}m left the realm · ${r1(M.came)}m arrived.</p></div>`;
}

function treasury(S: GameState) {
  const owedOst = S.loans.reduce((a, L) => a + L.left, 0), owedB = S.bonds.reduce((a, b) => a + b.amt, 0), why = ostRefusal(S);
  const r = ostRate(S), room = bondRoom(S), yrs = (d: number) => (d < YEAR ? `${Math.max(0, d)} days` : `${Math.round(d / YEAR)} year${d >= 1.5 * YEAR ? 's' : ''}`);
  const bonds = S.bonds.map((b) => `<div class="row"><span>${r0(b.amt)} cr at ${r1(b.rate * 100)}%, due in ${yrs(b.due - S.day)}</span><button class="mini" data-a="redeem" data-b="${b.id}"${dis(avail(S) < b.amt)}>Repay</button></div>`).join('');
  return `<h3>Treasury</h3>
    <h4 class="tt" data-tip="t:overflow">Unspent budget goes to</h4>
    <div class="seg">${OVERFLOWS.map((o) => `<button data-a="overflow" data-to="${o}" aria-pressed="${S.overflow === o}">${OVERFLOW[o].name}</button>`).join('')}</div>
    <p class="small">${esc(OVERFLOW[S.overflow].does)} Whatever it can't use goes to the reserve.${S.overflow === 'navy' ? ` ${r0(S.navyFund)} of ${armsTerms(S).c} cr saved toward the next warship.` : ''}</p>
    <div class="row"><span class="tt" data-tip="reserve">Reserve</span><span>${r0(S.reserve)} cr · used when the budget runs out</span></div>
    <div class="row"><span class="tt" data-tip="t:advance">Advanced this year</span><span>${S.adv} cr · repay ${r0(S.adv * 1.3)}</span></div>
    <div class="btns"><button data-a="adv"${dis(S.adv >= 120)}>Advance 60 from next year</button></div>
    <h4>Debt</h4>
    <div class="row"><span class="tt" data-tip="debt">Everything you owe</span><span>${r0(totalDebt(S))} cr · ${r0(debtService(S))} cr a year</span></div>
    <div class="row"><span class="tt" data-tip="credit">Your credit: new bonds would pay</span><span>${r1(bondRate(S) * 100)}% a year</span></div>
    <div class="sub-rows">${rowsF(creditPress(S), (v) => `${v >= 0 ? '+' : '−'}${r1(Math.abs(v) * 100)}%`)}</div>
    <h4 class="tt" data-tip="t:meridian">Meridian's credit line</h4>
    <div class="row"><span class="tt" data-tip="mer-debt">Owed to Meridian</span><span>${r0(S.debt)} cr${S.debt ? ` · ${pct(rate(S))}% a year` : ''}</span></div>
    <div class="btns"><button data-a="loan"${dis(creditFrozen(S))}>${creditFrozen(S) ? "Credit frozen" : "Borrow 100"}</button><button data-a="repay"${dis(S.debt < 1 || avail(S) < 1)}>Repay 50</button></div>
    <p class="small">Borrow or repay whenever you like. The rate rises the more you owe Meridian, and the debt gives it leverage over you.</p>
    <h4 class="tt" data-tip="t:ostloan">House Ostrevan's loans</h4>
    <div class="row"><span>Owed to House Ostrevan</span><span>${r0(owedOst)} cr${S.loans.length ? ` · ${r0(ostCost(S))} cr a year` : ''}</span></div>
    <div class="btns"><button data-a="ostLoan"${dis(!!why)}>Borrow ${OST_LOAN} at ${r1(r * 100)}%: ${r0(instalment(OST_LOAN, r, OST_YEARS))} cr a year for ${OST_YEARS} years</button></div>
    ${why ? `<p class="small">${esc(why)}</p>` : ''}
    <h4 class="tt" data-tip="t:bonds">Treasury bonds</h4>
    <div class="row"><span>Sold to your people</span><span>${r0(owedB)} cr${S.bonds.length ? ` · interest ${r0(bondCost(S))} cr a year` : ''}</span></div>
    ${bonds}
    <div class="btns"><button data-a="bonds"${dis(room < BOND_BLOCK)}>Sell ${BOND_BLOCK} cr of ${BOND_YEARS}-year bonds at ${r1(bondRate(S) * 100)}%</button></div>
    <p class="small">Your people will buy ${room} cr more this year. Bonds pay interest every year and the whole sum when they fall due; then you repay or roll them over at whatever your credit is by then.</p>`;
}

const RP: Record<string, string> = { duty: 'Trade duties', mono: 'Shipyard monopoly fees', arms: 'State arms sales', head: 'Head tax', tribute: 'Tribute' };
/** What a colony sends you, by source, and what its governor keeps once an audit has shown it. */
function remits(c: Sys, E: Econ) {
  const id = c.id, L = Object.entries(E.rp[id] || {}).filter((x) => x[1] >= 0.5).map(([k, v]) => ({ t: RP[k], v }));
  // The component amounts are already net of any skimming, shown separately after audit.
  return L.length ? `<div class="sub-rows">${rowsF(L, (v) => `${v < 0 ? '−' : ''}${r0(Math.abs(v))} cr`)}</div>` : '';
}

/** At war with its owner: carry the war to this world, or why not. */
function invadeCard(S: GameState, id: number) {
  const why = invadeBlock(S, id), s = sys(S, id), w = S.war!;
  if (w.held.includes(id)) return `<p class="tt" data-tip="t:conquest">You hold ${esc(s.name)}. ${esc(EMPIRES[w.enemy].short)} may cede it at the peace if you win the war.</p>`;
  const here = fleetAt(S) === id;
  return `<p class="small">${lk(`Its people would defend it with strength ${r1(defenders(s))}, alongside ${S.neighbours[w.enemy].ships} warships.`)}</p>
    <div class="btns"><button data-a="fleet" data-id="${id}" data-tip="t:conquest"${why || here ? ' disabled' : ''}${why ? ` title="${esc(why)}"` : ''}>${here ? 'The navy is here: the next battle is an assault' : `Carry the war to ${esc(s.name)} (${fleetEta(S, id)} days)`}</button></div>${why ? `<p class="small">${esc(why)}</p>` : ''}`;
}

/** A world of another realm, or a free world. Its annual budget, strategy and diplomatic options. */
function realmPanel(S: GameState, r: RealmWorld) {
  const row = (a: string, b: string) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;

  if (!r.emp || r.emp === 'hearth') return `<div class="card"><div class="who"><span>Free world</span></div><h2>${esc(r.name)}</h2><p>${esc(r.desc ?? '')}</p>
    ${row('Population', `about ${mil(r.pop)} million`)}${peoples(S, sys(S, r.id))}${row('Belongs to', 'no empire')}</div>`;
  const g = S.neighbours[r.emp];
  const block = declarationBlock(S, g.id);
  const dispute = block ? esc(block) : `<button data-a="declare" data-e="${g.id}">Challenge at ${esc(frontier(S, g.id).name)} (20 authority, 60 cr)</button>`;
  const rp = relPress(S, g), P = POLICY[g.policy];
  const policy = g.review > S.day ? `<p data-tip="emp:${g.id}"><b>${P.name}</b> until year ${Math.floor(g.review / YEAR) + 1}: it ${P.does}.</p>`
    : '<p>Its government chooses its policy when this year\'s budget closes.</p>';
  const later = `<h3 data-tip="emp:${g.id}">Relations ${r0(g.relations)}/100 · ${sg(sumP(rp))} a year</h3>
    ${rp.length ? `<div class="sub-rows">${rows(rp)}</div>` : '<p class="small">Frozen while you are at war with it.</p>'}
    ${warRisk(S, g) ? `<p class="neg tt" data-tip="t:war">${esc(warRisk(S, g)!)}</p>` : ''}
    ${g.grudges.length ? `<details><summary>What it remembers</summary>${g.grudges.map((x) => `<p class="small">Year ${Math.floor(x.day / YEAR) + 1}: ${esc(x.t)} (${x.v})${S.day - x.day >= 10 * YEAR ? ', long ago' : ''}</p>`).join('')}</details>` : ''}
    ${policy}
    <p>${g.ships} warships · ${r0(g.cash)} cr held. ${esc(g.decision)}</p>
    <h3>Its relations with the others</h3><div class="sub-rows">${others(g.id).map((x) => {
      const t = tie(S, g.id, x), c = t.rel >= 55 ? 'pos' : t.rel < 35 ? 'neg' : '';
      return `<div class="row tt" data-tip="tie:${g.id}-${x}"><span>${esc(EMPIRES[x].short)}${borders(g.id, x) ? ' · neighbour' : ''}</span><span><b class="${c}">${r0(t.rel)}</b>${t.pact ? ' · treaty' : ''}${t.nap ? ' · pact' : ''}</span></div>`;
    }).join('')}</div>
    <div class="btns"><button data-a="diplomacy" data-e="${g.id}" data-order="mission"${dis(S.war?.enemy === g.id || S.day < g.missionReady || avail(S) < dispatchCost)}>Embassy (60 cr, +15 relations)</button>
    ${g.treaty ? `<button data-a="diplomacy" data-e="${g.id}" data-order="withdraw">Leave treaty (−20 relations, lose ${tradeIncome(S, g)} cr a year)</button>`
      : `<button data-a="diplomacy" data-e="${g.id}" data-order="trade"${dis(!canTrade(S,g))}>Trade (55 relations, 10 authority, +${tradeIncome(S, g)} cr a year)</button>`}
    ${g.nap ? `<button data-a="diplomacy" data-e="${g.id}" data-order="leave_nap" data-tip="t:nap">Give notice on the pact (−10 relations, ends in a year)</button>`
      : `<button data-a="diplomacy" data-e="${g.id}" data-order="nap" data-tip="t:nap"${dis(!canNap(S, g))}>Non-aggression pact (${NAP_AT} relations, ${NAP_COST} authority)</button>`}
    ${g.lanes ? `<button data-a="diplomacy" data-e="${g.id}" data-order="close_lanes" data-tip="t:lane_access">Close your lanes to it (−5 relations)</button>`
      : `<button data-a="diplomacy" data-e="${g.id}" data-order="lanes" data-tip="t:lane_access"${dis(!canOpenLanes(g))}>Open your lanes (treaty, ${LANES_AT} relations, ${transit({ ...g, lanes: true })} cr a year in tolls)</button>`}</div>
    <p data-tip="t:war">Border war · ${dispute}</p>`;
  const I = EMPIRES[r.emp], W = foreignColonies(S, r.emp), pop = W.reduce((a, x) => a + x.pop, 0), claims = emptyClaims(S, r.emp).length;
  return `<div class="card"><div class="who"><span style="color:${I.color}">${!r.pop ? `Unsettled world claimed by ${esc(midName(r.emp))}` : `${r.cap ? 'Capital' : 'World'} of ${esc(midName(r.emp))}`}</span></div><h2>${esc(r.name)}</h2>${r.desc ? `<p>${esc(r.desc)}</p>` : ''}
    ${r.pop && S.war?.enemy === r.emp ? invadeCard(S, r.id) : ''}
    ${r.pop ? row('Population', `about ${mil(r.pop)} million`) + peoples(S, sys(S, r.id)) : `<p>${lk(`No one lives here. ${I.name} claims it as part of the old Hegemony's territory, but has not settled it.`)}</p>`}</div>
    <div class="card"><h2 style="color:${I.color}" data-tip="emp:${r.emp}">${esc(I.name)}</h2><p>${lk(I.desc)}</p>
    ${row('Government', esc(I.gov))}${row('Peoples', esc(I.peoples))}${COS.some((co) => tradesIn(co, g.id)) ? `<div class="row tt" data-tip="abroad:${COS.find((co) => tradesIn(co, g.id))}"><span>Your companies here</span><span>${COS.filter((co) => tradesIn(co, g.id)).map((co) => CO[co].short).join(', ')}</span></div>` : ''}${row('Worlds settled', `${W.length}, about ${mil(pop)} million people`)}${row('Unsettled worlds it claims', `${claims}`)}
    ${(['ships', 'lanes', 'arms'] as const).map((k) => row(IND[k], MODE_LABEL[I.ind[k]])).join('')}${row('<span class="tt" data-tip="t:mint">Mint and credit</span>', MINT[I.ind.mint].name)}${g.infl >= 0.5 ? row('Inflation', `${r1(g.infl)}%`) : ''}
    <div class="row tt" data-tip="ftar:${g.id}"><span>Tariff</span><span>${foreignTariff(g)}%${tariffOnYou(S, g) > foreignTariff(g) ? `, ${tariffOnYou(S, g)}% on your goods` : ''}</span></div>
    ${outlook(g.id).traits.map((t) => `<p class="small">${lk(t)}</p>`).join('')}${later}</div>`;
}

/** A world's gateway: lit, on its way, or a button to send one, naming the gateway it would link to. */
function gateBtn(S: GameState, s: Sys) {
  if (s.k === 'haven') return '';
  if (s.gate) return '<button disabled data-tip="t:gate">Gateway lit</button>';
  const v = gateBound(S, s.id);
  if (v) return `<button disabled data-tip="t:gate">${OWNER_NAME[v.by]} gateway arrives in ${days(v.arrive - S.day)}</button>`;
  const why = gateBlock(S, s.id), near = nearestGate(S, s.id), eta = GATE_OUTFIT + fleetRoute(S, 0, s.id).days;
  const wakes = trunkWakes(S, s.id).some((w) => w !== near);
  return `<button data-a="gateway" data-id="${s.id}" data-tip="t:gate"${dis(!!why || avail(S) < GATE_COST)}${why ? ` title="${esc(why)}"` : ''}>Send a gateway (${GATE_COST} cr, ${days(eta)})${near && !why ? `: links to ${esc(near.name)}${wakes ? ' and the Old Trunk' : ''}` : ''}</button>`;
}

const LANE_BY: Record<string, string> = { state: 'State', ind: 'Haulers', ...Object.fromEntries(COS.map((co) => [co, CO[co].short])) };
/** The lanes at a system, lit and dark, with what keeps each one up and what you can do about it. */
function laneCard(S: GameState, E: Econ, s: Sys) {
  const L = S.lanes.filter((l) => l.a === s.id || l.b === s.id), D = S.dark.filter((d) => d.a === s.id || d.b === s.id);
  if (!L.length && !D.length) return '';
  const lit = L.map((l) => {
    const o = sys(S, l.a === s.id ? l.b : l.a), u = upkeep(S, E, l);
    const ctl = l.o === 'state' ? `<button data-a="maintain" data-x="${l.a}" data-y="${l.b}" data-keep="${l.keep === false}">${l.keep === false ? 'Maintain it again' : 'Stop maintaining'}</button>` : '';
    return `<div class="obl"><div><b class="tt" data-tip="lane:${laneKey(l)}">To ${esc(o.name)}</b> <span class="chip${u.paid ? ' ok' : ''}">${LANE_BY[l.o]} · ${l.cond < 100 ? `condition ${l.cond}` : 'in repair'}</span>
      <div class="s">${esc(u.paid ? u.why : `${u.why} Dark in ${yearsLeft(l)} ${yearsLeft(l) === 1 ? 'year' : 'years'}.`)}${l.o !== 'state' ? ` Tolls ${laneTolls(E, l).toFixed(1)} cr a year.` : ''}</div></div><div>${ctl}</div></div>`;
  }).join('');
  const dark = D.map((d) => {
    const o = sys(S, d.a === s.id ? d.b : d.a), why = relightBlock(S, d.a, d.b), trunk = TRUNK_LANES.some(([a, b]) => (a === d.a && b === d.b) || (a === d.b && b === d.a));
    return `<div class="obl"><div><b class="tt" data-tip="t:dark">To ${esc(o.name)}</b> <span class="chip">Dark${trunk ? ' · the Old Trunk' : ''}</span><div class="s">${esc(why ?? `Both ends have gateways: it can be relit for ${RELIGHT_COST} cr.`)}</div></div>
      <div>${why ? '' : `<button data-a="relight" data-x="${d.a}" data-y="${d.b}"${dis(avail(S) < RELIGHT_COST)}>Relight (${RELIGHT_COST} cr)</button>`}</div></div>`;
  }).join('');
  return `<div class="card"><h3 class="tt" data-tip="t:decay">Lanes</h3>${lit}${dark}</div>`;
}

/** A world's type and how full it is, with the tooltip that explains both. */
const worldRow = (s: Sys) => `<div class="row"><span class="tt" data-tip="world:${s.id}">${WORLDS[s.wt].name}</span><span>room for ${s.room}m${s.pop ? ` · ${pct(s.pop / s.room)}% full` : ''}</span></div>`;
/** The colony ship card for an unsettled world of yours, or another empire's claim within reach. */
function colonyCard(S: GameState, ui: UI, s: Sys, fleetBtn: string) {
    const v = voyage(S, s.id), chartered = S.ind.colonies === 'charter', noGate = gateBlock(S, s.id);
    const cg = { col: true, kit: ui.cargo.kit, gate: ui.cargo.gate && !noGate, who: settlersBlock(S, ui.cargo.who ?? 'human') ? 'human' as const : ui.cargo.who ?? 'human' }, cost = cargoCost(S, cg), short = cost - avail(S), near = nearestGate(S, s.id);
    const wakes = trunkWakes(S, s.id).filter((w) => w !== near).map((w) => w.name);
    const who = cg.who ?? 'human', hs = WORLDS[s.wt];
    const ship = `<h4 class="tt" data-tip="t:colony">Colony ship</h4>
      <div class="seg" role="group" aria-label="Settlers">${SETTLERS_LIST.map((w) => `<button data-a="settlers" data-w="${w}" data-tip="t:settlers_${w}" aria-pressed="${who === w}"${dis(!!settlersBlock(S, w))}>${SETTLERS[w].name}<small>${SETTLERS[w].extra ? `${SETTLERS[w].extra > 0 ? '+' : '−'}${Math.abs(SETTLERS[w].extra)} cr` : `${colonyCost(S)} cr`}</small></button>`).join('')}</div>
      <p class="small">${lk(`${SETTLERS[who].name} on ${art2(hs.name.toLowerCase())}: they would grow at ${Math.round((SETTLERS[who].groups.reduce((a, x) => a + x.share * (thrives(s.wt, x) ? 1 : hs.grow), 0)) * 100)}% of the usual pace${who === 'antari' ? ', and more slowly still, since the Antar breed slowly' : ''}.${settlersBlock(S, 'antari') ? ` ${settlersBlock(S, 'antari')}` : ''}`)}</p>
      <div class="seg">
<button data-a="cargo" data-k="kit" aria-pressed="${cg.kit}">Materials<small>+${KIT_COST} cr</small></button>
        <button data-a="cargo" data-k="gate" data-tip="t:gate" aria-pressed="${cg.gate}"${dis(!!noGate)}>Gateway<small>+${GATE_COST} cr</small></button></div>
      <p class="small">${lk(`${r1(COLONISTS * (cg.kit ? KIT_POP : 1))} million colonists${cg.kit ? ', with materials to build: support needed for ' + KIT_SUPPORT_YEARS + ' years, not ' + COLONY_SUPPORT_YEARS : ''}. ${
        cg.gate ? `Its gateway will link to ${near?.name}${wakes.length ? `, and wake the Old Trunk to ${wakes.join(' and ')}` : ''}.` : noGate && !s.gate ? esc(noGate) : 'Without a gateway the colony gets no lane: ships and trade reach it slowly until one is lit.'}`)}</p>`;
    const claim = s.k === 'foreign', blocked = claim && s.found < 0 ? claimBlock(S, s) : undefined;
    const head = claim ? `<h3>Settle it</h3><p class="small">${lk(blocked ?? `Settling another empire's claim costs ${CLAIM_ANGER} relations with ${midName(s.owner as EmpId)}, whoever's colonists land.`)}</p>`
      : `<div class="who"><span>Unsettled world</span></div><h2>${esc(s.name)}</h2><p>${esc(s.desc)}</p>${worldRow(s)}`;
    if (blocked) return `<div class="card">${head}</div>`;
    return `<div class="card">${head}
      ${s.found >= 0 ? `<div class="row"><span>Colonists sent by ${FOUNDER[s.by ?? 'state']} land in</span><span>${days(s.found - S.day)}</span></div>` : `
      ${chartered ? '' : ship}
      <div class="row"><span class="tt" data-tip="t:colony">This colony ship</span><span>${cost} cr now</span></div>
      <div class="row"><span>Then, for ${cg.kit ? KIT_SUPPORT_YEARS : COLONY_SUPPORT_YEARS} years</span><span>${COLONY_SUPPORT} cr a year</span></div>
      <div class="row"><span>Colonists land after</span><span>${days(v)}</span></div>
      <div class="row"><span>How productive its people will be</span><span>${s.prod || claimProd(s.id)}× a worker at Hearth</span></div>`}
      <div class="btns">${s.found < 0 && !chartered ? `<button data-a="colonize" data-id="${s.id}" data-kit="${cg.kit}" data-gate="${cg.gate}" data-who="${cg.who ?? 'human'}"${dis(short > 0 || !!settlersBlock(S, cg.who ?? 'human'))}>Launch the colony ship (${cost} cr)</button>` : ''}${s.found >= 0 ? gateBtn(S, s) : ''}${fleetBtn}</div>
      ${s.found < 0 && chartered ? `<p class="small">${lk(`Colonization is chartered to ${CO[holder(S, 'colonies')!].name}: only it may found a colony here, with its own money, when it can afford to.`)}</p>`
      : s.found < 0 ? `<p class="small">${lk((S.ind.colonies === 'open' ? 'Colonization is open: the companies and free settlers may get here first. ' : '') + (short > 0 ? `You have ${avail(S)} cr, counting the reserve: ${short} cr short. Borrow it (Ostrevan loans, treasury bonds or Meridian) or take an advance; the Treasury card on the Chancery tab has all of them.` : `You have the money. The colonists would land in ${days(v)}, loyal, and grow fast.`))}</p>` : ''}</div>`;
}

function system(S: GameState, ui: UI, E: Econ) {
  const s0 = S.sys[ui.sel];
  return systemBody(S, ui, E) + (s0 && local(S, s0.id) && s0.k !== 'haven' ? laneCard(S, E, s0) : '');
}
function systemBody(S: GameState, ui: UI, E: Econ) {
  const rw = local(S, ui.sel) ? undefined : foreignWorld(S, ui.sel), fs = S.sys[ui.sel];
  if (rw) return realmPanel(S, rw) + (fs && isClaim(fs) && (fs.found >= 0 || nearestHeld(S, fs).d <= REACH * 1.5) ? colonyCard(S, ui, fs, '') : '');
  const s = sys(S, ui.sel), F = S.fleet, here = fleetAt(S) === s.id, heading = F.path.length && F.path[F.path.length - 1] === s.id;
  const fleetBtn = here ? '<button disabled>The fleet is here</button>'
    : heading ? `<button disabled>Fleet arriving in ${days(fleetEta(S, s.id))}</button>`
    : `<button data-a="fleet" data-id="${s.id}">Send the fleet (${days(fleetEta(S, s.id))})</button>`;
  const laneBtn = s.k === 'wild' && s.found < 0 ? '' : gateBtn(S, s);
  const cool = S.day < S.foughtUntil;
  if (s.k === 'cap') {
    const a = armsTerms(S);
    return `<div class="card"><div class="who"><span>Capital</span></div><h2>${esc(s.name)}</h2><p>${esc(s.desc)}</p>
      <div class="row"><span>Population</span><span>${r1(s.pop)}m</span></div>${worldRow(s)}${peoples(S, s)}<div class="row"><span>Output</span><span>${r0(E.out[0])}</span></div>
      <div class="row"><span>Trade through Hearth</span><span>${r0(E.tv[0])}</span></div><div class="btns">${laneBtn}${fleetBtn}</div></div>
    <div class="card"><h3>The navy</h3><div class="big" data-tip="fleet"><b>${r1(fleetStr(S))}</b><span class="dim">strength</span></div>
      <div class="row"><span>Warships (${F.ships.length})</span><span>${r1(hullStr(S))}</span></div>
      <div class="row"><span>Levied crews</span><span>${r1(levyStr(S))}</span></div>
      ${mercStr(S) ? `<div class="row"><span>Mercenaries (${days(S.mercs.until - S.day)} left)</span><span>${S.mercs.str}</span></div>` : ''}
      <div class="row"><span>Position</span><span>${F.path.length ? `To ${esc(sys(S, F.path[F.path.length - 1]).name)}, ${days(fleetEta(S, F.path[F.path.length - 1]))}` : esc(sys(S, F.at).name)}</span></div>
      <div class="btns"><button data-a="ship"${dis(avail(S) < a.c)}>Commission a warship (${a.c} cr)</button>${S.ind.arms === 'open' ? `<button data-a="mercs"${dis(avail(S) < 70)}>Hire mercenaries (70 cr, 3 years)</button>` : ''}</div>
      <p class="small">Each warship costs 5 cr a year. Under the current arms policy a new hull has ${pct(a.q)}% quality.</p></div>`;
  }
  if (s.k === 'haven') {
    const p = S.pir.str, PP = pirPress(S, E), g = sumP(PP);
    return `<div class="card"><div class="who k-pir"><span>Pirate haven</span></div><h2>${esc(s.name)}</h2><p>${esc(s.desc)}</p>
      <div class="big" data-tip="pir"><b>${r1(p)}</b><span class="dim">pirate strength</span></div>
      ${rows(PP)}<div class="row"><span><b>Growth</b></span><span><b>${sg(g)} a year</b></span></div>
      <p class="small" data-tip="t:maw">${patrolReport(S)} Resupply at Hearth or a member colony. Sail to a pirate camp to disperse it.</p>
      <div class="btns">${fleetBtn}${here ? `<button data-a="assault"${dis(cool || p < 2 || !F.ships.length || pirateBase(S).k !== 'haven')}>${p < 2 ? 'Nothing to storm' : cool ? 'Regrouping' : `Assault the Maw (${pct(assaultOdds(S))}% odds)`}</button>` : ''}</div></div>`;
  }
  if (s.k === 'site') {
    const conn = S.lanes.some((l) => l.a === s.id || l.b === s.id);
    return `<div class="card"><div class="who"><span>Unclaimed system · ${esc(s.res)}</span></div><h2>${esc(s.name)}</h2>
      <p>${s.dev && s.dev !== 'state' ? `${CO[s.dev].name} runs works here. Its output trades through your cluster and pays duties.` : s.dev === 'state' ? 'A state outpost. It pays you 12 cr a year directly, and its output trades.' : conn ? 'Connected by a lane, so it can be developed. A company will do it if it has the cash; you can do it first.' : 'Nobody will develop it until a lane reaches it.'}</p>
      ${s.dev ? `<div class="row"><span>Output</span><span>${r0(E.out[s.id])}</span></div><div class="row"><span>Trade</span><span>${r0(E.tv[s.id])}</span></div>` : ''}
      <div class="btns">${!s.dev ? `<button data-a="develop" data-id="${s.id}"${dis(!conn || avail(S) < 110)}>Found a state outpost (110 cr)</button>` : ''}${laneBtn}${fleetBtn}</div></div>`;
  }
  if (s.k === 'wild') return colonyCard(S, ui, s, fleetBtn);
  if (s.unaligned) return `<div class="card"><h2>${esc(s.name)}</h2><p data-tip="t:colony">Free settlement · ${r1(s.pop)}m people. It trades with you but pays no taxes and adds no standing. The assembly must agree to join.</p>
    <div class="btns"><button data-a="accession" data-id="${s.id}">Request terms</button>${fleetBtn}${laneBtn}</div></div>`;
  const c = s, P = pressures(S, c, E), d = sumP(P), T = c.gov.known || c.gov.trait !== 'corrupt' ? TRAIT[c.gov.trait] : TRAIT.hidden;
  const obl = OBLS.map((o) => {
    const inC = c.compact[o], imp = imposed(S, c, o), neg = `<button data-a="neg" data-id="${c.id}" data-o="${o}"${dis(S.auth < AUTH_COST.negotiate)}>Negotiate</button>`;
    let ctl = '';
    if (!c.sec && !mayImpose(c, o)) ctl = `<span class="dim small">Not on its rung</span>`;
    else if (!c.sec) {
      if ((IMPOSABLE as Obl[]).includes(o)) ctl = `<button data-a="imp" data-id="${c.id}" data-o="${o}">${c.imp[o as Imposable] ? 'Lift' : 'Impose'}</button>${inC ? '' : ' ' + neg}`;
      else if (!inC) ctl = neg;
    }
    return `<div class="obl"><div><b class="tt" data-tip="t:${o}">${OBL[o]}</b> <span class="chip${inC ? ' ok' : ''}">${inC ? 'In compact' : 'Not in compact'}</span><div class="s">${o === 'aid' || o === 'appoint' ? (inC ? 'Agreed' : 'Not agreed') : imp ? (inC ? 'Imposed, accepted' : 'Imposed, resented') : 'Not imposed'}${o === 'duty' && c.free ? ' · free port' : ''}. ${OBL_DESC[o]}</div></div><div>${ctl}</div></div>`;
  }).join('');
  return `<div class="card"><div class="who"><span>${c.sec ? 'Independent since rebellion' : c.min ? 'Colony · Antari' : 'Colony'}${c.by && c.by !== 'state' ? ` · founded by ${FOUNDER[c.by]}` : ''}</span></div><h2>${esc(c.name)}</h2><p>${lk(c.desc)}</p>
    <div class="row"><span>Population · output</span><span>${r1(c.pop)}m · ${r0(E.out[c.id])}</span></div>${worldRow(c)}${peoples(S, c)}
    <div class="row"><span>Trade</span><span>${r0(E.tv[c.id])}</span></div>
    <div class="row"><span class="tt" data-tip="t:remits">Remits to you</span><span>${r0(E.rm[c.id] || 0)} cr a year</span></div>
    ${remits(c, E)}
    ${militia(S, c) ? `<div class="row"><span class="tt" data-tip="t:militia">Colonial militia</span><span>${r1(militia(S, c))}</span></div>` : ''}
    ${c.rebels > 0.05 || c.sec ? `<div class="row"><span class="tt" data-tip="t:rebels">Rebels</span><span class="neg">${r1(c.rebels)}</span></div>` : ''}
    ${c.taken >= 0 && !c.sec ? `<div class="row"><span class="tt" data-tip="t:conquest">Taken in war</span><span>${c.claim ? `from ${esc(EMPIRES[c.claim].short)}, ` : ''}year ${Math.floor(c.taken / YEAR) + 1} · ${c.garrison ? 'garrisoned' : 'no garrison'}</span></div>` : ''}
    <div class="btns">${c.taken >= 0 && !c.sec ? `<button data-a="garrison" data-id="${c.id}" data-tip="t:conquest">${c.garrison ? 'Withdraw the garrison' : `Garrison it (${GARRISON_COST} cr a year)`}</button>` : ''}${!c.sec ? `<button data-a="grant" data-id="${c.id}" data-tip="t:relief"${dis(avail(S) < 40 || !grantVal(S, c))}>${grantLabel(S, c)}</button>` : ''}${fleetBtn}${laneBtn}${c.sec && here ? `<button data-a="restore" data-id="${c.id}"${dis(cool)}>${cool ? 'Regrouping' : `Restore by force (${pct(restoreOdds(S, c.id))}% odds)`}</button>` : ''}</div></div>
  ${c.sec ? '' : `<div class="card"><h3 class="tt" data-tip="t:goodwill">Goodwill</h3><div class="big" data-tip="gw:${c.id}"><b>${r0(c.gw)}</b><span class="${d >= 0 ? 'pos' : 'neg'}">${sg(d)} a year</span></div><div class="bar" style="margin:8px 0"><i style="width:${c.gw}%;background:${c.gw >= 55 ? 'var(--good)' : c.gw >= 30 ? 'var(--st)' : 'var(--pir)'}"></i></div>${rows(P)}
    <p class="small">Below 30, rebels start to arm. At 10 or less, with rebels stronger than the fleet there, the colony breaks away.</p></div>`}
  ${c.sec ? '' : ladderCard(S, c)}
  <div class="card"><h3 class="tt" data-tip="t:compact">The compact</h3><p class="small" style="margin-top:0"><span class="tt" data-tip="neg:${c.id}">Assembly consent ${r0(c.consent)}/100</span>. Negotiating costs ${AUTH_COST.negotiate} <span class="tt" data-tip="t:authority">authority</span>; <span class="tt" data-tip="neg:${c.id}">success chance now ${pct(negChance(S, c))}%</span>.</p>${obl}</div>
  <div class="card"><h3>Governor ${esc(c.gov.name)}</h3><p><b class="tt" data-tip="gov:${c.id}">${T[0]}.</b> ${lk(T[1])}</p>
    <p class="small" data-tip="gov:${c.id}">${ambition(c.gov)} · ${constituency(c.gov)} · local support ${c.gov.support}/3${c.gov.patron ? ` · backed by ${CO[c.gov.patron].short}` : ''}</p>
    <p class="small"><span class="tt" data-tip="t:term">${c.gov.term > S.day ? `Term ends in ${c.gov.term - S.day > YEAR ? ((y) => `${y} year${y === 1 ? '' : 's'}`)(Math.round((c.gov.term - S.day) / YEAR)) : days(c.gov.term - S.day)}` : 'Term ended: a successor is being chosen'}</span>${appointsGov(c) ? '' : ' · the colony elects its governor'}</p>
    ${c.gov.known && c.gov.skimming ? `<div class="row"><span>Skimming</span><span class="neg">${r0(E.sk[c.id] || 0)} cr a year</span></div>` : ''}
    <div class="btns">${appointsGov(c) ? '' : `<p class="small">${lk(`As ${art(c.rung)}, ${c.name} chooses its own governor. You can neither audit nor recall them.`)}</p>`}<button data-a="audit" data-id="${c.id}"${dis(c.gov.known || avail(S) < 25 || S.auth < AUTH_COST.audit || c.sec || !appointsGov(c))}>${c.gov.known ? 'Audited' : `Audit (25 cr, ${AUTH_COST.audit} authority)`}</button><button data-a="recall" data-id="${c.id}"${dis(S.auth < AUTH_COST.recall || c.sec || !appointsGov(c))}>Recall (${AUTH_COST.recall} authority)</button></div></div>
  <div class="card ledger"><h3>What ${esc(c.name)} remembers</h3>${c.ledger.length ? c.ledger.map((e) => `<p><span class="dim">Y${Math.floor(e.day / YEAR) + 1}</span> · ${esc(e.t)} <span class="${e.v >= 0 ? 'pos' : 'neg'}">${sg(e.v)}</span></p>`).join('') : '<p class="dim">Nothing yet.</p>'}</div>`;
}

/** Where a colony stands on the ladder of autonomy, and the moves you can make. */
function ladderCard(S: GameState, c: Sys) {
  const R = RUNGS[c.rung], up = tighter(c.rung), down = looser(c.rung), no = integrateBlock(S, c);
  const steps = (['core', 'chartered', 'autonomous', 'protectorate'] as const).map((r) => `<span class="tt chip${r === c.rung ? ' ok' : ''}" data-tip="t:rung_${r}">${RUNGS[r].name}</span>`).join(' ');
  return `<div class="card"><h3 class="tt" data-tip="t:ladder">Home rule</h3>
    <div class="row"><span class="tt" data-tip="t:rung_${c.rung}"><b>${R.name}</b></span><span class="dim">${R.gw ? `goodwill ${sg(R.gw)} a year` : ''}</span></div>
    <p class="small">${steps}${c.rung === 'puppet' ? ` · <span class="tt chip" data-tip="t:rung_puppet">Puppet</span>` : ''}</p>
    <p class="small">${lk(R.desc)}</p>
    <div class="btns">${up ? `<button data-a="integrate" data-id="${c.id}"${dis(!!no)}>${c.rung === 'puppet' ? 'Restore its own government' : `Integrate: ${RUNGS[up].name.toLowerCase()}`} (${INTEGRATE_COST} authority)</button>` : ''}${down ? `<button data-a="loosen" data-id="${c.id}">Grant home rule: ${RUNGS[down].name.toLowerCase()}</button>` : ''}</div>
    ${no && up ? `<p class="small dim">${esc(no)}</p>` : ''}</div>`;
}

/** Who lives on a world, largest people first, each with its mood. */
function peoples(S: GameState, s: Sys) {
  const L = s.groups.map((x, i) => ({ x, i })).sort((a, b) => b.x.share - a.x.share);
  return L.length ? `<div class="sub-rows">${L.map(({ x, i }) => {
    const m = mood(S, s, x), size = s.k === 'foreign' ? `about ${mil(groupSize(s, x))} million` : `${r1(groupSize(s, x))}m`;
    return `<div class="row tt" data-tip="grp:${s.id}-${i}"><span>${esc(groupName(x))}</span><span>${size}${s.k === 'foreign' ? '' : ` · mood <b class="${m >= 55 ? 'pos' : m < 30 ? 'neg' : ''}">${m}</b>`}</span></div>`;
  }).join('')}</div>` : '';
}

const AUTO_LABEL: Record<EventType, string> = { petition: 'A petition arrives', raid: 'Pirates raid', unrest: 'A colony falls into unrest', secession: 'A colony declares independence', year: 'A new year (budget) begins', info: 'Fleet arrivals and minor news' };
function logTab(S: GameState, ui: UI) {
  const by = new Map<number, typeof S.log>();
  for (const e of S.log) { const y = Math.floor(e.day / YEAR) + 1; if (!by.has(y)) by.set(y, []); by.get(y)!.push(e); }
  return `<div class="card"><h3>Pause automatically when…</h3>${(Object.keys(AUTO_LABEL) as EventType[]).map((k) => `<label class="check"><input type="checkbox" data-auto="${k}"${ui.auto[k] ? ' checked' : ''}> ${AUTO_LABEL[k]}</label>`).join('')}
    <label class="check"><input type="checkbox" data-auto="quietCharters"${ui.auto.quietCharters ? ' checked' : ''}> Keep new charter offers in Council without pausing or showing a popup. Renewals still follow the petition setting.</label>
    <label class="check"><input type="checkbox" data-guide="1"${ui.hints ? ' checked' : ''}> Show hints for a first game</label>
    <label class="check"><input type="checkbox" data-tiplock="1"${ui.autoLock ? ' checked' : ''}> Lock tooltips by themselves after a second (if your mouse has no wheel to click)</label>
    <div class="btns"><button data-a="hintsagain">Show all hints again</button>${ui.ask ? '<button data-a="reset">Yes, start over</button><button data-a="noreset">Keep playing</button>' : '<button data-a="ask">Start a new game</button>'}</div></div>`
    + ([...by.entries()].map(([y, L]) => `<div class="card brief"><h3>Year ${y}</h3>${L.map((e) => `<p class="${e.k}"><span class="dim">Day ${e.day % YEAR}</span> · ${esc(e.t)}</p>`).join('')}</div>`).join('') || '<p class="dim">Nothing has happened yet.</p>');
}

export function overModal(S: GameState) {
  const o = S.over!, s = o.st;
  return `<div class="card" role="dialog" aria-modal="true" aria-labelledby="ovt"><div class="who"><span>Year ${Math.min(yearOf(S), S.years)}</span></div><h2 id="ovt">${esc(o.t)}</h2><p>${esc(o.x)}</p>
    <div class="big" style="margin:10px 0" data-tip="standing"><b>${s.score}</b><span class="dim">standing</span></div>${spark(S)}
    <div class="row"><span>Cluster output</span><span>${s.gdp}</span></div><div class="row"><span>Colonies still held</span><span>${s.held} of ${cols(S).length}</span></div>
    <div class="row"><span>Average goodwill</span><span>${s.avg}</span></div><div class="row"><span>Debt</span><span>${s.debt} cr</span></div>
    <div class="btns"><button class="play" data-a="reset">Play again</button><button data-a="view">Look at the map</button></div></div>`;
}
