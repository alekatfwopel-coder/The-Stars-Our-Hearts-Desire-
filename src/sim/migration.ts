// Peoples on the move. A people's mood now matters: its own lean (what it feels beyond the world's goodwill) pulls the
// world's goodwill along (peoplePress), and an unhappy people leaves. Where it can go is set by your emigration policy,
// a sector with the same three settings as the industries: under state control people may move only between your own
// worlds; under company recruitment the companies ship them to the frontier; under free movement they may leave the
// realm altogether, and newcomers arrive at your most contented worlds.
import { coOp, live, note, sys } from './core';
import { YEAR } from './data';
import { groupName, mood, moodPress } from './peoples';
import type { GameState as G, Pressure, Sys } from './types';
import type { Group } from './peoples';
import { fullness, pull, PULL_GAP, PULL_GW } from './worlds';

export type Emig = 'closed' | 'recruit' | 'free';
export const EMIGS: Emig[] = ['closed', 'recruit', 'free'];
export const EMIG: Record<Emig, { name: string; desc: string }> = {
  closed: { name: 'State control', desc: 'You decide who leaves. Unhappy people may move only between your own worlds, and at half the pace, on permits; so may people seeking room on crowded worlds. No one comes from outside.' },
  recruit: { name: 'Company recruitment', desc: 'The companies recruit the unhappy and ship them to your youngest colonies, which grow faster, and send people seeking room on crowded worlds there too; both companies like the business. No one leaves the realm.' },
  free: { name: 'Free movement', desc: 'People come and go as they please. Half of those who are unhappy, and a quarter of those seeking room on crowded worlds, leave the realm, and their grievances weigh half as much on those who stay; newcomers, mostly Voidborn and Unhoused Antar, arrive at worlds with goodwill above 60 that are less than 90% full. Voidborn and Unhoused like it.' },
};
/** Authority it takes to change the emigration policy, and years before it can change again. */
export const EMIG_COST = 10, EMIG_LOCK = 2;
/** How strongly a people's own lean pulls the world's goodwill, per point of lean and per whole share of the people. */
export const LEAN_K = 0.2;
/** Below this mood, a people starts to leave. */
export const LEAVE_BELOW = 40;
/** The most of an unhappy people that leaves in a year. */
export const LEAVE_MAX = 0.06;
/** Who arrives under free movement. */
const NEWCOMERS: Group[] = [{ race: 'human', vars: ['voidborn'], share: 0.6 }, { race: 'antar', vars: ['unhoused'], share: 0.4 }];

/** A people's own lean: how much better or worse it feels than the world's goodwill. */
export const lean = (S: G, s: Sys, x: Group) => moodPress(S, s, x).slice(1).reduce((a, p) => a + p.v, 0);
/** The part of a people's lean that it holds against you: everything but being a small minority, which is about its
 *  neighbours, not the centre. This is what pulls the world's goodwill. */
const grievance = (S: G, s: Sys, x: Group) => moodPress(S, s, x).slice(1).filter((p) => !p.t.startsWith('A small minority')).reduce((a, p) => a + p.v, 0);

/** The goodwill pressure on a colony from its peoples' own moods, and from the emigration policy. */
export function peoplePress(S: G, s: Sys): Pressure[] {
  const L: Pressure[] = [];
  for (const x of s.groups) {
    let v = grievance(S, s, x);
    if (v < 0 && S.emig === 'free') v /= 2;
    v *= LEAN_K * x.share;
    if (Math.abs(v) >= 0.05) L.push({ t: `The ${groupName(x)} (${Math.round(x.share * 100)}%): ${v > 0 ? 'their own contentment' : 'their own grievances'}`, v });
  }
  return L;
}

/** Add people to a world: a group of that kind grows, or a new one appears. Shares stay summing to 1. */
function arrive(s: Sys, x: Group, n: number) {
  const tot = s.pop + n, same = s.groups.find((y) => y.race === x.race && y.vars.join() === x.vars.join());
  for (const y of s.groups) y.share = (y.share * s.pop) / tot;
  if (same) same.share += n / tot;
  else s.groups.push({ race: x.race, vars: [...x.vars], share: n / tot });
  s.pop = tot;
}
/** Take people of one group away from a world. */
function depart(s: Sys, x: Group, n: number) {
  const tot = s.pop - n;
  for (const y of s.groups) y.share = (y.share * s.pop - (y === x ? n : 0)) / tot;
  s.groups = s.groups.filter((y) => y.share > 0.001);
  s.pop = tot;
}

/** Once a year: unhappy peoples move, where the emigration policy lets them; under free movement, newcomers arrive. */
export function migrationYear(S: G) {
  const W = [sys(S, 0), ...live(S)], tally = { moved: 0, left: 0, came: 0, room: 0 };
  // The unhappy go to the most contented world that still has room.
  const best = (from: Sys) => W.filter((w) => w !== from && w.gw >= from.gw + 10 && fullness(w) < 1).sort((a, b) => b.gw - a.gw)[0];
  const frontier = live(S).filter((c) => c.found >= 0).sort((a, b) => b.found - a.found)[0];
  const plan: [Sys, Group, number, Sys | null][] = [];
  for (const s of W) for (const x of s.groups) {
    const m = mood(S, s, x);
    if (m >= LEAVE_BELOW || s.pop < 0.3) continue;
    let n = s.pop * x.share * LEAVE_MAX * (LEAVE_BELOW - m) / LEAVE_BELOW;
    if (S.emig === 'closed') n /= 2;
    const to = S.emig === 'recruit' && frontier && frontier !== s ? frontier : best(s);
    if (S.emig === 'free') { plan.push([s, x, n / 2, null]); n /= 2; }
    if (to) plan.push([s, x, n, to]);
  }
  for (const [s, x, n, to] of plan) {
    if (n < 0.001 || !s.groups.includes(x)) continue;
    const kind = { ...x, vars: [...x.vars] };
    depart(s, x, n);
    if (to) { arrive(to, kind, n); tally.moved += n; } else tally.left += n;
  }
  // The pull of the frontier: crowded worlds send people, content or not, to worlds with room.
  for (const s of W) {
    const n = seekers(S, s), to = roomFor(S, W, s);
    if (n < 0.001 || !to.length) continue;
    // Under free movement a quarter of them leave the realm; the rest share out by the room each world has left.
    const away = S.emig === 'free' ? n / 4 : 0, spare = to.map((w) => w.room - w.pop), tot = spare.reduce((a, v) => a + v, 0);
    for (const [x, k] of s.groups.map((y) => [y, n * y.share] as const)) {
      const kind = { ...x, vars: [...x.vars] }, stay = k * (1 - away / n);
      depart(s, x, k);
      to.forEach((w, i) => arrive(w, kind, (stay * spare[i]) / tot));
    }
    tally.room += n - away; tally.moved += n - away; tally.left += away;
  }
  if (S.emig === 'free') for (const s of W) if (s.gw > 60 && fullness(s) < 0.9) {
    const n = s.pop * 0.01 * (s.gw - 60) / 40;
    for (const x of NEWCOMERS) arrive(s, x, n * x.share);
    tally.came += n;
  }
  if (S.emig === 'recruit' && tally.moved >= 0.05) { coOp(S, 'mer', 1); coOp(S, 'ost', 1); }
  S.migr = { moved: r2(tally.moved), left: r2(tally.left), came: r2(tally.came), room: r2(tally.room) };
  if (tally.moved + tally.left + tally.came >= 0.1) note(S, `Migration this year: ${fmt(tally.moved)} moved between your worlds${tally.room >= 0.05 ? ` (${fmt(tally.room)} of them seeking room)` : ''}${tally.left ? `, ${fmt(tally.left)} left the realm` : ''}${tally.came ? `, ${fmt(tally.came)} arrived from abroad` : ''}.`);
}
/** How many leave a crowded world this year to seek room (millions): half as many on permits, under state control. */
export function seekers(S: G, s: Sys) {
  return s.pop * pull(s) * (S.emig === 'closed' ? 0.5 : 1);
}
/** Where people seeking room may go: your worlds at least PULL_GAP emptier than theirs, with goodwill of at least
 *  PULL_GW. Under company recruitment, the companies send them all to the newest colony if it qualifies. */
export function roomFor(S: G, W: Sys[], from: Sys): Sys[] {
  const ok = W.filter((w) => w !== from && fullness(w) <= fullness(from) - PULL_GAP && (w.id === 0 || w.gw >= PULL_GW));
  if (S.emig === 'recruit') {
    const fr = ok.filter((c) => c.found >= 0).sort((a, b) => b.found - a.found)[0];
    if (fr) return [fr];
  }
  return ok;
}
const r2 = (v: number) => Math.round(v * 100) / 100;
const fmt = (m: number) => (m >= 1 ? `${m.toFixed(1)} million` : `${Math.round(m * 1000)} thousand`);

/** Why the emigration policy can't change now, or undefined. */
export function emigBlock(S: G, to: Emig): string | undefined {
  if (S.emig === to) return 'That is already the policy.';
  if (S.day < (S.flags.emigNext ?? 0)) return `The policy changed recently; it can change again in ${Math.ceil(((S.flags.emigNext ?? 0) - S.day) / 30)} months.`;
  if (S.auth < EMIG_COST) return `Changing it takes ${EMIG_COST} authority.`;
  return undefined;
}
export function setEmig(S: G, to: Emig): string | undefined {
  const no = emigBlock(S, to);
  if (no) return no;
  S.auth -= EMIG_COST;
  S.emig = to;
  S.flags.emigNext = S.day + EMIG_LOCK * YEAR;
  note(S, `Emigration is now under ${EMIG[to].name.toLowerCase()}.`);
  return undefined;
}
