// Core data types for the simulation. The whole game state is one plain,
// JSON-serialisable object (GameState) so it can be saved, loaded and tested.

export type Obl = 'duty' | 'head' | 'levy' | 'mono';
export type IndKey = 'ships' | 'lanes' | 'arms';
export type Mode = 'state' | 'charter' | 'open';
export type Owner = 'state' | 'mer' | 'ind';
export type Trait = 'loyalist' | 'mercantile' | 'autonomist' | 'corrupt';
export type Tone = 'info' | 'good' | 'bad';
export type SysKind = 'cap' | 'col' | 'site' | 'haven';

export interface LedgerEntry { day: number; t: string; v: number }
export interface Governor { name: string; trait: Trait; known: boolean }

/**
 * A star system. One shape for every kind keeps the code simple; fields that
 * don't apply to a kind keep neutral defaults (see makeSystem in data.ts).
 */
export interface Sys {
  id: number;
  name: string;
  k: SysKind;
  x: number;
  y: number;
  desc: string;
  pop: number;          // millions (cap, col)
  prod: number;         // output per million (cap, col)
  raided: number;       // current output loss from a raid, 0..0.4, decays
  lastRaid: number;     // day of the last successful raid, -1 if never
  // colonies
  gw: number;           // goodwill 0..100
  trend: number;        // goodwill change per year at the last tick
  compact: Record<Obl, boolean>;  // what the colony accepts that it owes you
  imp: { head: boolean; levy: boolean }; // per-colony obligations you impose
  gov: Governor;
  min: boolean;         // minority homeworld: resents impositions 1.5x
  rebels: number;
  sec: boolean;         // seceded
  warned: boolean;      // unrest warning already sent
  free: boolean;        // free port: no duties
  ledger: LedgerEntry[];
  // sites
  res: string;
  dev: null | 'state' | 'mer';
}

export interface Lane { a: number; b: number; o: Owner }

export interface Fleet {
  at: number;        // last system reached
  path: number[];    // remaining waypoints; empty when docked at `at`
  x: number;
  y: number;
  ships: number[];   // quality of each warship
}

export interface PetitionParams { c?: number; o?: Obl; k?: IndKey }
export interface Petition { id: number; type: string; p: PetitionParams; due: number }

export interface LogEntry { day: number; t: string; k: Tone }
export type EventType = 'petition' | 'raid' | 'unrest' | 'secession' | 'year' | 'info';
export interface GameEvent { type: EventType; t: string }

export interface Meridian { cash: number; op: number; toll: number; panicUntil: number; prem: number }

export interface Over {
  t: string;
  x: string;
  st: { score: number; gdp: number; avg: number; debt: number; held: number };
}

export interface GameState {
  v: 2;
  rng: number;               // seeded RNG state (see rng.ts)
  day: number;               // whole days elapsed; a year is YEAR days
  frac: number;              // fractional day carried between frames
  years: number;             // game length in years
  budget: number;            // spendable this year
  spent: number;
  reserve: number;
  debt: number;
  adv: number;               // advance taken against next year's budget
  auth: number;              // authority, 0..10
  tariff: number;            // percent
  toll: number;              // percent, on state lanes
  ind: Record<IndKey, Mode>;
  cooldown: Partial<Record<IndKey, number>>; // day each industry can change again
  foughtUntil: number;       // day the fleet can fight again
  flags: Record<string, number>;
  sys: Sys[];
  lanes: Lane[];
  fleet: Fleet;
  mercs: { str: number; until: number };
  pir: { str: number };
  mer: Meridian;
  pets: Petition[];
  pid: number;
  log: LogEntry[];
  events: GameEvent[];       // drained by the UI each frame
  acc: { rev: number; cost: number }; // accrued this year
  lastRev: number;
  over: null | Over;
}

/** Per-tick economic snapshot computed by econ(). Never stored in state. */
export interface Econ {
  out: number[];
  tv: number[];
  total: number;
  use: Record<string, number>;
  toll: Record<Owner, number>;
  rev: Record<RevKey, number>;
  rm: Record<number, number>;
  sk: Record<number, number>;
  mi: Record<'base' | 'ships' | 'arms' | 'tolls' | 'works', number>;
  cost: Record<CostKey, number>;
  revT: number;
  costT: number;
  net: number;
}
export type RevKey = 'core' | 'duty' | 'head' | 'mono' | 'arms' | 'tolls' | 'fees' | 'outposts';
export type CostKey = 'fleet' | 'lanes' | 'yards' | 'arsenal' | 'interest' | 'advance';
export interface Pressure { t: string; v: number }
