// First-game guidance: short hints that appear when they become relevant, one at a time.
// They only read the game state; which hints the player has seen is kept in the browser, not in the save.
import { CO, COS, YEAR, cols, type Econ, type GameState } from '../sim';
import type { Tab } from './view';

export interface Hint {
  id: string;
  title: string;
  text: string;
  go?: { label: string; tab: Tab; sel?: number; scroll?: string };
}

type Rule = (S: GameState, E: Econ) => Hint | null;

/** In priority order: the first unseen hint whose moment has come is shown. */
const RULES: Rule[] = [
  () => ({
    id: 'start', title: 'You are the government, not the economy',
    text: "Colonies, two companies and private haulers run the Hearth cluster's economy for their own reasons. You set the rules, answer their requests and keep the colonies from breaking away. The game is paused: press Space or Resume when you're ready.",
  }),
  (S) => (S.pets.length ? {
    id: 'desk', title: 'Requests wait in the Council',
    text: 'Each option shows what it will do. Answer before the deadline, or the cautious option is taken for you. Think twice before granting a charter: an industry stays as it is for years once you change it.',
    go: { label: 'Open the Council', tab: 'pet' },
  } : null),
  (S) => (S.day >= 20 ? {
    id: 'policy', title: 'Who runs what',
    text: "The Chancery shows who runs shipbuilding, hyperlanes and arms, what each choice earns and costs you, and what each company thinks of you. You start with state monopolies everywhere. Changing that takes authority and can't be undone quickly.",
    go: { label: 'Open the Chancery', tab: 'pol' },
  } : null),
  (S) => {
    const c = cols(S).find((x) => !x.sec && x.gw < 30);
    return c ? {
      id: 'unrest', title: `Rebels are arming in ${c.name}`,
      text: 'Below 30 goodwill, rebels arm. At 10 or less, with rebels stronger than your fleet there, a colony breaks away, and losing two ends your government. Grants, lifting impositions and sending the fleet all help.',
      go: { label: `Show ${c.name}`, tab: 'sys', sel: c.id },
    } : null;
  },
  (S) => {
    const c = cols(S).find((x) => !x.sec && x.trend < -0.5);
    return c ? {
      id: 'colony', title: `${c.name}'s goodwill is falling`,
      text: 'Every colony shows why its goodwill moves, what its compact accepts that it owes you, and what it remembers. Click a colony on the map to see.',
      go: { label: `Show ${c.name}`, tab: 'sys', sel: c.id },
    } : null;
  },
  (S) => {
    const c = S.sys.find((x) => x.lastRaid >= 0);
    return c ? {
      id: 'raid', title: `Pirates raided ${c.name}`,
      text: 'Raids cut output and goodwill. Park the fleet at a colony to guard it, or at the Maw to blockade the pirates and slow their growth.',
      go: { label: 'Show the Maw', tab: 'sys', sel: S.sys.find((x) => x.k === 'haven')!.id },
    } : null;
  },
  (S) => (S.pets.some((p) => p.type === 'renew') ? {
    id: 'renew', title: 'A charter is running out',
    text: "This is the cheapest moment to change who runs an industry: renewing, handing it to the other company or opening the market costs no authority now.",
    go: { label: 'Open the Council', tab: 'pet' },
  } : null),
  (S) => (S.day % YEAR >= YEAR - 60 && S.budget - S.spent >= 40 ? {
    id: 'year', title: 'The year ends with money unspent',
    text: "Unspent budget flows into the service you choose in the Treasury: colonial relief unless you pick another. Grants, warships and outposts may serve you better. Next year's budget is what your revenue brings in, minus costs.",
    go: { label: 'See the books', tab: 'pol', scroll: 'books' },
  } : null),
  (S) => {
    const w = S.sys.find((s) => s.k === 'wild' && s.found < 0);
    return S.day >= 2 * YEAR && w && !S.sys.some((s) => s.found >= 0) ? {
      id: 'frontier', title: 'Worlds waiting to be settled',
      text: `${w.name} and two other worlds have no one on them yet. A colony costs far more than a year's budget, so you would have to borrow, but a young colony grows fast and can become the richest in the cluster.`,
      go: { label: `Show ${w.name}`, tab: 'sys', sel: w.id },
    } : null;
  },
  (S) => (S.reserve >= 300 && !Object.keys(S.progs).length ? {
    id: 'programs', title: 'Money is piling up in the reserve',
    text: 'Programs turn money into lasting effects: relief for the colonies, industrialisation, research, a naval academy and more. They cost authority to establish and far more to abolish, and their bureaucracy grows more expensive every year.',
    go: { label: 'See the programs', tab: 'pol', scroll: 'programs' },
  } : null),
  (S) => (S.auth >= 50 ? {
    id: 'auth', title: 'You have authority to spend',
    text: 'Authority grows each year and buys political moves: negotiating compacts, recalling governors, changing who runs an industry. It is capped at 100, so unused authority is wasted.',
    go: { label: 'See your authority', tab: 'pol', scroll: 'auth' },
  } : null),
  (S) => {
    const co = COS.find((c) => S.co[c].op < 35);
    return co ? {
      id: 'company', title: `${CO[co].short} is cooling toward you`,
      text: 'Each company shows why its opinion moves. A cold company stops bidding for charters and starts making trouble.',
      go: { label: 'See the companies', tab: 'pol', scroll: 'co-' + co },
    } : null;
  },
];

/** The hint to show now, or null. */
export function nextHint(S: GameState, E: Econ, seen: string[]): Hint | null {
  for (const r of RULES) {
    const h = r(S, E);
    if (h && !seen.includes(h.id)) return h;
  }
  return null;
}
