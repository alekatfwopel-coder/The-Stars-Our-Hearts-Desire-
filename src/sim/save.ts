// Saves: a save is JSON.stringify(state). When the shape of GameState changes, `v` goes up by one and
// a step is added to MIGRATIONS that turns a save of the previous version into the new one, so old
// saves keep working instead of being thrown away.
import { neighbours } from './neighbours';
import { YEAR, FOUNDING, NEWCOMERS, NO_INV, newGame } from './data';
import type { GameState, Lane, Sys } from './types';
import { FOUNDING_GROUPS, START_GROUPS, groupsFor, worldGroups } from './peoples';
import { HOME, REALM } from './region';
import { claimProd } from './claims';
import { startRegime } from './government';
import { startTies } from './ties';
import { worldOf } from './worlds';

export const SAVE_VERSION = 49;

type Raw = Record<string, unknown> & { v: number };

/** Steps from version n to n + 1, keyed by n. */
const MIGRATIONS: Record<number, (s: Raw) => void> = {
  // v4 added the command log. The old game's seed is unknown, so it can be played on but not replayed.
  3: (s) => { s.seed = null; s.cmds = []; },
  // v5 counts authority out of 100 instead of 10.
  4: (s) => { s.auth = (s.auth as number) * 10; },
  // v6 added programs.
  5: (s) => { s.progs = {}; },
  // v7 remembers each system's starting output per head, for rising expectations. Every game starts on the same map.
  6: (s) => { const start = newGame(0).sys; for (const x of s.sys as Sys[]) { const o = start.find((y) => y.id === x.id); x.base = o ? o.base : x.prod; } },
  // v8 added lenders besides Meridian: Ostrevan loans, treasury bonds, and default.
  7: (s) => { s.loans = []; s.bonds = []; s.defaulted = -1; },
  // v9 added unsettled worlds to found colonies on.
  8: (s) => { const L = s.sys as Sys[]; for (const x of L) x.found = -1; for (const w of newGame(0).sys) if (w.k !== 'foreign' && !L.some((x) => x.id === w.id)) L.push(w); },
  // v10 keeps a history of standing, year by year.
  9: (s) => { s.hist = []; },
  // v11 made colonization an industry (state, charter or open) and records who founded each colony.
  10: (s) => { (s.ind as Record<string, string>).colonies = 'state'; for (const x of s.sys as Sys[]) x.by = x.found >= 0 ? 'state' : null; },
  // v12 put the cluster on the map of the whole region, with unsettled frontier worlds farther out.
  11: (s) => { const L = s.sys as Sys[]; for (const w of newGame(0).sys) if (w.k !== 'foreign' && !L.some((x) => x.id === w.id)) L.push(w); L.sort((a, b) => a.id - b.id); },
  // v13 added the dark lanes left by the Sundering, except where a lane has been built since.
  12: (s) => { const L = s.lanes as Lane[]; s.dark = newGame(0).dark.filter((d) => !L.some((l) => (l.a === d.a && l.b === d.b) || (l.a === d.b && l.b === d.a))); },
  13: (s) => { const start = newGame(0).sys; for (const c of s.sys as Sys[]) { c.consent = c.by ? FOUNDING[c.by].consent : start[c.id]?.consent ?? 50; c.grantReady = 0; } },
  14: (s) => { for (const c of s.sys as Sys[]) c.unaligned = false; },
  15: (s) => { for (const c of s.sys as Sys[]) Object.assign(c.gov, { support: 0, patron: null, skimming: c.gov.trait === 'corrupt', next: Number(s.day) + (1 + c.id % 6) * YEAR }); },
  16: (s) => { Object.assign(s.fleet as object, { stores: YEAR, wear: 0 }); Object.assign(s.pir as object, { refuge: null, until: 0 }); },
  17: (s) => { s.neighbours = neighbours(); },
  18: (s) => { s.war = null; },
  // v20 gave each foreign government a policy it reviews every few years. The first review comes at the next year's end.
  // v21 sends unspent budget to a chosen service, colonial relief unless you choose another, in place of the reserve.
  // v22 builds lanes by lighting gateways. Worlds on a working lane, and the capital, already have one; expeditions in flight keep
  // their landing day and carry a gateway, as the old beacon did.
  21: (s) => {
    const L = s.sys as Sys[];
    for (const x of L) x.gate = x.k === 'cap' || (s.lanes as Lane[]).some((l) => l.a === x.id || l.b === x.id);
    s.voyages = L.filter((x) => x.k === 'wild' && x.found >= 0).map((x, i) => ({ id: 1e6 + i, by: x.by ?? 'state', from: 0, to: x.id, cargo: { col: true, kit: false, gate: true }, leave: s.day, arrive: x.found, path: [x.id] }));
  },
  // v23 says who lives on each world: population groups. The original worlds get their starting peoples, founded colonies their founders'.
  22: (s) => { for (const x of s.sys as Sys[]) x.groups = groupsFor(x.k !== 'col' && x.k !== 'cap' ? [] : x.by ? FOUNDING_GROUPS[x.by] : START_GROUPS[x.id] ?? [{ race: 'human', vars: [], share: 1 }]); },
  // v24 puts the whole region in one list of systems, each with an owner, and names the empire behind each command. Other
  // empires' populations move from their governments to their worlds.
  23: (s) => {
    const L = s.sys as Sys[], N = s.neighbours as Record<string, { population?: Record<number, number> }>;
    s.player = HOME;
    const start = newGame(0).sys;
    for (const x of L) x.owner = (x.k === 'cap' || x.k === 'site' || (x.k === 'col' && !x.sec && !x.unaligned)) ? HOME : null;
    for (const r of REALM) {
      const pop = r.emp && r.emp !== HOME ? N[r.emp].population?.[r.id] ?? r.pop : r.pop;
      L.push({ ...start[r.id], pop, groups: pop ? groupsFor(worldGroups(r.emp, r.id)) : [] });
    }
    for (const g of Object.values(N)) delete g.population;
    for (const c of s.cmds as Record<string, unknown>[]) c.empire = HOME;
  },
  // v25 gives lanes a condition: unpaid lanes decay and go dark. Every lane starts in good repair.
  24: (s) => { for (const l of s.lanes as Lane[]) l.cond = 100; },
  // v26 lets colonists settle other empires' empty claims. Each claim knows how productive its people would be.
  25: (s) => { for (const x of s.sys as Sys[]) if (x.k === 'foreign') { x.prod = claimProd(x.id); x.base = x.prod; } },
  // v27 gives you a government of your own: a monarch and the power blocs your authority comes from.
  26: (s) => { s.regime = startRegime(); },
  // v28 adds a second kind of government, the constitutional assembly, with blocs of its own.
  // v29 puts every colony on the ladder of autonomy. Colonies that joined under home rule govern themselves.
  // v30 lets peoples move: an emigration policy, and last year's migration.
  // v31 adds four obligations: the official creed, emergency aid, appeals to your courts and who appoints the governor.
  // v32 adds the communications sector. Meridian has always run the relays.
  31: (s) => { s.comms = 'company'; },
  // v35 adds the mint sector. Meridian has always been the realm's bank, and no one has printed money.
  // v36: forces with their own commanders. A war in progress has hired no company fleets and fought no battle yet on record.
  // v37: governments remember the wrongs they go to war over; wars record their cause and the loser's terms.
  // v38: occupation and conquest. No world has been taken in war yet, and no war holds any.
  // v39: the fuel sector (Meridian has always run the depots) and war weariness, which counts from the day a war began.
  // v49: you choose who sails on a state colony ship; ships already under way carry humans.
  48: (s) => { for (const v of s.voyages as { by: string; cargo: { col: boolean; who?: string } }[]) if (v.by === 'state' && v.cargo.col) v.cargo.who = 'human'; },
  // v48: blocs make demands with deadlines.
  47: (s) => { s.demands = []; },
  // v47: governors serve terms. A governor in office when the save was made serves out a term from now, staggered by colony.
  46: (s) => { for (const w of s.sys as Sys[]) w.gov.term = (s.day as number) + Math.round((2 + (w.id % 5) * 1.5) * YEAR); },
  // v46: last year's migration also counts the movers who sought room.
  45: (s) => { s.migr = { ...(s.migr as object), room: 0 }; },
  // v45: every world has a type and a room: how many millions it can hold.
  44: (s) => { for (const w of s.sys as Sys[]) Object.assign(w, worldOf(w.id, w.pop)); },
  // v44: programs can be run by a company under contract or by the colonies on grants; every existing one is run by a state bureau, never reviewed.
  43: (s) => { for (const P of Object.values(s.progs as Record<string, Record<string, unknown>>)) { P.run = 'bureau'; P.rev = -1; } },
  // v43: companies put their surplus cash to work each year; none has yet.
  42: (s) => { for (const c of Object.values(s.co as Record<string, Record<string, unknown>>)) c.inv = NO_INV(); },
  // v42: a tax on company profits, at nothing until you set one.
  41: (s) => { s.cotax = 0; },
  // v41: more companies. Meridian and Ostrevan were always there; the newcomers have not yet opened offices.
  40: (s) => { const C = s.co as Record<string, Record<string, number>>; C.mer.since = 0; C.ost.since = 0; Object.assign(C, NEWCOMERS()); },
  // v40 counts days at each tariff. Older saves only record the current rate.
  39: (s) => {
    const elapsed = Number(s.day) % YEAR;
    (s.acc as GameState['acc']).tariffDays = elapsed ? { [Number(s.tariff)]: elapsed } : {};
  },
  38: (s) => { s.fuel = 'company'; if (s.war) (s.war as { since: number }).since = s.day as number; },
  37: (s) => {
    for (const x of s.sys as Sys[]) Object.assign(x, { taken: -1, garrison: false });
    if (s.war) (s.war as { held: number[] }).held = [];
  },
  36: (s) => {
    for (const g of Object.values(s.neighbours as Record<string, Record<string, unknown>>)) g.grudges = [];
    if (s.war) Object.assign(s.war as object, { cause: ['Your tariffs'], demand: 'indemnity' });
  },
  35: (s) => { if (s.war) Object.assign(s.war as object, { hired: [], report: [] }); },
  34: (s) => { s.mint = 'charter'; s.infl = 0; for (const g of Object.values(s.neighbours as Record<string, Record<string, unknown>>)) g.infl = 0; },
  // v33: the other governments deal with each other. Each pair starts at its usual standing, without treaties.
  32: (s) => { s.ties = startTies(); },
  // v34: non-aggression pacts (with you and between neighbours) and lane access.
  33: (s) => {
    for (const g of Object.values(s.neighbours as Record<string, Record<string, unknown>>)) Object.assign(g, { nap: false, lanes: false });
    for (const t of Object.values(s.ties as Record<string, Record<string, unknown>>)) t.nap = false;
  },
  30: (s) => {
    for (const x of s.sys as Sys[]) {
      Object.assign(x.compact, { creed: false, aid: false, courts: false, appoint: x.k === 'col' && x.rung !== 'autonomous' && x.rung !== 'protectorate' });
      Object.assign(x.imp, { creed: false, courts: false });
    }
  },
  29: (s) => { s.emig = 'closed'; s.migr = { moved: 0, left: 0, came: 0 }; },
  28: (s) => { for (const x of s.sys as Sys[]) x.rung = x.k === 'col' && x.by === 'ind' && !x.unaligned && !x.compact.duty ? 'autonomous' : 'chartered'; },
  27: (s) => { Object.assign((s.regime as { blocs: object }).blocs, { merchants: 50, colonials: 50 }); },
  20: (s) => { s.overflow = 'relief'; s.navyFund = 0; },
  19: (s) => { for (const g of Object.values(s.neighbours as Record<string, Record<string, unknown>>)) Object.assign(g, { policy: 'hoard', review: 0 }); },
};

/** The oldest save version that can still be loaded. */
export const OLDEST_SAVE = Math.min(SAVE_VERSION, ...Object.keys(MIGRATIONS).map(Number));

/** Turn a parsed save of any supported version into current state, or null if it can't be read. */
export function migrate(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object' || typeof (raw as Raw).v !== 'number') return null;
  const s = raw as Raw;
  if (s.v < OLDEST_SAVE || s.v > SAVE_VERSION) return null;
  while (s.v < SAVE_VERSION) { MIGRATIONS[s.v](s); s.v += 1; }
  return s as unknown as GameState;
}
