// The ladder of autonomy: how far each colony governs itself. From the most governed to the least: a core province,
// a chartered colony, an autonomous colony, a protectorate; and to one side, a puppet. Each rung is a compact template
// (what the colony owes you on it), says who appoints its governor, and leans its goodwill one way or the other.
// Colonies move on the ladder through petitions (asking for home rule, or for shelter in a crisis), your own moves
// (integrating a willing colony, granting home rule) and force (a colony retaken by force becomes a puppet).
import { led, live, note, sys } from './core';
import { IMPOSABLE } from './data';
import type { GameState as G, Obl, Sys } from './types';

export type Rung = 'core' | 'chartered' | 'autonomous' | 'protectorate' | 'puppet';
export const RUNG_ORDER: Rung[] = ['core', 'chartered', 'autonomous', 'protectorate'];

export const RUNGS: Record<Rung, { name: string; gw: number; why: string; desc: string; own?: true }> = {
  core: {
    name: 'Core province', gw: -1, why: 'Governed directly from Hearth',
    desc: 'Part of the realm proper. Its compact holds every obligation, so everything you impose is collected in full and nothing is resented; but it has lost its home rule, and misses it a little every year.',
  },
  chartered: {
    name: 'Chartered colony', gw: 0, why: '',
    desc: 'The usual standing: a colony governed under its charter, owing what its compact says. You appoint its governor.',
  },
  autonomous: {
    name: 'Autonomous colony', gw: 2, why: 'Governs itself',
    desc: 'It runs its own affairs and chooses its own governor, so you can neither audit nor recall them. It owes no head tax, levy or official creed and cannot be made to take them; trade duties, monopolies and your courts still apply as its compact says.',
    own: true,
  },
  protectorate: {
    name: 'Protectorate', gw: 3, why: 'Under your protection, not your rule',
    desc: 'Nearly independent: it owes you nothing, pays no duties and chooses its own governor, but it stays in your realm under your protection and counts as one of your worlds.',
    own: true,
  },
  puppet: {
    name: 'Puppet', gw: -2, why: 'A government it did not choose',
    desc: 'A government you installed, usually by force. Its compact accepts trade duties and monopolies; it resents you, but a puppet regime keeps order, so rebels arm at half the pace, and its assembly is easier to bend (+15% to negotiate).',
  },
};

/** The compact a colony keeps on reaching a rung: true and false are set; anything else stays as negotiated. */
const TEMPLATE: Record<Rung, Partial<Record<Obl, boolean>>> = {
  core: { duty: true, head: true, levy: true, mono: true, creed: true, aid: true, courts: true, appoint: true },
  chartered: { appoint: true },
  autonomous: { head: false, levy: false, creed: false, appoint: false },
  protectorate: { duty: false, head: false, levy: false, mono: false, creed: false, aid: false, courts: false, appoint: false },
  puppet: { duty: true, mono: true, appoint: true },
};

/** Whether you may impose an obligation on a colony at all, on its rung. */
export function mayImpose(c: Sys, o: Obl): boolean {
  if (c.rung === 'protectorate') return false;
  if (c.rung === 'autonomous') return o === 'duty' || o === 'mono' || o === 'courts' || o === 'aid';
  return true;
}
/** Whether you appoint (and can audit and recall) the colony's governor: an obligation of its compact. */
export const appointsGov = (c: Sys) => c.compact.appoint;

/** One rung toward home rule, or toward the core. Puppets leave by becoming autonomous, or chartered by agreement. */
export const looser = (r: Rung): Rung | null => (r === 'puppet' ? 'autonomous' : RUNG_ORDER[RUNG_ORDER.indexOf(r) + 1] ?? null);
export const tighter = (r: Rung): Rung | null => (r === 'puppet' ? 'chartered' : RUNG_ORDER[RUNG_ORDER.indexOf(r) - 1] ?? null);

/** Move a colony to a rung and apply its compact template. */
export function setRung(S: G, c: Sys, r: Rung) {
  c.rung = r;
  for (const [o, v] of Object.entries(TEMPLATE[r]) as [Obl, boolean][]) c.compact[o] = v;
  for (const o of IMPOSABLE) if (!mayImpose(c, o)) c.imp[o] = false;
  S.pets = S.pets.filter((p) => !(p.p.c === c.id && ['exempt', 'offer', 'repudiate'].includes(p.type)));
}

/** Goodwill and consent a colony needs to agree to be governed more closely. */
export const INTEGRATE_GW = 55, INTEGRATE_CONSENT = 55;
/** Authority it takes to integrate a colony one rung. */
export const INTEGRATE_COST = 25;

/** Why you can't bring a colony one rung closer now, or undefined if you can. */
export function integrateBlock(S: G, c: Sys): string | undefined {
  if (c.k !== 'col' || c.sec || c.unaligned) return 'Outside your jurisdiction.';
  if (!tighter(c.rung)) return 'It is already a core province.';
  if (c.rung === 'puppet') return S.auth < INTEGRATE_COST ? `Integration takes ${INTEGRATE_COST} authority.` : undefined;
  if (c.gw < INTEGRATE_GW || c.consent < INTEGRATE_CONSENT) return `It would agree only at goodwill ${INTEGRATE_GW} and consent ${INTEGRATE_CONSENT} or more.`;
  if (S.auth < INTEGRATE_COST) return `Integration takes ${INTEGRATE_COST} authority.`;
  return undefined;
}
/** Bring a willing colony one rung closer to the core. A puppet becomes a chartered colony: its own government back. */
export function integrate(S: G, id: number): string | undefined {
  const c = sys(S, id), no = c && integrateBlock(S, c);
  if (!c || no) return no ?? 'Outside your jurisdiction.';
  S.auth -= INTEGRATE_COST;
  const was = c.rung, to = tighter(was)!;
  setRung(S, c, to);
  if (was === 'puppet') led(S, c, 'Its own government restored', 8);
  else c.consent = Math.max(0, c.consent - 15);
  note(S, `${c.name} is now ${art(to)}.`, 'good');
  return undefined;
}

/** Grant a colony home rule it did not ask for: one rung looser. It costs nothing, and it is not thanked like a granted request. */
export function loosen(S: G, id: number): string | undefined {
  const c = sys(S, id);
  if (!c || c.k !== 'col' || c.sec || c.unaligned) return 'Outside your jurisdiction.';
  const to = looser(c.rung);
  if (!to) return 'It already has all the home rule a member of the realm can have.';
  setRung(S, c, to);
  c.consent = Math.min(100, c.consent + 5);
  led(S, c, `Made ${art(to)}`, 2);
  note(S, `${c.name} is now ${art(to)}.`);
  return undefined;
}

/** Reconquest makes a puppet: the colony is back, under a government you installed. */
export function installPuppet(S: G, c: Sys) { setRung(S, c, 'puppet'); }

/** Colonies that may ask for more home rule: those that dislike how closely they are governed. */
export const wantsHomeRule = (c: Sys) => !!looser(c.rung) && c.rung !== 'autonomous' && c.gw >= 25 && c.gw < 65 && (c.consent < 35 || c.gov.trait === 'autonomist' || c.rung === 'puppet' || c.rung === 'core');
/** Colonies in a crisis that may ask to be taken closer in: raided lately, or on a war front, while governing themselves. */
export const wantsShelter = (S: G, c: Sys) => (c.rung === 'autonomous' || c.rung === 'protectorate') && ((c.lastRaid >= 0 && S.day - c.lastRaid < 120) || S.war?.front === c.id);

export const art = (r: Rung) => (/^[AEIOU]/.test(RUNGS[r].name) ? 'an ' : 'a ') + RUNGS[r].name.toLowerCase();

/** How many colonies stand on each rung. */
export const ladder = (S: G) => {
  const n = { core: 0, chartered: 0, autonomous: 0, protectorate: 0, puppet: 0 } as Record<Rung, number>;
  for (const c of live(S)) n[c.rung]++;
  return n;
};
