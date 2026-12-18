// The Antar as a people with rules of their own, wherever they live: in your realm, in the two Antari empires (the
// Throne and the Houses) and as minorities elsewhere. They breed slowly, honours count for more with them than they
// cost, their minorities trade with each other across borders, and the dark beacons of the old lanes are theirs.
import { EMPIRE_GROUPS } from './peoples';
import { EMPIRES } from './region';
import type { Rival } from './neighbours';
import type { GameState as G, Sys } from './types';

/** An all-Antari world grows at half the pace of a human one. */
export const BREED_SLOW = 0.5;
/** Most an Antari trading network adds to one trade treaty, cr a year. */
export const NETWORK_MAX = 5;
/** What relighting a dark beacon is worth to the Throne and to the Houses, once; and to Antari moods, for good (at most BEACON_MOOD_MAX). */
export const BEACON_THRONE = 3, BEACON_HOUSES = 2, BEACON_MOOD_MAX = 5;

export const antariShare = (s: Sys) => s.groups.reduce((a, x) => a + (x.race === 'antar' ? x.share : 0), 0);
/** How fast a world's people grow compared with a human world: slower the more of them are Antar. */
export const breed = (s: Sys) => 1 - BREED_SLOW * antariShare(s);
export const empireAntari = (id: Rival) => EMPIRE_GROUPS[id].reduce((a, x) => a + (x.race === 'antar' ? x.share : 0), 0);
/** Millions of Antar in your realm. */
export const realmAntari = (S: G) => S.sys.reduce((a, s) => a + ((s.k === 'cap' || s.k === 'col') && s.owner === S.player && !s.sec ? s.pop * antariShare(s) : 0), 0);
/**
 * Antari minorities trade with their kin across borders: a treaty with an empire earns both sides up to NETWORK_MAX cr
 * more, by how many Antar you have (one cr for every four million) and how Antari it is.
 */
export const antariNetwork = (S: G, id: Rival) => Math.round(Math.min(NETWORK_MAX, realmAntari(S) / 4) * empireAntari(id));

export const beacons = (S: G) => S.flags.beacons ?? 0;
/** Every dark lane relit is an Antari beacon burning again: the Antari realms notice, and every Antari in your realm remembers. */
export function beaconLit(S: G, count = 1) {
  S.flags.beacons = beacons(S) + count;
  const gains: string[] = [];
  for (const [id, v] of [['throne', BEACON_THRONE], ['houses', BEACON_HOUSES]] as const) {
    const g = S.neighbours[id], before = g.relations;
    if (S.war?.enemy !== id) g.relations = Math.min(100, before + count * v);
    if (g.relations > before) gains.push(`${EMPIRES[id].short} +${Number((g.relations - before).toFixed(1))}`);
  }
  const what = count === 1 ? 'An old Antari beacon burns again' : `${count} old Antari beacons burn again`;
  return what + (gains.length ? '. ' + gains.join(', ') : '') + '.';
}

/** The honours you have paid the Antar, each worth more to them than it costs. */
export function honours(S: G): string[] {
  const L: string[] = [];
  if (S.flags.precedence) L.push("House Ostrevan's ancient precedence");
  if (S.flags.tongue) L.push('the Antari tongue in your courts');
  return L;
}
