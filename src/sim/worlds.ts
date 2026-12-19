// Worlds: what kind of place each world is, and how many people it can hold. A world's type sets how fast people grow
// there (a harsh world slows everyone but the peoples made for it) and its room sets a ceiling: growth runs at full pace
// until a world is half full, then slows to nothing as it fills, and a world over its room shrinks.
import type { Sys } from './types';
import type { Group, Variant } from './peoples';

export type WorldType = 'garden' | 'temperate' | 'ocean' | 'cold' | 'arid' | 'volcanic' | 'tidal' | 'habitat' | 'dome';
export interface WorldInfo {
  name: string;
  desc: string;
  grow: number;       // how fast people grow here, against a temperate world, unless they thrive here
  thrive: Variant[];  // peoples who grow at the full pace here anyway
  room: number;       // millions it holds, for a world of this type that the map does not size itself
}
export const WORLDS: Record<WorldType, WorldInfo> = {
  garden: { name: 'Garden world', desc: 'Breathable air, open seas and fertile land: as good as worlds get.', grow: 1, thrive: [], room: 55 },
  temperate: { name: 'Temperate world', desc: 'A good world for people, with seasons and soil.', grow: 1, thrive: [], room: 40 },
  ocean: { name: 'Ocean world', desc: 'Mostly sea. People live on its islands and on rafts and platforms.', grow: 0.95, thrive: ['voidborn'], room: 32 },
  cold: { name: 'Cold world', desc: 'Ice, highlands and long winters. Hard living for ordinary people.', grow: 0.8, thrive: ['adapted'], room: 22 },
  arid: { name: 'Arid world', desc: 'Dry plains and deserts, livable around its few waters.', grow: 0.85, thrive: ['adapted'], room: 25 },
  volcanic: { name: 'Volcanic world', desc: 'Young rock, ash and metal. Few can live there, but it is rich.', grow: 0.75, thrive: ['adapted'], room: 15 },
  tidal: { name: 'Tidally locked world', desc: 'One face always in sunlight, one always in dark; people live along the twilight band between.', grow: 0.85, thrive: ['adapted'], room: 20 },
  habitat: { name: 'Habitat', desc: 'Built, not born: stations and hollowed rock around a world no one could live on.', grow: 0.85, thrive: ['voidborn'], room: 30 },
  dome: { name: 'Dome world', desc: 'Airless or poisoned. People live under domes that must be kept up.', grow: 0.7, thrive: ['voidborn', 'adapted'], room: 12 },
};
export const WORLD_TYPES = Object.keys(WORLDS) as WorldType[];

/** The worlds of the cluster, by system id: what kind each is, and its room in millions. */
const MAPPED: Record<number, [WorldType, number]> = {
  0: ['garden', 75], 1: ['temperate', 36], 2: ['habitat', 26], 3: ['temperate', 32], 4: ['dome', 14],
  10: ['ocean', 40], 11: ['temperate', 45], 12: ['cold', 22], 13: ['ocean', 35], 14: ['garden', 55], 15: ['volcanic', 15],
  16: ['tidal', 20], 17: ['temperate', 40], 18: ['cold', 25], 19: ['garden', 50],
};
/** Types for the rest of the region's worlds, which the map does not describe one by one. */
const OTHERS: WorldType[] = ['temperate', 'arid', 'ocean', 'cold', 'garden', 'tidal', 'temperate', 'habitat', 'volcanic', 'arid', 'dome'];
/** A world's type and room. Other empires' worlds get a type by their id, and at least half again their people as room. */
export function worldOf(id: number, pop = 0): { wt: WorldType; room: number } {
  const m = MAPPED[id];
  if (m) return { wt: m[0], room: m[1] };
  const wt = OTHERS[(id * 7) % OTHERS.length];
  return { wt, room: Math.max(WORLDS[wt].room, Math.round(pop * 1.5)) };
}
/** Whether a people grows at the full pace on a world of this type. */
export const thrives = (wt: WorldType, x: Group) => WORLDS[wt].thrive.some((v) => x.vars.includes(v));
/** How fast a world's peoples grow there, against a temperate world: the share of each people times its pace. */
export const fit = (s: Sys) => {
  const I = WORLDS[s.wt];
  if (!s.groups.length) return I.grow;
  return s.groups.reduce((a, x) => a + x.share * (thrives(s.wt, x) ? 1 : I.grow), 0);
};
/** How much room is left to grow: full pace until a world is half full, then less, to nothing when full; negative when over. */
export const roomFactor = (s: Sys) => (s.room > 0 ? Math.max(-1, Math.min(1, 2 * (1 - s.pop / s.room))) : 1);

/** How full a world is: its people over its room. */
export const fullness = (s: Sys) => (s.room > 0 ? s.pop / s.room : 0);
/** Crowding: from this fullness a colony resents the crush, 1 goodwill a year for every CROWD_K-th of its room over, up to CROWD_MAX. */
export const CROWD_AT = 0.65, CROWD_K = 8, CROWD_MAX = 3;
/** The goodwill a colony loses each year to crowding, as a pressure, or undefined if it has room. */
export function crowdPress(s: Sys): { t: string; v: number } | undefined {
  const f = fullness(s);
  if (f <= CROWD_AT) return;
  return { t: `Crowded: ${Math.round(f * 100)}% of the room ${s.name} has`, v: -Math.min(CROWD_MAX, CROWD_K * (f - CROWD_AT)) };
}
/**
 * The pull of the frontier: once a world is more than PULL_FROM full, some of its people leave each year for your worlds
 * with room, however content they are: up to PULL_MAX of them a year when it is full. They go only to worlds at least
 * PULL_GAP emptier, with goodwill of at least PULL_GW, shared out by the room each has left.
 */
export const PULL_FROM = 0.5, PULL_MAX = 0.02, PULL_GAP = 0.2, PULL_GW = 30;
/** The share of a world's people that seeks room elsewhere this year, before the emigration policy. */
export const pull = (s: Sys) => (s.pop < 1 ? 0 : PULL_MAX * Math.max(0, Math.min(1.5, (fullness(s) - PULL_FROM) / (1 - PULL_FROM))));
