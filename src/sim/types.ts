// Core data types for the simulation. The whole game state is one plain,
// JSON-serialisable object (GameState) so it can be saved, loaded and tested.
import type { War } from './war';
import type { Overflow } from './overflow';
import type { Voyage } from './gateways';
import type { Government, Rival } from './neighbours';
import type { Tie } from './ties';
import type { LoggedCommand } from './commands';
import type { Group } from './peoples';
import type { EmpId } from './region';
import type { WorldType } from './worlds';
import type { Regime } from './government';
import type { Rung } from './autonomy';
import type { Emig } from './migration';
import type { BlocDemand } from './demands';
import type { Comms } from './comms';
import type { Fuel } from './fuel';

export type Obl = 'duty' | 'head' | 'levy' | 'mono' | 'creed' | 'aid' | 'courts' | 'appoint';
/** Obligations you impose colony by colony (the rest follow your realm-wide policy, or the compact alone). */
export type Imposable = 'head' | 'levy' | 'creed' | 'courts';
export type IndKey = 'ships' | 'lanes' | 'arms' | 'colonies';
export type Mode = 'state' | 'charter' | 'open';
/** The companies. Meridian is a human combine; Ostrevan is an old Antari house. The Sable Exchange (a Free Port trading house),
 * Corvane Fabricators (Integrate) and the Grey Lantern Company (Haskari mercenaries) open offices during the game (companies.ts). */
export type CoId = 'mer' | 'ost' | 'sab' | 'cor' | 'lan';
export type ProgKey = 'welfare' | 'industry' | 'research' | 'academy' | 'constabulary' | 'civil' | 'propaganda' | 'antari' | 'revenue' | 'bank' | 'settlement' | 'trade';
export type Owner = 'state' | CoId | 'ind';
export type Trait = 'loyalist' | 'mercantile' | 'autonomist' | 'corrupt';
export type Tone = 'info' | 'good' | 'bad';
// wild: an unsettled world a colony can be founded on. foreign: a world of another empire, or a free world outside every
// empire. Foreign worlds don't yet run on the colony rules; their governments act on the regional model (diplomacy.ts).
export type SysKind = 'cap' | 'col' | 'site' | 'haven' | 'wild' | 'foreign';

export interface LedgerEntry { day: number; t: string; v: number }
export interface Governor {
  name: string; trait: Trait; known: boolean;
  support: number; patron: CoId | null; skimming: boolean; next: number;
  term: number; // the day their term ends: then you choose again, or the colony elects (governors.ts)
}

/**
 * A star system. One shape for every kind keeps the code simple; fields that
 * don't apply to a kind keep neutral defaults (see makeSystem in data.ts).
 */
export interface Sys {
  id: number;
  name: string;
  k: SysKind;
  owner: EmpId | null;  // the empire that governs it; null for unsettled, free and independent worlds
  seat?: true;          // the capital of another empire (yours is the 'cap')
  claim?: EmpId;        // the empire whose empty claim this was, before your realm settled it, or that ceded it after a war
  taken: number;        // day it was ceded to you after a war, -1 if never
  garrison: boolean;    // a world taken in war: whether you keep a garrison there
  x: number;
  y: number;
  desc: string;
  pop: number;          // millions (cap, col)
  wt: WorldType;        // what kind of world it is (worlds.ts)
  room: number;         // millions it can hold: growth slows as it fills, and stops when full (worlds.ts)
  groups: Group[];      // who those people are: peoples as shares of pop (peoples.ts); empty where no one lives
  prod: number;         // output per million (cap, col)
  base: number;         // output per million (prod) when the game began or the colony was founded; colonies expect more as they grow richer per head
  found: number;        // day a colony was founded, or its colonists will land (wild); -1 for the original colonies and untouched worlds
  gate: boolean;        // a lit hyperlane gateway: new gateways link to the nearest one
  kit?: boolean;        // founded with construction materials: needs support for fewer years
  by: Owner | null;     // who founded it (or is on the way to): the state, a company or independent settlers; null if no one
  raided: number;       // current output loss from a raid, 0..0.4, decays
  lastRaid: number;     // day of the last successful raid, -1 if never
  // colonies
  gw: number;           // goodwill 0..100
  rung: Rung;           // its place on the ladder of autonomy (autonomy.ts)
  unaligned: boolean;  // free settlement that has never joined the realm
  consent: number;     // assembly willingness to grant new powers, independent of personal goodwill
  grantReady: number;  // first day another relief grant is allowed
  trend: number;        // goodwill change per year at the last tick
  compact: Record<Obl, boolean>;  // what the colony accepts that it owes you
  imp: Record<Imposable, boolean>; // per-colony obligations you impose
  gov: Governor;
  min: boolean;         // minority homeworld: resents impositions 1.5x
  rebels: number;
  sec: boolean;         // seceded
  warned: boolean;      // unrest warning already sent
  free: boolean;        // free port: no duties
  ledger: LedgerEntry[];
  // sites
  res: string;
  dev: null | 'state' | CoId;
}

/** A working lane. cond: its condition, 0..100; an unpaid lane loses some every year and goes dark at 0 (lanes.ts). keep: false once you stop maintaining one of yours. */
export interface Lane { a: number; b: number; o: Owner; cond: number; keep?: false }

export interface Fleet {
  stores: number; // days of blockade supply
  wear: number;   // unsupplied days toward a ship loss
  at: number;        // last system reached
  path: number[];    // remaining waypoints; empty when docked at `at`
  x: number;
  y: number;
  ships: number[];   // quality of each warship
}

export interface PetitionParams { realm?: Rival; c?: number; o?: Obl; k?: IndKey; co?: CoId; b?: number; ids?: number[]; cands?: { name: string; trait: Trait }[] }
export interface Petition { id: number; type: string; p: PetitionParams; due: number }

export interface LogEntry { day: number; t: string; k: Tone }
export type EventType = 'petition' | 'raid' | 'unrest' | 'secession' | 'year' | 'info';
export interface GameEvent { type: EventType; t: string; ref?: number } // ref: the petition or system it is about

/** A company's changing state. Its name and character live in data.ts (CO). */
export interface Company {
  cash: number;
  op: number;          // opinion of you, 0..100
  toll: number;        // percent, on the lanes it owns
  panicUntil: number;  // day its investors stop panicking after a nationalisation
  prem: number;        // extra interest it charges after you refused to repay (Meridian lends)
  since: number;       // day it began business in your realm; -1 until it opens an office (companies.ts)
  inv: { home: number; div: number; out: number }; // what it did with its surplus at the last year's end: invested here, paid out, moved abroad
}

/** Who holds an industry's charter, and on what terms. Exists exactly when ind[k] is 'charter'. */
/** A program the state runs. Its bureaucracy (over) costs more every year; fund pays for its actual work. */
export interface Program {
  fund: number;  // cr a year for its work, chosen by the player
  over: number;  // cr a year its bureaucracy costs, growing every year
  since: number; // day it was established
  bonus?: number; // extra work funding for this year, from the unspent budget
  run: Delivery;  // who does its work: the state's own bureau, a company under contract, or the colonies on grants
  rev: number;    // day its bureau was last reviewed (actions.ts review), -1 if never
}
/** Who does a program's work. A company id means a contract with that company. */
export type Delivery = 'bureau' | 'grants' | CoId;

export interface Charter {
  co: CoId;
  share: number;       // fraction of the holder's earnings from the industry paid to you
  until: number;       // day the charter runs out
}

export interface Over {
  t: string;
  x: string;
  st: { score: number; gdp: number; avg: number; debt: number; held: number };
}

/** A loan from House Ostrevan: a fixed rate and a fixed yearly instalment until it is paid off. */
export interface Loan { id: number; left: number; rate: number; pay: number; day: number }
/** Treasury bonds: interest every year at a fixed rate, the whole sum due on `due`. `day`: when first sold. */
export interface Bond { id: number; amt: number; rate: number; due: number; day: number }

export interface GameState {
  v: 48;
  player: EmpId;
  comms: Comms;
  fuel: Fuel;                // who runs the fuel depots (fuel.ts)
  mint: Mode;                // who issues money and lends it: a state mint, a chartered bank (Meridian) or private banks (mint.ts)
  infl: number;              // inflation, percent a year, from printing money              // who runs the news relays (comms.ts)
  emig: Emig;                // emigration policy: who may leave, and where they go (migration.ts)
  migr: { moved: number; left: number; came: number; room: number }; // millions who moved last year: between your worlds, out of the realm, in from abroad; and how many of the movers sought room
  regime: Regime;            // your government: its type, its power blocs and its leader (government.ts)             // the empire the player governs; the others are run by the simulation
  voyages: Voyage[];         // ships in flight: colonists, materials and gateways
  overflow: Overflow;        // where unspent budget goes when the year closes
  navyFund: number;          // cr saved toward the next warship
  war: War | null;
  neighbours: Record<Rival, Government>;
  ties: Record<string, Tie>;  // how the other governments regard each other, pair by pair (ties.ts)
  seed: number | null;       // the seed the game started from; null for a game migrated from an older save, which can't be replayed
  rng: number;               // seeded RNG state (see rng.ts)
  day: number;               // whole days elapsed; a year is YEAR days
  frac: number;              // fractional day carried between frames
  years: number;             // game length in years
  budget: number;            // spendable this year
  spent: number;
  reserve: number;
  debt: number;              // owed to Meridian (its credit line)
  loans: Loan[];             // owed to House Ostrevan
  bonds: Bond[];             // treasury bonds held by your own people
  hist: number[];           // standing (score) at the end of each year
  defaulted: number;         // day you last refused to repay a debt, -1 if never
  adv: number;               // advance taken against next year's budget
  auth: number;              // authority, 0..AUTH_MAX (100)
  tariff: number;            // percent
  cotax: number;             // percent: the tax on companies' profits in your realm (core.ts, taxable)
  toll: number;              // percent, on state lanes
  ind: Record<IndKey, Mode>;
  charters: Partial<Record<IndKey, Charter>>;
  progs: Partial<Record<ProgKey, Program>>;
  cooldown: Partial<Record<IndKey, number>>; // day each industry can change again
  foughtUntil: number;       // day the fleet can fight again
  flags: Record<string, number>;
  demands: BlocDemand[];         // what the blocs of your government have demanded, and by when (demands.ts)
  sys: Sys[];
  lanes: Lane[];
  dark: { a: number; b: number }[]; // old Hegemony lanes between your systems, unlit; cheap to relight (see region.ts)
  fleet: Fleet;
  mercs: { str: number; until: number };
  pir: { str: number; refuge: number | null; until: number };
  co: Record<CoId, Company>;
  pets: Petition[];
  pid: number;
  log: LogEntry[];
  events: GameEvent[];       // drained by the UI each frame
  acc: { rev: number; cost: number; tariffDays: Record<number, number> }; // accrued this year
  lastRev: number;
  over: null | Over;
  cmds: LoggedCommand[];     // every command given, in order (see commands.ts)
}

/** Per-tick economic snapshot computed by econ(). Never stored in state. */
export interface Econ {
  out: number[];
  tv: number[];
  total: number;
  use: Record<string, number>;
  lt: Record<string, number>;  // tolls each lane earns its owner, per year, by lane key
  toll: Record<Owner, number>;
  rev: Record<RevKey, number>;
  rm: Record<number, number>;
  rp: Record<number, Record<'duty' | 'mono' | 'arms' | 'head' | 'tribute', number>>; // what each colony remits, by source, after skimming
  sk: Record<number, number>;
  ci: Record<CoId, CoIncome>;  // each company's income, per year, before charter fees
  paid: Record<CoId, number>; // charter fees each company pays you, per year
  tax: Record<CoId, number>;  // profits tax each company pays you, per year, after what it avoids
  cost: Record<CostKey, number>;
  revT: number;
  costT: number;
  net: number;
}
export type CoIncome = Record<'base' | 'ships' | 'arms' | 'tolls' | 'works' | 'colonies' | 'contracts' | 'abroad', number>;
export type RevKey = 'customs' | 'core' | 'duty' | 'head' | 'mono' | 'arms' | 'tolls' | `fees_${CoId}` | 'cotax' | 'outposts' | 'tribute';
export type CostKey = 'campaign' | 'indemnity' | 'infrastructure' | 'supply' | 'fleet' | 'lanes' | 'yards' | 'arsenal' | 'interest' | 'advance' | 'programs' | 'ostrevan' | 'bonds' | 'settlers' | 'garrison' | 'depots';
export interface Pressure { t: string; v: number }
