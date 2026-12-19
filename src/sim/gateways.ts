// Hyperlanes are built by lighting gateways, like a railroad growing one station at a time. A ship carries a gateway
// to a world; when it arrives the gateway is lit and linked to the nearest other lit gateway. Colony ships have three
// slots: colonists, construction materials and a gateway.
import { CO, COS, COLONY_OUTFIT, FLEET_SPEED, YEAR } from './data';
import { addLane, colonyCost, dist, fleetRoute, holder, laneOf, note, sys } from './core';
import type { CoId, Econ, GameState as G, Owner, Sys } from './types';
import { beaconLit } from './antar';
import { isClaim } from './claims';
import { SETTLERS, type Settlers } from './peoples';

/** A gateway, ready to light. */
export const GATE_COST = 120;
/** Construction materials: the colony starts with half as many people again and needs support for half as long. */
export const KIT_COST = 150;
export const KIT_POP = 1.5;
export const KIT_SUPPORT_YEARS = 5; // used in core.settlerCost
/** A gateway ship needs less outfitting than a colony ship. */
export const GATE_OUTFIT = 30;

export interface Cargo { col: boolean; kit: boolean; gate: boolean; who?: Settlers } // who: the settlers on a state colony ship (humans if not given)
export interface Voyage { id: number; by: Owner; from: number; to: number; cargo: Cargo; leave: number; arrive: number; path: number[] }

/** What an expedition costs you: colonists (less with a settlement office), construction materials, a gateway. */
export const cargoCost = (S: G, c: Cargo) => (c.col ? colonyCost(S) + SETTLERS[c.who ?? 'human'].extra : 0) + (c.kit ? KIT_COST : 0) + (c.gate ? GATE_COST : 0);
export const OWNER_NAME: Record<Owner, string> = { state: 'Your', ind: 'Independent', ...Object.fromEntries(COS.map((co) => [co, `${CO[co].short}'s`])) } as Record<Owner, string>;

/** Who may light gateways: under a state monopoly only you, under a charter only the holder, under an open market anyone. */
export function mayLight(S: G, by: Owner) {
  const m = S.ind.lanes;
  return m === 'open' || (m === 'state' ? by === 'state' : holder(S, 'lanes') === by);
}

/** The lit gateway nearest a world, which a new gateway there would link to. */
export function nearestGate(S: G, id: number): Sys | undefined {
  const s = sys(S, id);
  return S.sys.filter((o) => o.gate && o.id !== id && o.k !== 'haven' && o.k !== 'foreign').sort((a, b) => dist(a, s) - dist(b, s))[0];
}
/** Stretches of the Old Trunk a gateway here would wake: those whose other end already has a gateway. */
export const trunkWakes = (S: G, id: number) =>
  S.dark.filter((d) => d.a === id || d.b === id).map((d) => sys(S, d.a === id ? d.b : d.a)).filter((o) => o.gate);

/** A gateway ship already on its way to this world, if any. */
export const gateBound = (S: G, id: number) => S.voyages.find((v) => v.to === id && v.cargo.gate);

/** Why a gateway can't be sent to this world by this builder, or undefined if it can. */
export function gateBlock(S: G, id: number, by: Owner = 'state'): string | undefined {
  const s = S.sys[id];
  if (!s || (s.k === 'foreign' && !isClaim(s))) return 'That world belongs to another realm.';
  if (s.k === 'haven') return 'No one will light a gateway at the Maw.';
  if (s.gate) return 'A gateway already burns here.';
  if (gateBound(S, id)) return 'A gateway is already on its way here.';
  if (!mayLight(S, by)) return S.ind.lanes === 'charter' ? `${CO[holder(S, 'lanes')!].short} holds the hyperlane charter: only it may light gateways.` : 'Under the state monopoly only the state lights gateways.';
  if (!nearestGate(S, id)) return 'There is no gateway to link to.';
}

/** Light a gateway: link it to the nearest gateway, and wake any stretch of the Old Trunk that now has a gateway at both ends. */
export function lightGate(S: G, id: number, o: Owner) {
  const s = sys(S, id), near = nearestGate(S, id), woke = trunkWakes(S, id);
  s.gate = true;
  if (near && !laneOf(S, id, near.id)) addLane(S, { a: near.id, b: id, o });
  for (const w of woke) if (!laneOf(S, id, w.id)) addLane(S, { a: w.id, b: id, o });
  const credit = woke.length ? ' ' + beaconLit(S, woke.length) : '';
  const also = woke.filter((w) => w !== near).map((w) => w.name);
  note(S, `${OWNER_NAME[o]} gateway at ${s.name} is lit${near ? `, linked to ${near.name}` : ''}.${also.length ? ` It woke the Old Trunk to ${also.join(' and ')}.` : ''}${credit}`, o === 'state' ? 'good' : 'info');
}

/** Send a ship. Colonists on board mark the world as being settled, as before. */
export function launch(S: G, by: Owner, from: number, to: number, cargo: Cargo, outfit = COLONY_OUTFIT): Voyage {
  const r = fleetRoute(S, from, to), leave = S.day + outfit, v = { id: S.pid++, by, from, to, cargo, leave, arrive: leave + r.days, path: r.path };
  S.voyages.push(v);
  if (cargo.col) { const w = sys(S, to); w.found = v.arrive; w.by = by; }
  return v;
}

/** Where a ship is on the map today: in port while outfitting, then along its route at the speed of each leg. */
export function shipPos(S: G, v: Voyage) {
  const pts = [v.from, ...v.path].map((i) => sys(S, i)), legs: number[] = [];
  for (let i = 1; i < pts.length; i++) legs.push((dist(pts[i - 1], pts[i]) / (laneOf(S, pts[i - 1].id, pts[i].id) ? FLEET_SPEED.lane : FLEET_SPEED.off)) * YEAR);
  let t = Math.max(0, S.day - v.leave);
  for (let i = 0; i < legs.length; i++) {
    if (t <= legs[i]) { const f = legs[i] ? t / legs[i] : 1, a = pts[i], b = pts[i + 1]; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
    t -= legs[i];
  }
  const e = pts[pts.length - 1];
  return { x: e.x, y: e.y };
}

/** Ships that arrive today unload: colonists land (see actions.land), then the gateway is lit. */
export function arrivals(S: G, land: (S: G, s: Sys, kit: boolean, who?: Settlers) => void) {
  for (const v of S.voyages.filter((x) => x.arrive <= S.day)) {
    S.voyages = S.voyages.filter((x) => x !== v);
    const s = sys(S, v.to);
    if (v.cargo.col && (s.k === 'wild' || isClaim(s))) land(S, s, v.cargo.kit, v.cargo.who);
    if (v.cargo.gate && !s.gate && mayLight(S, v.by)) lightGate(S, v.to, v.by);
  }
}

/** Where a company or independent haulers would light their next gateway, or null: the link that would carry most trade. */
export function bestGate(S: G, who: CoId | 'ind', E: Econ) {
  let best: { id: number; to: number; sc: number } | null = null;
  for (const s of S.sys) {
    if (s.gate || s.k === 'haven' || s.k === 'wild' || s.k === 'foreign' || s.sec || gateBound(S, s.id)) continue;
    if (who === 'ind' && s.k !== 'col') continue;
    const g = nearestGate(S, s.id);
    if (!g) continue;
    const d = dist(s, g);
    if (d > 600) continue;
    let sc: number;
    if (who === 'ind') sc = (E.out[s.id] * E.out[g.id]) / d;
    else {
      const home = CO[who].home, bonus = CO[who].homeBias;
      sc = ((E.out[s.id] + 8) * (E.out[g.id] + 8)) / d + (s.k === 'site' && !s.dev ? 25 : 0) + (s.id === home ? bonus : 0);
    }
    if (!best || sc > best.sc) best = { id: s.id, to: g.id, sc };
  }
  return best;
}
