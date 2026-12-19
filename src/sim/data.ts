// Static content (names, texts) and the starting scenario.
import type { CoId, GameState, Imposable, IndKey, Mode, Obl, Owner, ProgKey, Sys, Trait } from './types';
import { neighbours } from './neighbours';
import { DARK_LANES, HOME, REALM } from './region';
import { START_GROUPS, groupsFor, worldGroups } from './peoples';
import { claimProd } from './claims';
import { startRegime } from './government';
import { startTies } from './ties';
import { worldOf } from './worlds';

/** Days in a game year. One year is one budget cycle. */
export const YEAR = 360;
/** Days per real second at 1x speed (so a year takes a minute). */
export const DAYS_PER_SECOND = 6;
/** How long a petition waits for an answer before the default is taken. */
export const PETITION_DAYS = 120;

export const OBL: Record<Obl, string> = { duty: 'Trade duties', head: 'Head tax', levy: 'Military levy', mono: 'Crown monopolies', creed: 'The official creed', aid: 'Emergency aid', courts: 'Appeals to your courts', appoint: 'Your governor' };
export const OBL_DESC: Record<Obl, string> = {
  duty: 'Set by the tariff on trade.',
  head: 'A tax on each colonist. Set per colony.',
  levy: 'Crews for your navy. Set per colony.',
  mono: 'In force while any industry is a state monopoly or a charter.',
  creed: 'Your creed and tongue taught in its schools: rebels arm at three-quarters pace, and you gain 1 authority a year (5 at most). Set per colony.',
  aid: 'In a year your costs outrun your revenue, it sends emergency aid before you have to borrow. Only by agreement.',
  courts: 'Its people may appeal to your courts, which expose a skimming governor. Set per colony.',
  appoint: 'You appoint its governor, and may audit or recall them. Only by agreement.',
};
/** Every obligation, in the order the compact lists them. */
export const OBLS: Obl[] = ['duty', 'head', 'levy', 'mono', 'creed', 'courts', 'aid', 'appoint'];
/** Obligations you set colony by colony. */
export const IMPOSABLE: Imposable[] = ['head', 'levy', 'creed', 'courts'];
/** Goodwill a year an imposed obligation costs while it is outside the compact (before a minority's 1.5×). */
export const OUTSIDE: Record<Imposable, number> = { head: 3, levy: 3, creed: 2, courts: 1 };
const noImp = (): Record<Imposable, boolean> => ({ head: false, levy: false, creed: false, courts: false });
export const IND: Record<IndKey, string> = { ships: 'Shipbuilding', lanes: 'Hyperlanes', arms: 'Arms', colonies: 'Colonization' };
/** The industries that touch trade. Colonies resent these as monopolies; colonization is not one of them. */
export const TRADE_INDS: IndKey[] = ['ships', 'lanes', 'arms'];
export const MODE_LABEL: Record<Mode, string> = { state: 'State monopoly', charter: 'Charter', open: 'Open market' };
export const IND_INFO: Record<IndKey, Record<Mode, string>> = {
  ships: {
    state: 'You build every hull and take a fee on all trade carried. Hulls are dear, so trade runs at 75%; the yards cost 5% of trade to run, and the economy innovates slowly. Colonies that never accepted monopolies smuggle around it.',
    charter: 'A company builds the hulls and pays you a share of what it earns from them. To colonies, a charter is still a monopoly, but they resent it half as much.',
    open: 'Anyone may build. Trade runs at 115%, the economy grows fastest, and you earn nothing directly. Rebels find ships far more easily.',
  },
  lanes: {
    state: 'Only you light gateways, and you set the toll. Each lane you run costs more to administer than the last.',
    charter: 'Only the charter holder lights gateways, wherever a link pays it. It sets its own tolls and pays you a share of them.',
    open: 'Anyone may light gateways: you, both companies and independent haulers. Private lanes charge their own tolls.',
  },
  arms: {
    state: 'Warships cost 70 at full quality. Arms sales are yours, minus the cost of running the arsenals. Pirates and rebels struggle to arm.',
    charter: 'The charter holder sells you warships and pays you a share of its arms income. Colonies arm small militias.',
    open: 'Warships cost 42 and mercenaries are for hire. Colonies arm their own militias, and so do pirates and rebels.',
  },
  colonies: {
    state: 'Only you found colonies, and you pay for them: 800 cr each, plus support for ten years. They start loyal and accept nearly everything you ask.',
    charter: 'Only the charter holder founds colonies, with its own money, when it can afford to. Investors co-finance company towns under a charter. They share earnings with you, but their loyalty follows their founder.',
    open: 'Anyone may found a colony: you, both companies, and free settlers who come on their own every few years. Free settlements trade on their own. Negotiate their entry and expect resistance to central control.',
  },
};
export const TRAIT: Record<Trait | 'hidden', [string, string]> = {
  loyalist: ['Loyalist', 'Collects what you ask and softens resentment of it.'],
  mercantile: ['Mercantile', 'Close to the merchant houses: hates tariffs above 12%, likes Meridian charters.'],
  autonomist: ['Autonomist', 'Obeys but does not comply: collects only part of anything outside the compact unless the fleet is present.'],
  corrupt: ['Corrupt', 'Keeps a quarter of everything the colony remits.'],
  hidden: ['Pragmatic', 'Gets things done. No complaints on file.'],
};
// Enough names for every colony, even if all starting governors have been recalled, plus replacements.
export const GOV_NAMES = [
  'Mara Quell', 'Tobin Ashe', 'Ludo Ferrant', 'Ines Calder', 'Rhee Sato', 'Dov Marchetti', 'Yara Bek', 'Halvard Moss',
  'Anik Vale', 'Hana Vos', 'Sela Renn', 'Petra Lin', 'Darien Holt', 'Vera Ilyin', 'Ivo Tan', 'Nara Senn',
];
export const AID_REASON: Record<number, string> = {
  1: 'a blight in the southern grain belts',
  2: 'a breach in the habitat ring',
  3: 'a failed hydroponic harvest',
  4: 'a reactor fault under the main dome',
  10: 'storm surges that drowned the first harbours',
  11: 'a terrace collapse above the main settlement',
  12: 'a mine flood in the high valleys',
  13: 'a failing water purifier at the main settlement',
  14: 'a blight in the seed nurseries',
  15: 'an eruption that buried the smelter road',
  16: 'a power failure along the twilight belt',
  17: 'the collapse of an old irrigation dam',
  18: 'storm damage to the landing fields',
  19: 'a food shortage after a lost supply convoy',
};
/** Warship cost and quality under state arsenals or an open market. Under a charter it depends on the holder (CO). */
export const ARMS: Record<'state' | 'open', { c: number; q: number }> = { state: { c: 70, q: 1 }, open: { c: 42, q: 0.9 } };

/** Authority runs from 0 to AUTH_MAX; anything gained above it is lost. */
export const AUTH_MAX = 100;
/** Authority the political moves cost. Changing who runs an industry costs changeCost() in actions.ts. */
export const AUTH_COST = { negotiate: 20, audit: 10, recall: 20 };
/** Programs: institutions the state funds. See core.ts (progE) for how funding becomes effect. */
export interface ProgInfo {
  name: string;
  desc: string;   // what it does at full strength
  effect: (e: number) => string; // what it does at strength e (0..1), in plain words
  est: number;    // authority to establish; abolishing costs PROG_ABOLISH times as much
  scale: number;  // cr a year of work funding that brings it to 63% strength (diminishing returns)
  grants?: true;  // the colonies can run it on grants from the centre
}
const r1 = (v: number) => Math.round(v * 10) / 10, pc = (v: number) => Math.round(v * 100);
export const PROG: Record<ProgKey, ProgInfo> = {
  welfare: { name: 'Colonial relief', desc: 'Grain, medicine and hardship pay for the colonies. At full strength, goodwill +3 a year in every colony.', est: 20, scale: 40, grants: true, effect: (e) => `goodwill +${r1(3 * e)} a year in every colony` },
  industry: { name: 'Industrialisation', desc: 'State credit and engineers for colonial industry. At full strength, colonies grow more productive by 1.2% of their output a year, Hearth by 0.6%.', est: 30, scale: 50, grants: true, effect: (e) => `colonies grow ${r1(1.2 * e)}% more productive a year, Hearth ${r1(0.6 * e)}%` },
  research: { name: 'Research', desc: 'State laboratories and grants to scholars. At full strength, innovation everywhere +50%.', est: 30, scale: 50, effect: (e) => `innovation +${pc(0.5 * e)}% everywhere` },
  academy: { name: 'Naval academy', desc: 'Trains officers for the navy. At full strength, warships fight 30% harder.', est: 20, scale: 30, effect: (e) => `warships fight ${pc(0.3 * e)}% harder` },
  constabulary: { name: 'Frontier constabulary', desc: 'Patrols the lanes near the Maw. At full strength, pirates grow 60% more slowly.', est: 20, scale: 30, grants: true, effect: (e) => `pirates grow ${pc(0.6 * e)}% more slowly` },
  civil: { name: 'Colonial civil service', desc: 'Clerks and inspectors in every colony. At full strength, colonies pay 80% of obligations outside their compact instead of half.', est: 30, scale: 40, effect: (e) => `colonies pay ${pc(0.5 + 0.3 * e)}% of obligations outside their compact, instead of 50%` },
  propaganda: { name: 'Public information office', desc: 'Pamphlets, broadcasts and parades for the government. At full strength, authority +10 a year.', est: 20, scale: 40, effect: (e) => `authority +${Math.round(10 * e)} a year` },
  antari: { name: 'Office of Antari affairs', desc: 'Schools, courts and translators for the Antar. At full strength, goodwill +3 a year at Velan Reach, and House Ostrevan warms to you.', est: 20, scale: 25, grants: true, effect: (e) => `goodwill +${r1(3 * e)} a year at Velan Reach, Ostrevan opinion +${r1(e)} a year` },
  revenue: { name: 'Revenue service', desc: 'Customs officers, assessors and auditors of the public accounts. At full strength, customs, duties, monopolies and head taxes bring in 15% more, companies avoid 30 points less of the profits tax, skimming governors keep 10% of remittances instead of a quarter, and half the hidden skimmers are exposed each year. Only the state can run it.', est: 25, scale: 25, effect: (e) => `customs, duties, monopolies and head taxes +${r1(15 * e)}%; companies avoid ${pc(0.3 * e)} points less tax; skimming governors keep ${Math.round(25 - 15 * e)}% instead of 25%, and ${pc(0.5 * e)}% of hidden ones are exposed a year` },
  bank: { name: 'Colonial development bank', desc: 'Cheap credit for the colonies that are falling behind. At full strength, every colony less productive than the average grows 1.5% more productive a year.', est: 25, scale: 50, grants: true, effect: (e) => `colonies below the average productivity grow ${r1(1.5 * e)}% more productive a year` },
  settlement: { name: 'Settlement office', desc: 'Recruits, outfits and settles colonists. At full strength, your colony expeditions cost 25% less, and your young colonies cost 40% less to support.', est: 20, scale: 40, effect: (e) => `colony expeditions cost ${pc(0.25 * e)}% less, young colonies ${pc(0.4 * e)}% less to support` },
  trade: { name: 'Board of trade', desc: 'Charts, harbour rules, standard weights and a court for merchants\' disputes. At full strength, trade flows 8% more efficiently.', est: 25, scale: 40, effect: (e) => `trade ${r1(8 * e)}% more efficient` },
};
export const PROGS = Object.keys(PROG) as ProgKey[];
/** Abolishing a program costs this many times the authority it took to establish. */
export const PROG_ABOLISH = 3;
/** A new program's bureaucracy costs this much a year, and grows by PROG_CREEP every year. */
export const PROG_OVER = 6;
export const PROG_CREEP = 0.06;
/** The most a program can spend on its work, in cr a year. */
export const PROG_FUND_MAX = 150;
/** Years a new program takes to reach full effect. */
export const PROG_RAMP = 2;
/** A company running a program under contract keeps this share of its work funding as its margin. It never grows. */
export const CONTRACT_MARGIN = 0.15;
/** A company takes a contract only while its opinion of you is at least this. */
export const CONTRACT_OP = 25;
/** Programs run on grants to the colonies: a small fixed office at Hearth, and this share of the usual effect. */
export const GRANT_OVER = 2;
export const GRANT_EFF = 0.75;
/** Handing a program to someone else costs authority (half its establishing cost) and half of how far it had grown. */
export const DELIVER_COST = 0.5;
/** A review of a program's bureau cuts its overhead back to PROG_OVER. It costs authority, can be repeated only
 * every REVIEW_YEARS, and the Chancery resents each review for REVIEW_MEMORY years. */
export const REVIEW_AUTH = 10;
export const REVIEW_YEARS = 5;
export const REVIEW_MEMORY = 3;
/** New programs (see PROG): what each does at full strength. */
export const REVENUE_COLLECT = 0.15; // more collected in customs, duties, monopolies and head taxes
export const REVENUE_AVOID = 0.3;   // points of tax avoidance the revenue service takes away
export const REVENUE_SKIM = 0.15;   // share of remittances a skimming governor no longer keeps
export const REVENUE_EXPOSE = 0.5;  // chance a year that it exposes a hidden skimming governor
export const BANK_GROW = 0.015;     // productivity a year for colonies below the average
export const SETTLE_CUT = 0.25;     // off the cost of your colony expeditions
export const SETTLE_SUPPORT = 0.4;  // off the cost of supporting your young colonies
export const TRADE_EFF = 0.08;      // more efficient trade
/** How long a charter runs before it comes up for renewal. */
export const CHARTER_YEARS = 10;
/** After you change who runs an industry, it stays that way for this long. */
export const LOCK_YEARS = 5;
/** A renewal petition arrives this many days before a charter runs out. */
export const RENEW_NOTICE = 180;
/** Treasury bonds are sold in blocks of this many cr, and fall due this many years later. */
export const BOND_BLOCK = 100;
export const BOND_YEARS = 10;
/** House Ostrevan lends this much at a time, repaid in equal yearly instalments over this many years, and only above this opinion. */
export const OST_LOAN = 200;
export const OST_YEARS = 15;
export const OST_MIN_OP = 40;
/** After a default, lenders charge more for this many years, the extra shrinking to nothing. */
export const DEFAULT_YEARS = 10;

/** The companies' fixed character. Their changing state is GameState.co. */
export interface CoInfo {
  name: string;
  short: string;
  desc: string;
  home: number;                 // the colony whose politics it is tied to
  fee: number;                  // what it pays up front for a charter it bids for
  share: number;                // share of its charter earnings it offers you
  base: [number, number];       // its own trading income: fixed + share of all trade
  shipsCut: number;             // share of all trade it earns holding the shipbuilding charter
  freight: number;              // trade efficiency while it holds the shipbuilding charter
  innov: number;                // how fast the economy innovates while it holds the shipbuilding charter
  arms: { c: number; q: number }; // warship cost and quality while it holds the arms charter
  leak: number;                 // how readily its arms reach pirates and rebels (1 = not at all)
  laneEvery: number;            // days between lanes it builds
  settle: number;               // how fast its opinion returns to neutral (lower = longer memory)
  care: number;                 // how much it minds high tariffs, state monopolies and charters given to its rival
  run: Record<IndKey, string>;  // how it runs each industry, for the bids
  tip: string;                  // its glossary entry (src/ui/tips.ts)
  backing: number;              // outside capital that co-finances its colonies while it holds the colonization charter
  revoke: [number, number];     // opinion it loses when you take its charter early: into state hands, and otherwise
  homeBias: number;             // how much it favours lighting a gateway at its home colony
  wants: IndKey[];              // the industries whose charters it bids for
  fleet: number;                // how strong a fleet it sends under a wartime contract, against the usual (war.ts)
  deliver: Partial<Record<ProgKey, number>>; // programs it will run under contract, and how well (1 = as well as a state bureau)
}
export const CO: Record<CoId, CoInfo> = {
  mer: {
    name: 'Meridian Combine', short: 'Meridian', home: 2,
    desc: 'The cluster\'s great human combine, based in Kessa Ring. It pays well up front, grows fast, and wants political power to match its money.',
    fee: 40, share: 0.25, base: [8, 0.03], shipsCut: 0.1, freight: 0.95, innov: 1, arms: { c: 50, q: 0.8 }, leak: 1.1,
    laneEvery: 90, settle: 0.1, care: 1,
    run: {
      ships: 'Trade runs at 95%. It takes a tenth of all trade in yard fees.',
      lanes: 'Sends a gateway ship every three months to wherever a link pays, at its own tolls, and raises them when it can.',
      arms: 'Sells you warships at 50 cr, built to its margin (80% quality), and lobbies for more. Some of its arms reach the pirates.',
      colonies: 'Founds company towns as soon as it has the cash, run for profit by its own men: mercantile, middling goodwill.',
    },
    tip: 'meridian', backing: 200, revoke: [30, 12], homeBias: 5, wants: ['ships', 'lanes', 'arms', 'colonies'], fleet: 1, deliver: { industry: 1, welfare: 0.85, bank: 1, trade: 1 },
  },
  ost: {
    name: 'House Ostrevan', short: 'Ostrevan', home: 3,
    desc: 'An Antari house older than the Hegemony, seated at Velan Reach. It pays less up front and more each year. Slow, careful, and it remembers everything.',
    fee: 25, share: 0.35, base: [5, 0.015], shipsCut: 0.08, freight: 0.9, innov: 0.85, arms: { c: 62, q: 0.95 }, leak: 1,
    laneEvery: 180, settle: 0.05, care: 0.5,
    run: {
      ships: 'Trade runs at 90%: the house builds sturdy hulls the old way, and the economy innovates a little more slowly.',
      lanes: 'Sends a gateway ship twice a year, favouring Velan Reach, at low tolls it never raises.',
      arms: 'Sells you warships at 62 cr at 95% quality, and keeps its arms out of pirate hands.',
      colonies: 'Founds colonies slowly, settled by Antari families loyal to the house. They are content, but they are Antari: they feel impositions half again as strongly.',
    },
    tip: 'ostrevan', backing: 300, revoke: [35, 20], homeBias: 8, wants: ['ships', 'lanes', 'arms', 'colonies'], fleet: 1, deliver: { welfare: 1, antari: 1.15, settlement: 1 },
  },
  sab: {
    name: 'Sable Exchange', short: 'Sable Exchange', home: 8,
    desc: 'A trading house of the Kessa Free Ports, with its office at Sable Gate. It carries freight, discounts bills and builds fast, light hulls. It minds tariffs more than anyone, and forgets a quarrel as soon as the money flows again.',
    fee: 30, share: 0.3, base: [4, 0.012], shipsCut: 0.08, freight: 1.05, innov: 1.15, arms: { c: 55, q: 0.8 }, leak: 1.2,
    laneEvery: 120, settle: 0.15, care: 1.2,
    run: {
      ships: 'Trade runs at 105%: Free Port hulls are light and fast, and the economy innovates a little faster. It takes 8% of all trade in yard fees.',
      lanes: 'Sends a gateway ship every four months to the links that carry the most freight, at low tolls.',
      arms: 'Does not make arms.',
      colonies: 'Does not found colonies.',
    },
    tip: 'sable', backing: 150, revoke: [25, 10], homeBias: 6, wants: ['ships', 'lanes'], fleet: 1, deliver: { industry: 1.1, civil: 0.9, bank: 1.15, trade: 1.15 },
  },
  cor: {
    name: 'Corvane Fabricators', short: 'Corvane', home: 5,
    desc: 'Integrate fabricators, with a works at Brisk. They make the parts every cyborg in the sector depends on, and the best warships and hulls money can buy. They keep their designs, and their arms, to themselves.',
    fee: 35, share: 0.3, base: [5, 0.008], shipsCut: 0.09, freight: 0.85, innov: 1.5, arms: { c: 66, q: 1.1 }, leak: 0.9,
    laneEvery: 360, settle: 0.08, care: 0.8,
    run: {
      ships: 'Trade runs at 85%: its hulls are dear, but the economy innovates half again as fast. It takes 9% of all trade in yard fees.',
      lanes: 'Does not build lanes.',
      arms: 'Sells you warships at 66 cr, better than your own arsenals make (110% quality), and keeps its arms from the pirates better than anyone.',
      colonies: 'Does not found colonies.',
    },
    tip: 'corvane', backing: 0, revoke: [30, 15], homeBias: 0, wants: ['arms', 'ships'], fleet: 1, deliver: { research: 1.15, academy: 0.9 },
  },
  lan: {
    name: 'Grey Lantern Company', short: 'Grey Lantern', home: 7,
    desc: 'A Haskari mercenary company quartered at Corvo. It keeps its oaths to the letter and owes nothing else. It sells cheap arms and hired ships to anyone who pays, and its stock leaks to whoever pays next.',
    fee: 30, share: 0.2, base: [3, 0.005], shipsCut: 0, freight: 1, innov: 1, arms: { c: 38, q: 0.85 }, leak: 1.4,
    laneEvery: 360, settle: 0.1, care: 0.5,
    run: {
      ships: 'Does not build hulls.',
      lanes: 'Does not build lanes.',
      arms: 'Sells you warships at 38 cr at 85% quality: the cheapest in the sector. Much of its stock reaches pirates and rebels.',
      colonies: 'Does not found colonies.',
    },
    tip: 'lantern', backing: 0, revoke: [25, 15], homeBias: 0, wants: ['arms'], fleet: 1.6, deliver: { constabulary: 1.2, academy: 1 },
  },
};
export const COS = Object.keys(CO) as CoId[];
/** The companies not yet in your realm at the start: their state until they open an office (companies.ts). */
export const NEWCOMERS = () => ({
  sab: { cash: 100, op: 50, toll: 6, panicUntil: 0, prem: 0, since: -1, inv: NO_INV() },
  cor: { cash: 120, op: 50, toll: 10, panicUntil: 0, prem: 0, since: -1, inv: NO_INV() },
  lan: { cash: 80, op: 50, toll: 10, panicUntil: 0, prem: 0, since: -1, inv: NO_INV() },
});
/** A company that has not yet put any surplus to work. */
export const NO_INV = () => ({ home: 0, div: 0, out: 0 });
/** Fleet speed in map units per year. */
export const FLEET_SPEED = { lane: 1600, off: 700 };

/** A new governor's office: no local backing or patron yet, the next local project due on `next`, the term ending on `term`. */
export const office = (next: number, term = next) => ({ support: 0, patron: null, skimming: false, next, term });
const noCompact = (): Record<Obl, boolean> => ({ duty: false, head: false, levy: false, mono: false, creed: false, aid: false, courts: false, appoint: false });

function makeSystem(p: Partial<Sys> & Pick<Sys, 'id' | 'name' | 'k' | 'x' | 'y'>): Sys {
  return {
    owner: null, desc: '', pop: 0, groups: [], prod: 0, raided: 0, lastRaid: -1,
    gw: 50, rung: 'chartered', unaligned: false, consent: 50, grantReady: 0, trend: 0, compact: noCompact(), imp: noImp(),
    gov: { ...office(0), name: '', trait: 'loyalist', known: true }, min: false, rebels: 0, sec: false, warned: false, free: false, ledger: [],
    res: '', dev: null, gate: false, ...worldOf(p.id, p.pop),
    ...p,
    base: p.prod ?? 0,
    found: -1, taken: -1, garrison: false,
    by: null,
  };
}

function colony(id: number, name: string, x: number, y: number, pop: number, prod: number, gw: number,
  compact: Record<Obl, boolean>, govName: string, trait: Trait, min: boolean, desc: string): Sys {
  return makeSystem({
    id, name, k: 'col', x, y, pop, groups: groupsFor(START_GROUPS[id] ?? []), prod, gw, consent: min ? 38 : gw, compact: { ...compact },
    imp: { ...noImp(), head: compact.head, levy: compact.levy },
    gov: { ...office(id * YEAR, Math.round((2 + id * 1.5) * YEAR)), skimming: trait === 'corrupt', name: govName, trait, known: trait !== 'corrupt' }, min, desc,
  });
}

const C = (duty: boolean, head: boolean, levy: boolean, mono: boolean): Record<Obl, boolean> => ({ duty, head, levy, mono, creed: false, aid: false, courts: false, appoint: true });

/** Goodwill a year a colony loses per e-fold of growth in its output per head since the start (2.7× richer: −EXPECT_COL). */
export const EXPECT_COL = 5;
/** Opinion a year a company loses per 100 weight above 60, times how much it cares. */
export const EXPECT_CO = 0.5;

/** Unsettled worlds where a colony can be founded. `prod`: how productive its people will be. */
export const WILD = [
  { id: 10, name: 'Merrow', x: 150, y: 105, prod: 1.1, desc: 'An ocean world under a breathable sky, far out past Tarrow. Rich, if anyone will go so far.' },
  { id: 11, name: 'Aubade', x: 870, y: 120, prod: 1, desc: 'A temperate world the Antar once farmed. Their terraces still climb its hills.' },
  { id: 12, name: 'Calder', x: 170, y: 580, prod: 0.85, desc: 'Cold highlands and deep mines, close to Velan Reach. Hard living, quick to reach.' },
  // The frontier: unclaimed worlds between your realm and your neighbours, farther out.
  { id: 13, name: 'Brightwater', x: 400, y: -270, prod: 1.05, desc: 'A water world beyond Brisk, on the way to the Integrate. Its Hegemony beacon went dark in the Sundering.' },
  { id: 14, name: 'Selk', x: 1110, y: 320, prod: 1.15, desc: 'A warm, fertile world past Sable Gate, a short hop from the Kessa Free Ports, who would like it too.' },
  { id: 15, name: 'Ember', x: 1150, y: 790, prod: 0.9, desc: 'A volcanic world beyond the Maw, rich in metals. Settlers there would need protecting.' },
  { id: 16, name: 'Noon', x: 620, y: 800, prod: 0.95, desc: 'A world that always shows the same face to its sun, habitable along its twilight band. The Haskari Marches lie just beyond.' },
  { id: 17, name: 'Fallow', x: -110, y: 450, prod: 1, desc: 'Abandoned farmland past Halden\'s Drift. Its last colonists left when the lanes failed; their fields are still there.' },
  { id: 18, name: 'Weatherly', x: 990, y: -300, prod: 0.9, desc: 'A stormy world past Aubade, on the road to the Vantor Concession.' },
  { id: 19, name: 'Harrowgate', x: -60, y: -440, prod: 1.2, desc: 'A rich world in the dark between the Antari Houses and the Integrate. Far away, and worth it.' },
];
/** Colonists for a new colony cost this much up front: the ship, the people, their supplies. Far more than a year's budget, on purpose.
 * Construction materials and a gateway are extra (gateways.ts). */
export const COLONY_COST = 650;
const TOWN = (who: string) => ({ consent: 42, gw: 55, compact: C(true, false, false, true), trait: 'mercantile' as Trait, min: false, led: `Founded by ${who}`, pop: 1.5, grow: 0.7 });
/** How a new colony starts, by who founded it. */
// pop: colonists who land (millions). grow: how much of the frontier growth rate (FRONTIER) it gets: the state backs its
// colonies for years; companies less; free settlers are on their own.
export const FOUNDING: Record<Owner, { consent: number; gw: number; compact: Record<Obl, boolean>; trait: Trait; min: boolean; led: string; pop: number; grow: number }> = {
  state: { consent: 70, gw: 70, compact: C(true, false, true, true), trait: 'loyalist', min: false, led: 'Founded by the centre', pop: 2, grow: 1 },
  mer: { consent: 42, gw: 55, compact: C(true, false, false, true), trait: 'mercantile', min: false, led: 'Founded as a Meridian company town', pop: 1.5, grow: 0.7 },
  ost: { consent: 45, gw: 62, compact: C(true, false, false, true), trait: 'loyalist', min: true, led: 'Settled by Antari families of House Ostrevan', pop: 1.5, grow: 0.7 },
  ind: { consent: 25, gw: 50, compact: { ...C(true, false, false, false), appoint: false }, trait: 'autonomist', min: false, led: 'Founded by free settlers, who owe the centre nothing', pop: 0.8, grow: 0.4 },
  // The newcomers don't found colonies (CO[co].wants), but a world they somehow came to own would start as a company town.
  sab: TOWN('Sable Exchange'), cor: TOWN('Corvane Fabricators'), lan: TOWN('Grey Lantern Company'),
};
/** Who founded a colony, in words. */
export const FOUNDER: Record<Owner, string> = { state: 'the state', mer: 'the Meridian Combine', ost: 'House Ostrevan', ind: 'free settlers', sab: 'the Sable Exchange', cor: 'Corvane Fabricators', lan: 'the Grey Lantern Company' };
/** A company founds a colony when it has this much cash to spare; it costs it this much. */
export const CO_COLONY_CASH = 650;
export const CO_COLONY_COST = 500;
/** Under an open market, the chance each month that free settlers set out for an unsettled world. */
export const SETTLER_CHANCE = 0.02;
/** A company earns this share of the output of each colony it founded. */
export const COMPANY_TOWN_CUT = 0.25;
/** Then the colony needs this much a year of support for its first years. */
export const COLONY_SUPPORT = 30;
export const COLONY_SUPPORT_YEARS = 10;
/** Outfitting the expedition takes this long before it sets off. */
export const COLONY_OUTFIT = 90;
/** Colonists who land (millions), and how fast a young colony grows: this extra rate, shrinking to nothing at FRONTIER_POP millions. */
export const COLONISTS = 2;
export const FRONTIER = 0.15;
export const FRONTIER_POP = 20;

/** Systems in the simulation: your realm and the unsettled worlds around it. Other realms' worlds follow on (region.ts). */
export const SYSTEMS = 10 + WILD.length;

/** A new game. The seed decides everything random in it; the UI picks one, the sim never reads the clock. */
export function newGame(seed: number): GameState {
  const S: GameState = {
    v: 49, player: HOME, comms: 'company', fuel: 'company', mint: 'charter', infl: 0, emig: 'closed', migr: { moved: 0, left: 0, came: 0, room: 0 }, regime: startRegime(), voyages: [], overflow: 'relief', navyFund: 0, war: null, neighbours: neighbours(), ties: startTies(), seed: seed | 0, cmds: [], rng: seed | 0, day: 0, frac: 0, years: 30,
    budget: 160, spent: 0, reserve: 0, debt: 0, loans: [], bonds: [], hist: [], defaulted: -1, adv: 0, auth: 30, tariff: 10, cotax: 0, toll: 10,
    ind: { ships: 'state', lanes: 'state', arms: 'state', colonies: 'state' }, charters: {}, progs: {}, cooldown: {}, foughtUntil: 0, flags: {}, demands: [],
    sys: [
      makeSystem({ id: 0, name: 'Hearth', k: 'cap', gate: true, x: 500, y: 330, pop: 40, groups: groupsFor(START_GROUPS[0]), prod: 1, desc: 'Your capital. Its core taxes are always yours, and the navy is based here.' }),
      colony(1, 'Tarrow', 300, 215, 18, 0.9, 65, C(true, false, true, true), 'Ilse Varn', 'loyalist', false, 'Grain world settled by the first wave, proud of its loyalty.'),
      colony(2, 'Kessa Ring', 690, 195, 14, 1.2, 55, C(true, true, false, false), 'Oran Duque', 'mercantile', false, 'Mining habitat run by its merchant houses.'),
      colony(3, 'Velan Reach', 330, 470, 12, 1, 45, C(true, false, false, false), 'Sava Hen', 'autonomist', true, 'An ancient Antari seat. The Antar ruled this sector before humans came; now they are a minority across the cluster and the majority only here.'),
      makeSystem({ id: 4, name: 'Dunmore', k: 'wild', x: 760, y: 445, prod: 1, desc: 'A world close to Hearth whose colony withered in the Sundering, when the lanes went dark and the supply ships stopped. Its domes still stand, empty.' }),
      makeSystem({ id: 5, name: 'Brisk', k: 'site', x: 560, y: 85, res: 'Ore' }),
      makeSystem({ id: 6, name: "Halden's Drift", k: 'site', x: 125, y: 335, res: 'Volatiles' }),
      makeSystem({ id: 7, name: 'Corvo', k: 'site', x: 545, y: 565, res: 'Ice' }),
      makeSystem({ id: 8, name: 'Sable Gate', k: 'site', x: 885, y: 290, res: 'Rare metals' }),
      makeSystem({ id: 9, name: 'The Maw', k: 'haven', x: 915, y: 560, desc: 'A pirate haven in the dust at the edge of the cluster.' }),
      ...WILD.map((w) => makeSystem({ ...w, k: 'wild' })),
      // The rest of the region: other empires' worlds and the free worlds, owned by their empires.
      ...REALM.map((r) => makeSystem({ id: r.id, name: r.name, k: 'foreign', x: r.x, y: r.y, pop: r.pop, prod: claimProd(r.id), groups: r.pop ? groupsFor(worldGroups(r.emp, r.id)) : [], desc: r.desc ?? '', owner: r.emp, ...(r.cap ? { seat: true as const } : {}) })),
    ],
    lanes: [{ a: 0, b: 1, o: 'state', cond: 100 }], // Hearth's one working lane; both ends have gateways
    dark: DARK_LANES.filter(([a, b]) => a < SYSTEMS && b < SYSTEMS).map(([a, b]) => ({ a, b })),
    fleet: { stores: YEAR, wear: 0, at: 0, path: [], x: 500, y: 330, ships: [1, 1, 1] },
    mercs: { str: 0, until: 0 },
    pir: { str: 3, refuge: null, until: 0 },
    co: {
      mer: { cash: 120, op: 50, toll: 12, panicUntil: 0, prem: 0, since: 0, inv: NO_INV() },
      ost: { cash: 80, op: 50, toll: 8, panicUntil: 0, prem: 0, since: 0, inv: NO_INV() },
      ...NEWCOMERS(),
    },
    pets: [
      { id: 1, type: 'charter', p: { k: 'ships', co: 'mer' }, due: PETITION_DAYS },
      { id: 2, type: 'tongue', p: {}, due: PETITION_DAYS },
    ],
    pid: 3, log: [], events: [], acc: { rev: 0, cost: 0, tariffDays: {} }, lastRev: 190, over: null,
  };
  for (const s of S.sys) if (s.k === 'cap' || s.k === 'col' || s.k === 'site') s.owner = HOME;
  for (const l of S.lanes) S.sys[l.a].gate = S.sys[l.b].gate = true; // the gateways at either end of each working lane
  return S;
}
