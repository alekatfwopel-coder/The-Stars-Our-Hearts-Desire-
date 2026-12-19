// Peoples: the races and their variants (content), and the population groups that live on each world (rules).
// A world's population is one number, `Sys.pop`; its groups say who those people are, as shares of it. Group moods are
// computed, not stored: today they follow the world's goodwill with a lean by people. From phase 4 they will drive it.
import type { EmpId } from './region';
import type { GameState as G, Owner, Pressure, Sys } from './types';

export type Race = 'human' | 'antar' | 'khlalomn' | 'haskari';
/** Shared variants are ways of life any race can take up; the others belong to one race. A group has at most one of each. */
export type Variant = 'integrated' | 'voidborn' | 'adapted' | 'housed' | 'unhoused' | 'choired' | 'stray' | 'oathsworn' | 'free';
/** A people on one world. `share`: its part of the world's population, 0..1; a world's shares add up to 1. */
export interface Group { race: Race; vars: Variant[]; share: number }

export const RACES: Record<Race, { name: string; one: string; desc: string }> = {
  human: { name: 'Humans', one: 'Human', desc: 'Numerous, short-lived, fast-growing and endlessly adaptable. They built the Hegemony and still hold most of its worlds.' },
  antar: { name: 'Antar', one: 'Antari', desc: 'Ancient and long-lived, slow to breed. They ruled this sector before humans came; now they are minorities on most worlds. They accept duties and charters, and resent head taxes and levies. A world of Antar grows at half the pace of a human one. Honours paid to them (Ostrevan\'s precedence, their tongue in your courts) lift every Antari mood, and please the Throne. Their minorities trade with their kin across borders: a trade treaty with an Antari realm earns both sides up to 5 cr a year more, one for every four million Antar you have. The dark beacons of the old lanes are theirs, and every one relit is remembered.' },
  khlalomn: { name: 'Khlalomn', one: 'Khlalomn', desc: 'Colonial organisms that join choirs, which think by slow consensus. Each world\'s choir is total inside and sovereign outside.' },
  haskari: { name: 'Haskari', one: 'Haskari', desc: 'Large, solitary and long-lived. Each family answers to no one it has not sworn to, and breaking an oath is the worst thing a Haskari can do.' },
};

export const VARIANTS: Record<Variant, { name: string; race: Race | null; desc: string }> = {
  integrated: { name: 'Integrated', race: null, desc: 'Cyborgs. Long working lives and few children. They depend on spare parts, so they care who controls fabrication and arms.' },
  voidborn: { name: 'Voidborn', race: null, desc: 'Born in habitats and ships. They live by trade, and care most about lanes, tolls and free movement.' },
  adapted: { name: 'Adapted', race: null, desc: 'Reshaped for harsh worlds. Frontier people with strong local loyalties.' },
  housed: { name: 'Housed', race: 'antar', desc: 'Members of a great house, who act through it.' },
  unhoused: { name: 'Unhoused', race: 'antar', desc: 'Cut off from their houses: individualists who drift to open markets, mercenary work and piracy.' },
  choired: { name: 'Choired', race: 'khlalomn', desc: 'Part of a choir, and act as one.' },
  stray: { name: 'Strays', race: 'khlalomn', desc: 'Khlalomn who left their choir and live as individuals, often among other races.' },
  oathsworn: { name: 'Oathsworn', race: 'haskari', desc: 'Bound to their families\' oaths.' },
  free: { name: 'Free company', race: 'haskari', desc: 'Bands that sell their oaths for pay: the sector\'s mercenaries.' },
};

const g = (race: Race, share: number, ...vars: Variant[]): Group => ({ race, vars, share });

/** Who lives on the worlds of your realm at the start, by system id. */
export const START_GROUPS: Record<number, Group[]> = {
  0: [g('human', 0.85), g('human', 0.08, 'adapted'), g('antar', 0.07, 'housed')],
  1: [g('human', 0.95), g('antar', 0.05, 'housed')],
  2: [g('human', 0.65, 'voidborn'), g('human', 0.28), g('antar', 0.07, 'unhoused')],
  3: [g('antar', 0.7, 'housed'), g('human', 0.3)],
};
/** Who settles a new colony, by who founded it. */
/** Who sails on a state colony ship: you choose. */
export type Settlers = 'human' | 'adapted' | 'antari';
export const SETTLERS_LIST: Settlers[] = ['human', 'adapted', 'antari'];
/** Adapted settlers cost this much more to recruit; Antari volunteers this much less, since House Ostrevan helps pay. */
export const ADAPTED_COST = 20, ANTARI_HELP = 15;
/** Antari volunteers come only while House Ostrevan's opinion of you is at least ANTARI_OP. Sending them pleases it
 *  (opinion +ANTARI_PLEASE) and displeases the old families (support −ANTARI_FAMILIES). */
export const ANTARI_OP = 50, ANTARI_PLEASE = 4, ANTARI_FAMILIES = 3;
export const SETTLERS: Record<Settlers, { name: string; desc: string; groups: Group[]; extra: number }> = {
  human: { name: 'Humans', extra: 0, groups: [g('human', 1)],
    desc: 'Ordinary settlers from Hearth and the old colonies. They grow at the full pace on garden and temperate worlds, and more slowly on harsh ones.' },
  adapted: { name: 'Adapted', extra: ADAPTED_COST, groups: [g('human', 1, 'adapted')],
    desc: `Humans shaped over generations for hard ground. They grow at the full pace on cold, arid, volcanic and tidally locked worlds and in domes, and take pride in the world they make. Recruiting them costs ${ADAPTED_COST} cr more.` },
  antari: { name: 'Antari volunteers', extra: -ANTARI_HELP, groups: [g('antar', 0.85, 'housed'), g('human', 0.15)],
    desc: `Families of House Ostrevan who volunteer to settle under your flag, while the House thinks well of you (opinion ${ANTARI_OP} or more). It helps pay (${ANTARI_HELP} cr less) and is pleased (opinion +${ANTARI_PLEASE}); the old families are not (support −${ANTARI_FAMILIES}). The Antar breed slowly, so the colony grows more slowly, and it is an Antari colony, with their customs and grievances.` },
};
export const FOUNDING_GROUPS: Record<Owner, Group[]> = {
  state: [g('human', 1)],
  mer: [g('human', 0.6), g('human', 0.4, 'voidborn')],
  ost: [g('antar', 0.85, 'housed'), g('human', 0.15)],
  ind: [g('human', 0.7, 'adapted'), g('antar', 0.3, 'unhoused')],
  sab: [g('human', 1)], cor: [g('human', 1)], lan: [g('human', 1)],
};
/** Who lives in each of the other empires, and on the free worlds (by id); see section 4.5 of the design. */
export const EMPIRE_GROUPS: Record<Exclude<EmpId, 'hearth'>, Group[]> = {
  throne: [g('antar', 1, 'housed')],
  houses: [g('antar', 0.7, 'housed'), g('antar', 0.1, 'unhoused'), g('human', 0.2)],
  ports: [g('human', 0.5, 'voidborn'), g('antar', 0.25, 'voidborn'), g('haskari', 0.15), g('human', 0.1)],
  integrate: [g('human', 0.7, 'integrated'), g('antar', 0.3, 'integrated')],
  vantor: [g('human', 0.6), g('human', 0.25, 'voidborn'), g('antar', 0.15, 'housed')],
  choirs: [g('khlalomn', 1, 'choired')],
  marches: [g('haskari', 0.55, 'oathsworn'), g('haskari', 0.1, 'free'), g('antar', 0.2, 'unhoused'), g('human', 0.15)],
};
const FREE_GROUPS: Record<number, Group[]> = {
  74: [g('human', 1)],
  75: [g('human', 0.8, 'voidborn'), g('antar', 0.2, 'voidborn')],
  76: [g('antar', 0.5, 'housed'), g('human', 0.3), g('haskari', 0.1), g('khlalomn', 0.1, 'stray')],
  77: [g('human', 0.6, 'adapted'), g('haskari', 0.2, 'oathsworn'), g('antar', 0.2, 'unhoused')],
};
/** Who lives on a world of another empire, or on a free world. */
export const worldGroups = (emp: EmpId | null, id: number) => (emp && emp !== 'hearth' ? EMPIRE_GROUPS[emp] : FREE_GROUPS[id] ?? [g('human', 1)]);
export const groupsFor = (L: Group[]) => L.map((x) => ({ ...x, vars: [...x.vars] }));

/** A group's name: "Voidborn humans", "Housed Antar". */
export const groupName = (x: Group) => {
  const n = RACES[x.race].name;
  if (!x.vars.length) return n;
  return `${x.vars.map((v) => VARIANTS[v].name).join(', ')} ${x.race === 'human' ? n.toLowerCase() : n}`;
};
/** How many people (millions) a group is. */
export const groupSize = (s: Sys, x: Group) => s.pop * x.share;

/**
 * Why a group feels as it does: the world's goodwill, then a lean by people. Antar resent head taxes and levies, and
 * they watch how the Throne of Antar sees you; a great house holding a charter honours them. Voidborn mind your tolls.
 * A people who are a minority on the world feel the centre less. A people's own lean pulls its world's goodwill, and an unhappy people leaves (migration.ts).
 */
export function moodPress(S: G, s: Sys, x: Group): Pressure[] {
  const P: Pressure[] = [{ t: `Goodwill of ${s.name}`, v: s.gw }];
  if (x.race === 'antar') {
    if (s.imp.head) P.push({ t: 'A head tax, which the Antar never accept', v: -8 });
    if (s.imp.levy) P.push({ t: 'A military levy, which the Antar never accept', v: -8 });
    if (s.imp.creed) P.push({ t: 'A human creed taught to their children', v: -6 });
    if (Object.values(S.charters).some((c) => c?.co === 'ost')) P.push({ t: 'House Ostrevan holds one of your charters', v: 4 });
    if (S.flags.precedence) P.push({ t: "House Ostrevan's ancient precedence is honoured", v: 4 });
    if (S.flags.tongue) P.push({ t: 'Their tongue is heard in your courts', v: 4 });
    const lit = S.flags.beacons ?? 0;
    if (lit) P.push({ t: `Antari beacons you relit (${lit})`, v: Math.min(5, lit) });
    const t = S.neighbours.throne.relations;
    if (Math.abs(t - 50) >= 5) P.push({ t: 'How the Throne of Antar sees you', v: Math.round((t - 50) / 5) });
  }
  if (x.vars.includes('voidborn') && S.toll > 12) P.push({ t: 'Your lane tolls', v: -Math.round((S.toll - 12) / 2) });
  if ((x.vars.includes('voidborn') || x.vars.includes('unhoused')) && S.emig === 'free') P.push({ t: 'Free to come and go', v: 5 });
  if (x.vars.includes('adapted') && s.found >= 0) P.push({ t: 'Pride in the world they made', v: 3 });
  if (x.share < 0.2) P.push({ t: `A small minority on ${s.name}`, v: -3 });
  return P;
}
export const mood = (S: G, s: Sys, x: Group) => Math.max(0, Math.min(100, Math.round(moodPress(S, s, x).reduce((a, p) => a + p.v, 0))));
