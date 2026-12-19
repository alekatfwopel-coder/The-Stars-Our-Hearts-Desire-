// Entry point: game loop, input handling and saving. Rendering lives in view.ts.
import './style.css';
import './hearth.css';
import './atlas.css';
import { seals } from './insignia';
document.getElementById('crest')!.innerHTML = seals[0];
import * as sim from '../sim';
import { DAYS_PER_SECOND, REGION_BOX, econ, migrate, newGame, type CoId, type Rival, type DiplomaticOrder, type Overflow, type Command, type EventType, type GameState, type IndKey, type Mode, type Obl, type ProgKey, type Emig } from '../sim';
import * as V from './view';
import { initTooltips } from './tooltip';

const SAVE_KEY = 'tsohd-save'; // saves carry their version and are migrated on load (src/sim/save.ts)
const OLD_SAVE_KEYS = ['tsohd-save-v3'];
const SETTINGS_KEY = 'tsohd-settings-v1';
const GUIDE_KEY = 'tsohd-guide-v1';
const TIPS_KEY = 'tsohd-tips-v1';
const $ = (id: string) => document.getElementById(id)!;

const freshGame = () => newGame(Date.now() % 2147483647);
function load(): GameState {
  for (const key of [SAVE_KEY, ...OLD_SAVE_KEYS]) {
    try { const s = migrate(JSON.parse(localStorage.getItem(key) || 'null')); if (s) return s; } catch { /* ignore */ }
  }
  return freshGame();
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); for (const k of OLD_SAVE_KEYS) localStorage.removeItem(k); } catch { /* ignore */ }
}
function loadAuto(): V.UI['auto'] {
  const d: Record<EventType, boolean> = { petition: true, raid: true, unrest: true, secession: true, year: true, info: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return d; }
}

function loadGuide(): { seen: string[]; hints: boolean } {
  try { const g = JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}'); return { seen: Array.isArray(g.seen) ? g.seen : [], hints: g.hints !== false }; } catch { return { seen: [], hints: true }; }
}
function saveGuide() { try { localStorage.setItem(GUIDE_KEY, JSON.stringify({ seen: ui.seen, hints: ui.hints })); } catch { /* ignore */ } }

let S = load();
/** Every change to the game goes through a command, so it is recorded and the game can be replayed. */
const cmd = (c: Command) => sim.run(S, c);
const ui: V.UI = { tab: 'pet', open: false, sel: 0, cargo: { kit: false, gate: true }, bids: null, hideOver: false, ask: false, paused: true, speed: 1, auto: loadAuto(), ...loadGuide(), scrollTo: null, autoLock: localStorage.getItem(TIPS_KEY) === 'auto',
  attn: { pets: [], sys: [], year: false, flash: null }, view: { ...V.HOME_VIEW } };
let panelDirty = true, pointerDown = false, lastPanel = 0, lastMap = 0, lastSave = S.day;

let toastTimer = 0;
function toast(m: string) {
  const t = $('toast');
  t.textContent = m; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove('on'), 2800);
}

/**
 * Replace an element's contents only when they have changed. Replacing a button between the press and the
 * release of a click swallows the click, so nothing that hasn't changed is rebuilt.
 */
const shown = new Map<string, string>();
function put(id: string, html: string) {
  if (shown.get(id) === html) return;
  shown.set(id, html);
  $(id).innerHTML = html;
}
function renderTop() {
  const E = econ(S);
  put('layers', V.layers(ui));
  put('clock', V.clock(S, ui));
  put('stats', V.stats(S));
  put('map-bg', V.mapBg(S, ui));
  put('map-fg', V.map(S, ui, E));
  put('alerts', V.alerts(S, ui));
  $('map').dataset.layer = ui.layer ?? 'realm';
  const b = document.getElementById('books');
  if (b && ui.open && ui.tab === 'pol' && ui.paper === 'books') b.innerHTML = V.books(E);
  return E;
}
function renderPanel(E = econ(S)) {
  ui.attn.pets = ui.attn.pets.filter((id) => S.pets.some((p) => p.id === id)); // answered ones stop glowing
  put('tabs', V.tabs(ui));
  $('drawer').hidden = !ui.open;
  if (ui.open) {
    $('office').textContent = V.office(S, ui);
    const pn = $('panel');
    pn.dataset.tab = ui.tab;
    put('panel', V.panel(S, ui, E));
    if (ui.tab === 'pol') {
      pn.querySelectorAll<HTMLElement>(':scope > [id]').forEach(child => { child.hidden = child.id !== ui.paper; });
    }
  }
  const md = $('modal');
  md.hidden = !(S.over && !ui.hideOver);
  if (!md.hidden) md.innerHTML = V.overModal(S);
  panelDirty = false;
  if (ui.scrollTo) { scrollPanel(ui.scrollTo); ui.scrollTo = null; }
}
function scrollPanel(id: string) {
  const el = document.getElementById(id), pn = $('panel');
  pn.scrollTop = el ? pn.scrollTop + el.getBoundingClientRect().top - pn.getBoundingClientRect().top - 8 : 0;
}
function openPanel(tab: V.Tab, target?: string) {
  ui.open = true;
  ui.tab = tab;
  // A company's card lives on the companies paper: open that paper and scroll to the card.
  const co = tab === 'pol' && target?.startsWith('co-');
  if (tab === 'pol') ui.paper = co ? 'companies' : target ?? ui.paper ?? 'industries';
  ui.scrollTo = co ? target! : tab === 'pol' ? 'top' : target ?? 'top';
}
function closePanel() {
  ui.open = false;
  ui.ask = false;
  ui.scrollTo = null;
  if ($('drawer').contains(document.activeElement)) $('map').focus();
}
function renderAll() { renderPanel(renderTop()); }

/* ---------- loop ---------- */
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!ui.paused && !S.over) {
    const before = S.day;
    sim.advance(S, dt * DAYS_PER_SECOND * ui.speed);
    if (S.day !== before) drainEvents();
    if (S.day - lastSave >= 30) { save(); lastSave = S.day; }
    if (S.over) { ui.paused = true; panelDirty = true; save(); }
  }
  // While a button is held down, leave the page alone, or the click is lost (see put).
  if (!pointerDown && now - lastMap > 100) { lastMap = now; renderTop(); }
  const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'range';
  if (!pointerDown && !typing && (panelDirty || (!ui.paused && now - lastPanel > 700))) { lastPanel = now; renderPanel(); }
  requestAnimationFrame(frame);
}
function drainEvents() {
  for (const e of S.events) {
    // A quiet offer still waits in Council with its normal deadline and default outcome.
    if (e.type === 'petition' && ui.auto.quietCharters && S.pets.some(p => p.id === e.ref && p.type === 'charter')) {
      panelDirty = true;
      continue;
    }
    if (e.type !== 'info' || ui.auto.info) toast(e.t);
    if (ui.auto[e.type]) {
      ui.paused = true;
      if (e.type === 'petition' && e.ref != null) ui.attn.pets.push(e.ref);
      else if (e.type === 'year') ui.attn.year = true;
      else if (e.ref != null && e.type !== 'info') ui.attn.sys.push(e.ref);
    }
    panelDirty = true;
  }
  S.events.length = 0;
}

/* ---------- pausing ---------- */
// Pending decisions keep their own notice until answered, even after resuming.
function resume() {
  ui.paused = false;
  ui.attn = { pets: [], sys: [], year: false, flash: null };
  return undefined;
}
function togglePause() {
  if (!ui.paused) { ui.paused = true; return undefined; }
  return resume();
}
/* ---------- the map's view: zoom and pan ---------- */
const svg = $('map') as unknown as SVGSVGElement;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Keep the view inside the region, between close up and the whole region, and show it. */
function setView() {
  const v = ui.view, B = REGION_BOX;
  v.w = clamp(v.w, 500, B.w);
  const h = v.w * V.MAP_ASPECT;
  v.x = clamp(v.x, B.x - v.w / 3, B.x + B.w - (2 * v.w) / 3);
  v.y = clamp(v.y, B.y - h / 3, B.y + B.h - (2 * h) / 3);
  svg.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${h.toFixed(1)}`);
  lastMap = 0; // redraw symbols at the new scale on the next frame
}
/** A point on the screen, in map units. */
function toMap(cx: number, cy: number) {
  const m = svg.getScreenCTM();
  if (!m) return { x: ui.view.x + ui.view.w / 2, y: ui.view.y + (ui.view.w * V.MAP_ASPECT) / 2 };
  const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}
/** Zoom by a factor (above 1 zooms out), keeping the map point (mx, my) where it is on screen. */
function zoomAt(f: number, mx: number, my: number) {
  const v = ui.view, w = clamp(v.w * f, 500, REGION_BOX.w), r = w / v.w;
  v.x = mx - (mx - v.x) * r; v.y = my - (my - v.y) * r; v.w = w;
  setView();
}
function zoomCentre(f: number) { const v = ui.view; zoomAt(f, v.x + v.w / 2, v.y + (v.w * V.MAP_ASPECT) / 2); }
/** Bring a world into view if it is off screen, keeping the zoom. */
function reveal(id: number) {
  const p = V.world(S, id), v = ui.view, m = svg.getScreenCTM();
  if (!p || !m) return;
  const at = new DOMPoint(p.x, p.y).matrixTransform(m);
  const frame = svg.getBoundingClientRect(), drawer = $('drawer').getBoundingClientRect();
  const sheet = drawer.width >= frame.width - 24;
  if (sheet && at.x > 0 && at.x < frame.right && at.y > frame.top && at.y < frame.bottom) return;
  const right = sheet ? frame.right : drawer.left, bottom = sheet ? drawer.top : frame.bottom;
  if (at.x > 110 && at.x < right - 60 && at.y > frame.top + 80 && at.y < bottom - 85) return;
  // Pan only as much as needed to clear the inspector, without moving the other axis.
  v.x += (at.x - clamp(at.x, sheet ? 60 : 140, right - 90)) / m.a;
  v.y += (at.y - clamp(at.y, frame.top + 85, bottom - 85)) / m.d;
  setView();
}
svg.addEventListener('wheel', (e) => {
  e.preventDefault();
  const p = toMap(e.clientX, e.clientY), dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  zoomAt(Math.exp(clamp(dy, -200, 200) * 0.0015), p.x, p.y);
}, { passive: false });
// Dragging moves the map. A drag is not a click, so the world under the pointer isn't selected when it ends.
let drag: { x: number; y: number; vx: number; vy: number; moved: boolean } | null = null, dragged = false;
svg.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, vx: ui.view.x, vy: ui.view.y, moved: false }; });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  if (!drag.moved) { drag.moved = true; svg.classList.add('dragging'); }
  const k = 1 / (svg.getScreenCTM()?.a || 1);
  ui.view.x = drag.vx - dx * k; ui.view.y = drag.vy - dy * k;
  setView();
});
const endDrag = () => { if (drag?.moved) { dragged = true; setTimeout(() => { dragged = false; }, 0); } drag = null; svg.classList.remove('dragging'); };
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
setView();

/* ---------- input ---------- */
type Data = DOMStringMap;
const A: Record<string, (d: Data) => string | undefined | void> = {
  pause: () => togglePause(),
  speed: (d) => { ui.speed = +d.s!; return ui.paused ? resume() : undefined; },
  sel: (d) => {
    const i = +d.id!;
    ui.attn.sys = ui.attn.sys.filter((x) => x !== i);
    ui.sel = i; openPanel('sys');
  },
  zoom: (d) => {
    if (d.z === 'in') zoomCentre(1 / 1.5);
    else if (d.z === 'out') zoomCentre(1.5);
    else { ui.view = d.z === 'home' ? { ...V.HOME_VIEW } : { x: REGION_BOX.x, y: REGION_BOX.y, w: REGION_BOX.w }; setView(); }
  },
  atlas: closePanel,
  office: (d) => { if (ui.open && ui.tab === d.t) closePanel(); else openPanel(d.t as V.Tab); },
  layer: (d) => { ui.layer = d.layer as V.UI['layer']; },
  voice: (d) => { ui.voice = d.voice as V.UI['voice']; },
  tab: (d) => { openPanel(d.t as V.Tab, d.f); },
  hintok: (d) => { ui.seen.push(d.h!); saveGuide(); },
  hintgo: (d) => {
    ui.seen.push(d.h!); saveGuide();
    openPanel(d.t as V.Tab, d.f);
    if (d.id) ui.sel = +d.id;
  },
  hintoff: () => { ui.hints = false; saveGuide(); return 'Hints are off. You can turn them back on under Journal.'; },
  hintsagain: () => { ui.seen = []; ui.hints = true; saveGuide(); return 'Hints will appear again as they become relevant.'; },
  ind: (d) => {
    const k = d.k as IndKey;
    if (d.m === 'charter') { ui.bids = ui.bids === k ? null : k; return; } // show the companies' bids first
    ui.bids = null;
    return cmd({ type: 'industry', k, mode: d.m as Mode });
  },
  award: (d) => { const m = cmd({ type: 'charter', k: d.k as IndKey, co: d.co as CoId }); if (!m) ui.bids = null; return m; },
  nobids: () => { ui.bids = null; },
  ans: (d) => { cmd({ type: 'answer', id: +d.id!, i: +d.i! }); },
  fleet: (d) => cmd({ type: 'fleet', to: +d.id! }),
  ship: () => cmd({ type: 'commission' }),
  mercs: () => cmd({ type: 'mercs' }),
  develop: (d) => cmd({ type: 'develop', id: +d.id! }),
  grant: (d) => cmd({ type: 'grant', id: +d.id! }),
  imp: (d) => cmd({ type: 'impose', id: +d.id!, o: d.o as sim.Imposable }),
  neg: (d) => cmd({ type: 'negotiate', id: +d.id!, o: d.o as Obl }),
  audit: (d) => cmd({ type: 'audit', id: +d.id! }),
  recall: (d) => cmd({ type: 'recall', id: +d.id! }),
  assault: () => cmd({ type: 'assault' }),
  restore: (d) => cmd({ type: 'restore', id: +d.id! }),
  draw: () => cmd({ type: 'draw' }),
  overflow: (d) => cmd({ type: 'overflow', to: d.to as Overflow }),
  adv: () => cmd({ type: 'takeAdvance' }),
  loan: () => cmd({ type: 'loan' }),
  repay: () => cmd({ type: 'repay' }),
  ostLoan: () => cmd({ type: 'ostLoan' }),
  declare: (d) => cmd({ type: 'declare', id: d.e as Rival }),
  concede: () => cmd({ type: 'concede' }),
  peace: () => cmd({ type: 'peace' }),
  garrison: (d) => cmd({ type: 'garrison', id: +d.id! }),
  escort: (d) => cmd({ type: 'escort', co: d.co as CoId }),
  diplomacy: (d) => cmd({ type: 'diplomacy', id: d.e as Rival, order: d.order as DiplomaticOrder }),
  accession: (d) => cmd({ type: 'accession', id: +d.id! }),
  colonize: (d) => cmd({ type: 'colonize', id: Number(d.id), kit: d.kit === 'true', gate: d.gate === 'true', who: (d.who ?? 'human') as V.UI['cargo']['who'] }),
  settlers: (d) => { ui.cargo.who = d.w as V.UI['cargo']['who']; },
  cargo: (d) => { const k = d.k as 'kit' | 'gate'; ui.cargo[k] = !ui.cargo[k]; },
  gateway: (d) => cmd({ type: 'gateway', id: +d.id! }),
  maintain: (d) => cmd({ type: 'maintain', a: +d.x!, b: +d.y!, keep: d.keep === 'true' }),
  relight: (d) => cmd({ type: 'relight', a: +d.x!, b: +d.y! }),
  reform: () => cmd({ type: 'reform' }),
  integrate: (d) => cmd({ type: 'integrate', id: +d.id! }),
  loosen: (d) => cmd({ type: 'loosen', id: +d.id! }),
  emig: (d) => cmd({ type: 'emigration', to: d.to as Emig }),
  comms: (d) => cmd({ type: 'comms', to: d.to as sim.Comms }),
  fuel: (d) => cmd({ type: 'fuel', to: d.to as sim.Fuel }),
  mint: (d) => cmd({ type: 'mint', to: d.to as sim.Mode }),
  print: () => cmd({ type: 'print' }),
  bonds: () => cmd({ type: 'bonds' }),
  redeem: (d) => cmd({ type: 'redeem', b: Number(d.b) }),
  establish: (d) => cmd({ type: 'establish', p: d.p as ProgKey }),
  abolish: (d) => cmd({ type: 'abolish', p: d.p as ProgKey }),
  deliver: (d) => cmd({ type: 'deliver', p: d.p as ProgKey, by: d.by as sim.Delivery }),
  review: (d) => cmd({ type: 'review', p: d.p as ProgKey }),
  ask: () => { ui.ask = true; },
  noreset: () => { ui.ask = false; },
  reset: () => { S = freshGame(); ui.bids = null; ui.ask = false; ui.hideOver = false; ui.paused = true; closePanel(); ui.tab = 'pet'; ui.sel = 0; ui.paper = undefined;
    ui.attn = { pets: [], sys: [], year: false, flash: null };
    ui.view = { ...V.HOME_VIEW }; setView(); lastSave = 0; },
  view: () => { ui.hideOver = true; closePanel(); },
};
function act(el: HTMLElement) {
  const fn = A[el.dataset.a!];
  if (!fn) return;
  const msg = fn(el.dataset);
  if (msg) toast(msg);
  save();
  panelDirty = true;
  renderAll();
  if (ui.open && ui.tab === 'sys' && ['sel','hintgo'].includes(el.dataset.a!)) reveal(ui.sel);
  if (el.matches('button') && el.matches(':focus') && !el.matches(':focus-visible')) el.blur();
}
document.addEventListener('pointerdown', () => { pointerDown = true; });
document.addEventListener('pointerup', () => { pointerDown = false; });
document.addEventListener('pointercancel', () => { pointerDown = false; });
window.addEventListener('blur', () => { pointerDown = false; });
document.addEventListener('click', (e) => {
  if (dragged) return;
  const t = (e.target as Element).closest<HTMLElement>('[data-a]');
  if (t && !(t as HTMLButtonElement).disabled) act(t);
  else if (!t && ui.open && svg.contains(e.target as Node)) { closePanel(); renderAll(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.open && !document.querySelector('.ttip.locked') && $('modal').hidden) {
    closePanel(); renderAll(); return;
  }
  const t = e.target as HTMLElement;
  if ((e.key === 'Enter' || e.key === ' ') && t.classList?.contains('sys')) { e.preventDefault(); act(t); return; }
  const inField = t instanceof HTMLInputElement || t instanceof HTMLButtonElement;
  if (e.key === ' ' && !inField && !S.over) { e.preventDefault(); togglePause(); panelDirty = true; renderAll(); }
  if (['1', '2', '3'].includes(e.key) && !(t instanceof HTMLInputElement)) { ui.speed = [1, 2, 4][+e.key - 1]; renderAll(); }
});
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement, k = el.dataset?.in as 'tariff' | 'toll' | 'cotax' | 'fund' | undefined;
  if (!k) return;
  if (k === 'fund') {
    const p = el.dataset.p as ProgKey;
    if (+el.value !== S.progs[p]?.fund) cmd({ type: 'fund', p, v: +el.value });
    const T = V.fundText(p, S.progs[p]?.fund ?? 0, sim.progMult(S, p) || 1);
    $(`fund-${p}V`).textContent = T.v; $(`fund-${p}E`).innerHTML = T.e; $(`fund-${p}C`).innerHTML = V.curve(p, S.progs[p]?.fund ?? 0);
    if (S.progs[p]) $(`fund-${p}K`).innerHTML = V.progCostRow(S, p);
    renderTop(); return;
  }
  if (+el.value !== S[k]) cmd({ type: 'rate', which: k, v: +el.value });
  $(k + 'V').textContent = S[k] + '%';
  renderTop();
});
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset?.in) { save(); panelDirty = true; }
  if (el.dataset?.tiplock) { ui.autoLock = el.checked; try { localStorage.setItem(TIPS_KEY, el.checked ? 'auto' : 'wheel'); } catch { /* ignore */ } }
  if (el.dataset?.guide) { ui.hints = el.checked; saveGuide(); panelDirty = true; }
  if (el.dataset?.auto) {
    ui.auto[el.dataset.auto as keyof V.UI['auto']] = el.checked;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(ui.auto)); } catch { /* ignore */ }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// Exposed for debugging in the browser console: window.game.S
(window as unknown as { game: unknown }).game = { get S() { return S; }, sim, ui };

initTooltips(() => S, () => ui.autoLock);
renderAll();
requestAnimationFrame(frame);
