// The communications sector: who runs the faster-than-light relays that carry news between your worlds. Like the
// industries it has three settings. State relays mean censorship and surveillance: rebels find it harder to organise
// and you control the story, but colonies resent being watched. Company relays (Meridian sells the news) change
// nothing. Free relays let news flow freely, to rebels too: colonies like it, and rebels arm faster.
import { note } from './core';
import { YEAR } from './data';
import type { GameState as G } from './types';

export type Comms = 'censor' | 'company' | 'free';
export const COMMS_LIST: Comms[] = ['censor', 'company', 'free'];
export const COMMS: Record<Comms, { name: string; desc: string; rebels: number; gw: number; auth: number; why: string }> = {
  censor: {
    name: 'State relays', rebels: 0.6, gw: -0.3, auth: 3, why: 'Censored relays: it knows it is watched',
    desc: 'Censorship and surveillance. Rebels arm at 60% pace, and controlling the news gives you 3 authority a year; but every colony knows it is watched (goodwill −0.3 a year). The Chancery likes it; the merchants do not.',
  },
  company: {
    name: 'Company relays', rebels: 1, gw: 0, auth: 0, why: '',
    desc: 'Meridian runs the relays and sells the news to whoever pays. Nothing changes.',
  },
  free: {
    name: 'Free relays', rebels: 1.3, gw: 1, auth: 0, why: 'News flows freely',
    desc: 'Anyone may send news, rebels too. Colonies like it (goodwill +1 a year), and so do the merchants; rebels arm at 130% pace.',
  },
};
/** Authority it takes to change who runs the relays, and years before they can change again. */
export const COMMS_COST = 10, COMMS_LOCK = 2;

export function commsBlock(S: G, to: Comms): string | undefined {
  if (S.comms === to) return 'That is already the policy.';
  if (S.day < (S.flags.commsNext ?? 0)) return `The relays changed hands recently; they can change again in ${Math.ceil(((S.flags.commsNext ?? 0) - S.day) / 30)} months.`;
  if (S.auth < COMMS_COST) return `Changing it takes ${COMMS_COST} authority.`;
  return undefined;
}
export function setComms(S: G, to: Comms): string | undefined {
  const no = commsBlock(S, to);
  if (no) return no;
  S.auth -= COMMS_COST;
  S.comms = to;
  S.flags.commsNext = S.day + COMMS_LOCK * YEAR;
  note(S, `The relays are now ${COMMS[to].name.toLowerCase()}.`);
  return undefined;
}
