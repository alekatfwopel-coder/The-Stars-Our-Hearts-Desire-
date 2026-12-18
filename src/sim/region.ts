// The region around the Hearth Restoration: the other successor states of the fallen Hegemony, the free worlds
// and the lanes between them (docs/GRAND_DESIGN.md, section 4.5). For now this is map content only: the other
// empires don't act yet (roadmap phase 5), so their worlds are not part of the simulation and live here, not in
// GameState. Their ids follow on from the systems in GameState.sys, so that when they join the simulation they
// can be appended to it with the same ids.
import type { Mode } from './types';

export type EmpId = 'hearth' | 'throne' | 'houses' | 'ports' | 'integrate' | 'vantor' | 'choirs' | 'marches';

export interface EmpireInfo {
  name: string;
  short: string;
  color: string;
  peoples: string;
  gov: string;
  /** How it runs the three industries every empire has today. */
  ind: Record<'ships' | 'lanes' | 'arms', Mode>;
  desc: string;
  /** Where its name goes on the map, in empty space at the edge of its territory. */
  label: [number, number];
}

/** The empire the player governs. */
export const HOME: EmpId = 'hearth';

export const EMPIRES: Record<EmpId, EmpireInfo> = {
  hearth: {
    name: 'The Hearth Restoration', short: 'Restoration', color: '#f1e6cc',
    peoples: 'Humans, with Antari and Adapted minorities', gov: 'A bureaucratic monarchy, run by the Chancery',
    ind: { ships: 'state', lanes: 'state', arms: 'state' },
    desc: 'Your realm. The old capital of the Hegemony, the largest and proudest of its heirs. It claims everything the Hegemony ruled, and inherited its debts and its brittle compacts.',
    label: [520, -40],
  },
  throne: {
    name: 'The Throne of Antar', short: 'Throne', color: '#b48cd8',
    peoples: 'Antar only', gov: 'An ancient monarchy with a council of elders',
    ind: { ships: 'charter', lanes: 'state', arms: 'state' },
    desc: 'The last fragment of the Antari realm that ruled this sector before humans came, a client kingdom under the Hegemony and free again. Small, poor and ancient. Every Antari in the sector looks to it.',
    label: [-760, 1350],
  },
  houses: {
    name: 'The Antari Houses', short: 'Houses', color: '#d58ab0',
    peoples: 'Antar, housed and unhoused, with human minorities', gov: 'A council of great houses that elects a speaker',
    ind: { ships: 'charter', lanes: 'charter', arms: 'charter' },
    desc: 'Former Hegemony provinces where the great Antari houses took over when Hearth fell. Rich, patient and practical. It reveres the Throne and has no wish to obey it.',
    label: [-760, -790],
  },
  ports: {
    name: 'The Kessa Free Ports', short: 'Free Ports', color: '#4fc0b0',
    peoples: 'Voidborn humans and Antari, with Haskari traders', gov: 'A merchant republic: an elected council of trading houses',
    ind: { ships: 'open', lanes: 'open', arms: 'open' },
    desc: 'A small territory with enormous trade. Rich, poorly defended and full of smugglers.',
    label: [1640, 740],
  },
  integrate: {
    name: 'The Integrate', short: 'Integrate', color: '#7fa7d9',
    peoples: 'Integrated humans and Antari: cyborgs', gov: 'A technocracy: a council of engineers',
    ind: { ships: 'state', lanes: 'charter', arms: 'state' },
    desc: 'Defined by a way of life, not a race. It makes the parts every cyborg in the sector depends on. Disciplined and short of people.',
    label: [480, -340],
  },
  vantor: {
    name: 'The Vantor Concession', short: 'Vantor', color: '#d9b45a',
    peoples: 'Humans, Voidborn and Antar', gov: 'A corporate board answering to shareholders',
    ind: { ships: 'open', lanes: 'state', arms: 'charter' },
    desc: 'The provinces the Vantor Bank seized as collateral when the Hegemony defaulted. Efficient and rich. Its colonies owe it what their contracts say, and not a credit more.',
    label: [1650, -930],
  },
  choirs: {
    name: 'The Khlalomn Choirs', short: 'Choirs', color: '#8fcf6a',
    peoples: 'Khlalomn only', gov: 'A league of choirs; its centre is a choir of envoys',
    ind: { ships: 'state', lanes: 'state', arms: 'state' },
    desc: 'Outside the old Hegemony. Each Khlalomn world is one choir, a single slow mind that is unshakeable at home. The league as a whole is slow to agree, and every new colony may become a choir of its own.',
    label: [1750, 1430],
  },
  marches: {
    name: 'The Haskari Marches', short: 'Marches', color: '#d27a4f',
    peoples: 'Haskari, unhoused Antar and human outcasts', gov: 'A confederation of oaths with a weak centre',
    ind: { ships: 'open', lanes: 'open', arms: 'open' },
    desc: 'Loose and warlike: a haven for mercenaries and for those who fled the others. A Haskari keeps an oath to the death and owes nothing they did not swear.',
    label: [600, 1430],
  },
};

/** A world of another empire, or a free world (emp null). `pop` in millions; 0 for an unsettled world an empire claims. */
export interface RealmWorld { id: number; name: string; emp: EmpId | null; x: number; y: number; pop: number; cap?: true; desc?: string }

const w = (id: number, name: string, emp: EmpId | null, x: number, y: number, pop: number, desc?: string, cap?: true): RealmWorld =>
  ({ id, name, emp, x, y, pop, ...(desc ? { desc } : {}), ...(cap ? { cap } : {}) });

export const REALM: RealmWorld[] = [
  w(20, 'Calaventh', 'houses', -760, -40, 30, 'Seat of the speaker of the great houses, chosen among themselves every twelve years.', true),
  w(21, 'Ostrevan Hall', 'houses', -470, 170, 9, 'Home of House Ostrevan, the great house that also lends and trades in your realm.'),
  w(22, 'Mirelle', 'houses', -1060, -260, 12),
  w(23, 'Oriskan', 'houses', -420, -290, 8),
  w(24, 'Haldis', 'houses', -1120, 250, 0),
  w(25, 'Sarn', 'houses', -720, -470, 0),
  w(26, 'Evenmere', 'houses', -1130, -640, 0),
  w(27, 'Tirel', 'houses', -680, 360, 0),
  w(28, 'Quessa', 'houses', -960, 500, 0),
  w(29, 'Ambrel', 'houses', -380, -620, 0),

  w(30, 'Iluvant', 'throne', -760, 960, 14, 'The Throne world. Its beacons are the oldest still burning in the sector.', true),
  w(31, 'Seren', 'throne', -480, 820, 5),
  w(32, 'Ophal', 'throne', -1050, 800, 0),
  w(33, 'Aster Quiet', 'throne', -940, 1190, 0),
  w(34, 'Vel Isra', 'throne', -520, 1160, 0),

  w(35, 'Ferrule', 'integrate', 480, -650, 18, 'Council seat of the Integrate and the greatest fabricator in the sector. Every cyborg’s spare parts are made or licensed here.', true),
  w(36, 'Lattice', 'integrate', 240, -520, 6),
  w(37, 'Cathode', 'integrate', 720, -510, 7),
  w(38, 'Gauge', 'integrate', 320, -830, 0),
  w(39, 'Torque', 'integrate', 660, -840, 0),
  w(40, 'Coil', 'integrate', 90, -720, 0),
  w(41, 'Kiln', 'integrate', 880, -700, 0),
  w(42, 'Solder Point', 'integrate', 500, -950, 0),

  w(43, 'Vantor', 'vantor', 1600, -520, 26, 'Seat of the board. The Vantor Bank took these provinces as collateral when the Hegemony defaulted, and has run them at a profit ever since.', true),
  w(44, 'Tallis', 'vantor', 1300, -720, 10),
  w(45, 'Escrow', 'vantor', 1360, -320, 0),
  w(46, 'Sterling', 'vantor', 1860, -770, 0),
  w(47, 'Bourse', 'vantor', 1900, -400, 12),
  w(48, 'Calloway', 'vantor', 2120, -620, 0),
  w(49, 'Parity', 'vantor', 1660, -200, 9),
  w(50, 'Ashcombe', 'vantor', 1180, -500, 0),
  w(51, 'Dunholm', 'vantor', 2080, -170, 0),

  w(52, 'Port Kessa', 'ports', 1460, 340, 16, 'Where the council of trading houses sits. More cargo passes through its docks than through Hearth.', true),
  w(53, 'Wayfarer', 'ports', 1300, 140, 0),
  w(54, 'Brine', 'ports', 1720, 170, 6),
  w(55, 'Tollgate', 'ports', 1290, 540, 0),
  w(56, 'Quayside', 'ports', 1660, 580, 8),
  w(57, 'Hallow Dock', 'ports', 1920, 380, 0),

  w(58, 'Ssuhl', 'choirs', 1760, 1060, 20, 'The choir of envoys meets here. The league’s choirs send voices to it to agree, slowly, on what the league will do.', true),
  w(59, 'Khev', 'choirs', 1460, 880, 9),
  w(60, 'Oolm', 'choirs', 1340, 1160, 0),
  w(61, 'Thrae', 'choirs', 1600, 1280, 0),
  w(62, 'Umbrin', 'choirs', 2020, 880, 8),
  w(63, 'Hlass', 'choirs', 2130, 1200, 0),
  w(64, 'Vesh', 'choirs', 1860, 1300, 0),
  w(65, 'Ndra', 'choirs', 1980, 1080, 0),

  w(66, 'Haskar', 'marches', 600, 1110, 15, 'Where the families of the Marches swear their oaths before the High Seat. The centre is weak; the oaths are not.', true),
  w(67, 'Oathstone', 'marches', 400, 930, 6),
  w(68, 'Grimhold', 'marches', 860, 970, 7),
  w(69, 'Varga', 'marches', 220, 1190, 0),
  w(70, 'Thorn', 'marches', 450, 1270, 0),
  w(71, 'Kettle', 'marches', 1020, 1190, 0),
  w(72, 'Sworn Hill', 'marches', 770, 1280, 0),
  w(73, 'Ironwake', 'marches', 100, 1020, 0),

  w(74, 'Lastlight', null, 1070, -860, 2, 'Ruled by the grandchildren of the last Hegemony garrison. It still flies the old flag and obeys no one.'),
  w(75, 'Nimbus', null, -130, -880, 1, 'Habitats in the clouds of a gas giant, which declared themselves free when the lanes went dark.'),
  w(76, 'Orrery', null, -220, -40, 3, 'An old Antari observatory world, home to scholars of every race. It pays no one and everyone leaves it alone.'),
  w(77, 'Gallowmere', null, 280, 790, 2, 'Miners and runaways who govern themselves, and keep a Haskari oath of protection to stay that way.'),
];

/** An empire's name in the middle of a sentence: "the Integrate", not "The Integrate". */
export const midName = (e: EmpId) => EMPIRES[e].name.replace(/^The /, 'the ');

export const realmWorld = (id: number) => REALM.find((r) => r.id === id);
export const capitalOf = (e: EmpId) => REALM.find((r) => r.emp === e && r.cap);
/** Every world an empire claims, settled or not. */
export const worldsOf = (e: EmpId) => REALM.filter((r) => r.emp === e);
/** The worlds an empire has actually settled. Most of the region is still empty: the Sundering emptied many worlds. */
export const settledOf = (e: EmpId) => worldsOf(e).filter((r) => r.pop > 0);

/** Lanes joining a set of worlds, built outward from the first along the shortest hops, nearest first. */
function grow(W: RealmWorld[], e: EmpId) {
  const L: { a: number; b: number; emp: EmpId }[] = [];
  const In = W.slice(0, 1), out = W.slice(1);
  while (out.length) {
    let best: [RealmWorld, RealmWorld, number] | null = null;
    for (const a of In) for (const b of out) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d < best[2]) best = [a, b, d]; }
    const [a, b] = best!;
    L.push({ a: a.id, b: b.id, emp: e });
    In.push(b); out.splice(out.indexOf(b), 1);
  }
  return L;
}
const byCapital = (W: RealmWorld[]) => [...W.filter((r) => r.cap), ...W.filter((r) => !r.cap)];
const EMP_IDS = Object.keys(EMPIRES) as EmpId[];
/** How many lanes each empire still keeps lit, nearest its capital first. The Sundering left everyone short of lanes. */
const LIT: Record<EmpId, number> = { hearth: 0, throne: 1, houses: 2, ports: 2, integrate: 2, vantor: 3, choirs: 2, marches: 1 };
/** The lanes other empires keep lit, between worlds they have settled. */
export const REALM_LANES = EMP_IDS.flatMap((e) => grow(byCapital(settledOf(e)), e).slice(0, LIT[e]));

/**
 * The Old Trunk: the Hegemony's great highway, from the Antari Houses through Hearth to the Khlalomn Choirs. It went
 * dark in the Sundering, but its beacons still stand. It is the only dark lane: every other lane in the region is
 * built by someone, wherever they choose. Relighting a stretch costs half as much as a new lane, however long it is.
 * The stretches between your own systems start in GameState.dark; the rest run through other realms and are only
 * drawn for now.
 */
export const DARK_LANES: [number, number][] = [
  [20, 76], [76, 10], [10, 1], // Calaventh – Orrery – Merrow – Tarrow (Tarrow – Hearth is lit)
  [0, 4], [4, 15], [15, 59], [59, 58], // Hearth – Dunmore – Ember – Khev – Ssuhl
];
/** What the Old Trunk is called. */
export const TRUNK = 'the Old Trunk';

/** The bounds of the whole region, in map units. */
export const REGION_BOX = { x: -1400, y: -1080, w: 3900, h: 2540 };
