// Static content (names, texts) and the starting scenario.
import type { GameState, IndKey, Mode, Obl, Sys, Trait } from './types';

/** Days in a game year. One year is one budget cycle. */
export const YEAR = 360;
/** Days per real second at 1x speed (so a year takes a minute). */
export const DAYS_PER_SECOND = 6;
/** How long a petition waits for an answer before the default is taken. */
export const PETITION_DAYS = 120;

export const OBL: Record<Obl, string> = { duty: 'Trade duties', head: 'Head tax', levy: 'Military levy', mono: 'Crown monopolies' };
export const OBL_DESC: Record<Obl, string> = {
  duty: 'Set by the tariff on trade.',
  head: 'A tax on each colonist. Set per colony.',
  levy: 'Crews for your navy. Set per colony.',
  mono: 'In force while any industry is a state monopoly or a charter.',
};
export const IND: Record<IndKey, string> = { ships: 'Shipbuilding', lanes: 'Hyperlanes', arms: 'Arms' };
export const MODE_LABEL: Record<Mode, string> = { state: 'State monopoly', charter: 'Meridian charter', open: 'Open market' };
export const IND_INFO: Record<IndKey, Record<Mode, string>> = {
  ships: {
    state: 'You build every hull and take a fee on all trade carried. Hulls are dear, so trade runs at 75%; the yards cost 5% of trade to run, and the economy innovates slowly. Colonies that never accepted monopolies smuggle around it.',
    charter: 'Meridian builds the hulls and pays you a quarter of its earnings. Trade runs at 95%. To colonies, a charter is still a monopoly, but they resent it half as much.',
    open: 'Anyone may build. Trade runs at 115%, the economy grows fastest, and you earn nothing directly. Rebels find ships far more easily.',
  },
  lanes: {
    state: 'Only you build lanes, and you set the toll. Each lane you run costs more to administer than the last.',
    charter: 'Only Meridian builds lanes, toward whatever pays. It sets its own tolls and pays you a quarter.',
    open: 'Anyone may build: you, Meridian and independent haulers. Private lanes charge their own tolls.',
  },
  arms: {
    state: 'Warships cost 70 at full quality. Arms sales are yours, minus the cost of running the arsenals. Pirates and rebels struggle to arm.',
    charter: 'Meridian sells you warships at 50, built to its margin (80% quality), and lobbies for more. You get a quarter of its arms income.',
    open: 'Warships cost 42 and mercenaries are for hire. Colonies arm their own militias, and so do pirates and rebels.',
  },
};
export const TRAIT: Record<Trait | 'hidden', [string, string]> = {
  loyalist: ['Loyalist', 'Collects what you ask and softens resentment of it.'],
  mercantile: ['Mercantile', 'Close to the merchant houses: hates tariffs above 12%, likes Meridian charters.'],
  autonomist: ['Autonomist', 'Obeys but does not comply: collects only part of anything outside the compact unless the fleet is present.'],
  corrupt: ['Corrupt', 'Keeps a quarter of everything the colony remits.'],
  hidden: ['Pragmatic', 'Gets things done. No complaints on file.'],
};
export const GOV_NAMES = ['Mara Quell', 'Tobin Ashe', 'Ludo Ferrant', 'Ines Calder', 'Rhee Sato', 'Dov Marchetti', 'Yara Bek', 'Halvard Moss'];
export const AID_REASON: Record<number, string> = {
  1: 'a blight in the southern grain belts',
  2: 'a breach in the habitat ring',
  3: 'a failed hydroponic harvest',
  4: 'a reactor fault under the main dome',
};
export const ARMS: Record<Mode, { c: number; q: number }> = { state: { c: 70, q: 1 }, charter: { c: 50, q: 0.8 }, open: { c: 42, q: 0.9 } };
/** Fleet speed in map units per year. */
export const FLEET_SPEED = { lane: 1600, off: 700 };

const noCompact = (): Record<Obl, boolean> => ({ duty: false, head: false, levy: false, mono: false });

function makeSystem(p: Partial<Sys> & Pick<Sys, 'id' | 'name' | 'k' | 'x' | 'y'>): Sys {
  return {
    desc: '', pop: 0, prod: 0, raided: 0, lastRaid: -1,
    gw: 50, trend: 0, compact: noCompact(), imp: { head: false, levy: false },
    gov: { name: '', trait: 'loyalist', known: true }, min: false, rebels: 0, sec: false, warned: false, free: false, ledger: [],
    res: '', dev: null,
    ...p,
  };
}

function colony(id: number, name: string, x: number, y: number, pop: number, prod: number, gw: number,
  compact: Record<Obl, boolean>, govName: string, trait: Trait, min: boolean, desc: string): Sys {
  return makeSystem({
    id, name, k: 'col', x, y, pop, prod, gw, compact: { ...compact },
    imp: { head: compact.head, levy: compact.levy },
    gov: { name: govName, trait, known: trait !== 'corrupt' }, min, desc,
  });
}

const C = (duty: boolean, head: boolean, levy: boolean, mono: boolean) => ({ duty, head, levy, mono });

export function newGame(seed = Date.now() % 2147483647): GameState {
  return {
    v: 2, rng: seed | 0, day: 0, frac: 0, years: 30,
    budget: 160, spent: 0, reserve: 0, debt: 0, adv: 0, auth: 3, tariff: 10, toll: 10,
    ind: { ships: 'state', lanes: 'state', arms: 'state' }, cooldown: {}, foughtUntil: 0, flags: {},
    sys: [
      makeSystem({ id: 0, name: 'Hearth', k: 'cap', x: 500, y: 330, pop: 40, prod: 1, desc: 'Your capital. Its core taxes are always yours, and the navy is based here.' }),
      colony(1, 'Tarrow', 300, 215, 18, 0.9, 65, C(true, false, true, true), 'Ilse Varn', 'loyalist', false, 'Grain world settled by the first wave, proud of its loyalty.'),
      colony(2, 'Kessa Ring', 690, 195, 14, 1.2, 55, C(true, true, false, false), 'Oran Duque', 'mercantile', false, 'Mining habitat run by its merchant houses.'),
      colony(3, 'Velan Reach', 330, 470, 12, 1, 45, C(true, false, false, false), 'Sava Hen', 'autonomist', true, 'An ancient Antari seat. The Antar ruled this sector before humans came; now they are a minority across the cluster and the majority only here.'),
      colony(4, 'Dunmore', 760, 445, 6, 1, 60, C(true, true, true, true), 'Pell Okoro', 'corrupt', false, 'A young frontier colony that still leans on the centre.'),
      makeSystem({ id: 5, name: 'Brisk', k: 'site', x: 560, y: 85, res: 'Ore' }),
      makeSystem({ id: 6, name: "Halden's Drift", k: 'site', x: 125, y: 335, res: 'Volatiles' }),
      makeSystem({ id: 7, name: 'Corvo', k: 'site', x: 545, y: 565, res: 'Ice' }),
      makeSystem({ id: 8, name: 'Sable Gate', k: 'site', x: 885, y: 290, res: 'Rare metals' }),
      makeSystem({ id: 9, name: 'The Maw', k: 'haven', x: 915, y: 560, desc: 'A pirate haven in the dust at the edge of the cluster.' }),
    ],
    lanes: [{ a: 0, b: 1, o: 'state' }, { a: 0, b: 2, o: 'state' }],
    fleet: { at: 0, path: [], x: 500, y: 330, ships: [1, 1, 1] },
    mercs: { str: 0, until: 0 },
    pir: { str: 3 },
    mer: { cash: 120, op: 50, toll: 12, panicUntil: 0, prem: 0 },
    pets: [
      { id: 1, type: 'charter', p: { k: 'ships' }, due: PETITION_DAYS },
      { id: 2, type: 'tongue', p: {}, due: PETITION_DAYS },
    ],
    pid: 3, log: [], events: [], acc: { rev: 0, cost: 0 }, lastRev: 160, over: null,
  };
}
