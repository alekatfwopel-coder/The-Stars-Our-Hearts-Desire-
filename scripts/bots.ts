// Scripted players used by the balance check and tests. Each bot acts once a
// month of game time. They are deliberately simple: the point is to catch a
// single strategy becoming dominant, not to play well. Like the player, they act only through commands (run).
import { integrateBlock,
  avail, bid, openWorld, totalDebt, gateBlock, GATE_COST, BOND_BLOCK, bondRoom, chartersOf, COLONY_COST, OST_LOAN, ostRefusal, PROG, voyage, newGame, advance, rival, run, score, YEAR, EMPIRES, RIVALS, foreignColonies, outlook, type Rival, type CoId, type GameState, type IndKey, type Petition, type Rung,
} from '../src/sim';

export type Bot = (S: GameState) => void;

/** Establish a program once there is authority to spare. */
const program = (S: GameState, p: 'welfare' | 'industry') => { if (!S.progs[p] && S.auth >= PROG[p].est + 20) run(S, { type: 'establish', p }); };
/**
 * Found colonies on unsettled worlds, up to `max`, one expedition at a time. Raises the money from the reserve,
 * then treasury bonds, then House Ostrevan, then Meridian.
 */
const settle = (S: GameState, max: number, claims = false) => {
  const founded = S.sys.filter((s) => s.found >= 0 && s.by === 'state').length;
  if (founded >= max || S.voyages.some((v) => v.by === 'state' && v.cargo.col)) return;
  const to = S.sys.filter((s) => (claims ? openWorld(S, s) : s.k === 'wild' && s.found < 0)).sort((a, b) => voyage(S, a.id) - voyage(S, b.id))[0];
  if (!to) return;
  const need = () => COLONY_COST + GATE_COST - avail(S);
  if (Math.floor(S.reserve) + bondRoom(S) + (ostRefusal(S) ? 0 : OST_LOAN) + 300 < need()) return;
  while (need() > 0 && S.reserve >= 1) run(S, { type: 'draw' });
  while (need() > 0 && bondRoom(S) >= BOND_BLOCK) run(S, { type: 'bonds' });
  if (need() > 0 && !ostRefusal(S)) run(S, { type: 'ostLoan' });
  for (let i = 0; i < 3 && need() > 0; i++) run(S, { type: 'loan' });
  run(S, { type: 'colonize', id: to.id });
};
/** Open these markets as soon as there is the authority, keep them open (decline charter offers), and otherwise answer yes. */
const opener = (S: GameState, ks: IndKey[]) => {
  for (const k of ks) if (S.ind[k] !== 'open') run(S, { type: 'industry', k, mode: 'open' });
  answerAll(S, (t) => (t === 'charter' ? 1 : t === 'renew' ? 2 : (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 6) ? 1 : 0));
  if (avail(S) >= 42 && S.fleet.ships.length < 6) run(S, { type: 'commission' });
};
const lowest = (S: GameState) => S.sys.filter((s) => s.k === 'col' && !s.sec && !s.unaligned).sort((a, b) => a.gw - b.gw)[0];
const answerAll = (S: GameState, pick: (type: string, P: Petition) => number) => {
  for (const P of [...S.pets]) run(S, { type: 'answer', id: P.id, i: pick(P.type, P) });
};

export const BOTS: Record<string, Bot> = {
  /** Does nothing. Should lose. */
  passive: () => {},

  /** Says yes to everything, buys some ships, props up the unhappiest colony, funds colonial relief. Ends up chartering. */
  charterer: (S) => {
    program(S, 'welfare');
    if (S.emig !== 'recruit' && S.auth >= 30) run(S, { type: 'emigration', to: 'recruit' });
    answerAll(S, (t) => (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 8) ? 1 : 0);
    const low = lowest(S);
    if (low && low.gw < 45 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 8) run(S, { type: 'commission' });
  },

  /** Keeps every monopoly, builds its own lanes, refuses Meridian, hunts pirates, funds industrialisation. */
  statist: (S) => {
    program(S, 'industry');
    if (S.comms !== 'censor' && S.auth >= 40) run(S, { type: 'comms', to: 'censor' }); // runs the relays itself
    if (S.mint !== 'state' && S.comms === 'censor' && S.auth >= 40) run(S, { type: 'mint', to: 'state' }); // and the mint
    if (S.fuel !== 'state' && S.mint === 'state' && S.auth >= 40) run(S, { type: 'fuel', to: 'state' }); // and the fuel depots
    if (S.mint === 'state' && S.budget - S.spent < 30 && S.infl < 4) run(S, { type: 'print' }); // printing a little when the year's budget runs low
    answerAll(S, (t) => (['charter', 'loan', 'freeport', 'council', 'tariffcut', 'precedence', 'autonomy'].includes(t) ? 1 : 0));
    // Lights its own gateways, one ship at a time: the colonies first, then the resource sites.
    const next = [2, 3, 5, 7, 6, 8].find((id) => !gateBlock(S, id));
    if (next !== undefined && !S.voyages.some((v) => v.by === 'state' && !v.cargo.col) && avail(S) >= GATE_COST) run(S, { type: 'gateway', id: next });
    const low = lowest(S);
    if (low && low.gw < 40 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 9) run(S, { type: 'commission' });
    const willing = S.sys.find((c) => c.k === 'col' && !c.sec && !c.unaligned && !integrateBlock(S, c)); // brings willing colonies closer in
    if (willing && S.auth >= 50) run(S, { type: 'integrate', id: willing.id });
    const brink = S.sys.find((c) => c.k === 'col' && !c.sec && !c.unaligned && c.gw < 20 && c.rung === 'chartered'); // rather home rule than secession
    if (brink) run(S, { type: 'loosen', id: brink.id });
    const F = S.fleet;
    if (!F.path.length) {
      if (F.at === 9) { if (S.pir.str >= 2) run(S, { type: 'assault' }); else run(S, { type: 'fleet', to: 0 }); }
      else if (F.ships.length >= 7 && S.pir.str > 4) run(S, { type: 'fleet', to: 9 });
    }
  },

  /**
   * Opens every market as soon as it has the authority, keeps them open (declines charter offers), and otherwise answers
   * yes. Once every market is open, grants a constitution: the merchants and the colonies' deputies back an open realm.
   */
  liberal: (S) => {
    opener(S, ['ships', 'arms', 'lanes', 'colonies']);
    if (S.emig !== 'free' && Object.values(S.ind).every((m) => m === 'open')) run(S, { type: 'emigration', to: 'free' }); // and lets people move freely
    if (S.comms !== 'free' && S.emig === 'free' && S.auth >= 30) run(S, { type: 'comms', to: 'free' }); // and the news
    if (S.mint !== 'open' && S.comms === 'free' && S.auth >= 30) run(S, { type: 'mint', to: 'open' }); // and the banks
    if (S.fuel !== 'open' && S.mint === 'open' && S.regime.type === 'assembly' && S.auth >= 30) run(S, { type: 'fuel', to: 'open' }); // and, once the assembly sits, fuel
    if (S.regime.type === 'monarchy' && Object.values(S.ind).every((m) => m === 'open') && S.auth >= 60) run(S, { type: 'reform' });
  },

  /** Opens the trade markets like the liberal, keeps colonization in state hands, and borrows to found two colonies as early as it can. */
  settler: (S) => {
    opener(S, ['ships', 'arms', 'lanes']);
    settle(S, 2);
  },

  /**
   * Grows as fast as it can: opens every market, colonization too, so companies and free settlers found colonies
   * alongside its own; founds colonies on the frontier and then on other empires' claims within reach, while its debts
   * stay below a year's revenue; puts unspent budget toward debt; and invites free settlements to join.
   */
  expander: (S) => {
    opener(S, ['ships', 'arms', 'lanes', 'colonies']);
    if (S.emig !== 'recruit' && S.auth >= 30) run(S, { type: 'emigration', to: 'recruit' }); // companies ship the unhappy to the frontier
    if (S.overflow !== 'debt') run(S, { type: 'overflow', to: 'debt' });
    if (totalDebt(S) < S.lastRev) settle(S, 99, true);
    const free = S.sys.find((s) => s.unaligned && !s.sec); // and invites free settlements to join
    if (free && !S.pets.some((p) => p.type === 'accession')) run(S, { type: 'accession', id: free.id });
    const low = lowest(S);
    if (low && low.gw < 40 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
  },

  /**
   * Plays the two companies against each other: splits the charters between them, gives a charter that comes up
   * for renewal to the rival when the holder has more than its share, and refuses Meridian's political demands.
   */
  broker: (S) => {
    const n = (co: CoId) => chartersOf(S, co).length;
    answerAll(S, (t, P) => {
      if (t === 'charter') return n(P.p.co ?? 'mer') <= n(rival(P.p.co ?? 'mer')) ? 0 : 1;
      if (t === 'renew') {
        const k = P.p.k as IndKey, co = S.charters[k]?.co;
        return co && n(co) > n(rival(co)) && bid(S, k, rival(co)).ok ? 1 : 0;
      }
      if (t === 'council' || t === 'tariffcut') return 1;
      return (t === 'loan' && S.debt > 100) || (t === 'lobby' && S.fleet.ships.length >= 8) ? 1 : 0;
    });
    if (S.ind.ships === 'state') run(S, { type: 'charter', k: 'ships', co: 'mer' });
    if (S.ind.arms === 'state') run(S, { type: 'charter', k: 'arms', co: 'ost' });
    const low = lowest(S);
    if (low && low.gw < 45 && avail(S) >= 40) run(S, { type: 'grant', id: low.id });
    if (avail(S) >= 70 && S.fleet.ships.length < 8) run(S, { type: 'commission' });
  },

  /** Squeezes everyone: high tariff, head tax and levy everywhere, refuses relief. Should lose or score badly. */
  greedy: (S) => {
    if (S.tariff !== 25) run(S, { type: 'rate', which: 'tariff', v: 25 });
    if (S.overflow !== 'reserve') run(S, { type: 'overflow', to: 'reserve' }); // no relief, even from leftovers
    for (const c of S.sys) if (c.k === 'col' && !c.sec && !c.unaligned) for (const o of ['head', 'levy'] as const) if (!c.imp[o]) run(S, { type: 'impose', id: c.id, o });
    answerAll(S, (t) => (t === 'exempt' ? 2 : t === 'repudiate' ? 1 : t === 'aid' ? 1 : 0));
  },
};

export function playGame(bot: Bot, seed: number) {
  const S = newGame(seed);
  // Moves on the ladder of autonomy, seen month by month: toward home rule (down) and toward the core (up).
  const rung: Record<number, Rung> = {}, ladder = { down: 0, up: 0 };
  while (!S.over) {
    bot(S);
    advance(S, 30);
    S.events.length = 0;
    for (const c of S.sys) if (c.k === 'col' && !c.sec && !c.unaligned) {
      const was = rung[c.id];
      if (was && was !== c.rung) ladder[RANK[c.rung] > RANK[was] ? 'down' : 'up']++;
      rung[c.id] = c.rung;
    }
  }
  return { result: S.over!.t, ...score(S), years: Math.round(S.day / YEAR), worlds: S.sys.filter((s) => s.owner === S.player).length, colonies: S.ind.colonies, gov: S.regime.type, ladder };
}
/**
 * Phase 5: a century of the other empires, while a viable bot (the settler) governs yours. For each empire: worlds and
 * people at the start and the end, its fleet against the patrol it wants, the lowest its cash fell, and the policies it chose.
 */
export function playCentury(seed: number) {
  const S = newGame(seed);
  S.years = 100;
  const size = (id: Rival) => { const W = foreignColonies(S, id); return { worlds: W.length, pop: W.reduce((a, w) => a + w.pop, 0) }; };
  const start = Object.fromEntries(RIVALS.map((id) => [id, size(id)])) as Record<Rival, { worlds: number; pop: number }>;
  const low = Object.fromEntries(RIVALS.map((id) => [id, Infinity])) as Record<Rival, number>;
  const policies = Object.fromEntries(RIVALS.map((id) => [id, new Set<string>()])) as Record<Rival, Set<string>>;
  while (!S.over) {
    BOTS.settler(S); advance(S, 30); S.events.length = 0;
    for (const id of RIVALS) { low[id] = Math.min(low[id], S.neighbours[id].cash); policies[id].add(S.neighbours[id].policy); }
  }
  return {
    S, years: Math.round(S.day / YEAR),
    empires: RIVALS.map((id) => {
      const end = size(id), g = S.neighbours[id];
      return { id, ships: EMPIRES[id].ind.ships, mint: EMPIRES[id].ind.mint, start: start[id], end, fleet: g.ships, patrol: outlook(id).patrol, low: low[id], policies: [...policies[id]], relations: g.relations, decision: g.decision };
    }),
  };
}

/** Rungs from the most governed to the least; a puppet counts as most governed. */
const RANK: Record<Rung, number> = { puppet: 0, core: 0, chartered: 1, autonomous: 2, protectorate: 3 };
