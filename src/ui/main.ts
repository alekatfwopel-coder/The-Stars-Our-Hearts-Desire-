// Entry point: game loop, input handling and saving. Rendering lives in view.ts.
import './style.css';
import './hearth.css';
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
function loadAuto(): Record<EventType, boolean> {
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
const ui: V.UI = { tab: 'pet', sel: 0, cargo: { kit: false, gate: true }, bids: null, hideOver: false, ask: false, paused: true, speed: 1, auto: loadAuto(), ...loadGuide(), scrollTo: null, autoLock: localStorage.getItem(TIPS_KEY) === 'auto',
  attn: { pets: [], sys: [], year: false, flash: null }, view: { ...V.HOME_VIEW } };
let nudged = false; // Resume was pressed once while a new petition was out of sight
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
  put('hint', V.hint(S, ui));
  put('glance', V.glance(S, ui));
  $('pausedchip').hidden = !ui.paused || !!S.over;
  const b = document.getElementById('books');
  if (b && ui.tab === 'pol') b.innerHTML = V.books(E);
  return E;
}
function renderPanel(E = econ(S)) {
  ui.attn.pets = ui.attn.pets.filter((id) => S.pets.some((p) => p.id === id)); // answered ones stop glowing
  $('panel').dataset.tab = ui.tab;
  put('tabs', V.tabs(S, ui));
  put('panel', V.panel(S, ui, E));
  const md = $('modal');
  md.hidden = !(S.over && !ui.hideOver);
  if (!md.hidden) md.innerHTML = V.overModal(S);
  panelDirty = false;
  if (ui.scrollTo) { scrollPanel(ui.scrollTo); ui.scrollTo = null; }
}
/** Bring a card into view: inside the side panel when it scrolls on its own (wide screens), else the page. */
function scrollPanel(id: string) {
  const el = document.getElementById(id), pn = $('panel');
  if (id === 'top') { pn.scrollTop = 0;
    if (matchMedia('(max-width:980px)').matches) $('tabs').scrollIntoView({ block: 'start' });
    return; }
  if (!el) return;
  if (pn.scrollHeight > pn.clientHeight + 1) pn.scrollTo({ top: pn.scrollTop + el.getBoundingClientRect().top - pn.getBoundingClientRect().top - 8, behavior: 'smooth' });
  else el.scrollIntoView({ block: 'start', behavior: 'smooth' });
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
    if (e.type !== 'info' || ui.auto.info) toast(e.t);
    if (ui.auto[e.type]) {
      ui.paused = true;
      if (e.type === 'petition') { ui.tab = 'pet'; if (e.ref != null) ui.attn.pets.push(e.ref); }
      else if (e.type === 'year') ui.attn.year = true;
      else if (e.ref != null && e.type !== 'info') ui.attn.sys.push(e.ref);
    }
    panelDirty = true;
  }
  S.events.length = 0;
}

/* ---------- pausing ---------- */
/** Is this element at least partly visible, inside the side panel and the window? */
function onScreen(el: Element | null) {
  if (!el) return false;
  const r = el.getBoundingClientRect(), p = $('panel').getBoundingClientRect();
  return r.bottom > Math.max(0, p.top) && r.top < Math.min(innerHeight, p.bottom);
}
/**
 * Resume, unless a petition that paused the game hasn't been seen yet: then show it, glowing, and stay paused.
 * Pressing Resume again lets it wait on the desk.
 */
function resume(): string | undefined {
  const unseen = ui.attn.pets.filter((id) => !(ui.tab === 'pet' && onScreen(document.getElementById('pet-' + id))));
  if (unseen.length && !nudged) {
    nudged = true;
    ui.tab = 'pet'; ui.attn.flash = unseen[0]; ui.scrollTo = 'pet-' + unseen[0];
    return unseen.length > 1 ? `${unseen.length} new requests are waiting on your desk. Answer them, or press Resume again to let them wait.`
      : 'A new request is waiting on your desk. Answer it, or press Resume again to let it wait.';
  }
  ui.paused = false; nudged = false;
  ui.attn = { pets: [], sys: [], year: false, flash: null };
  return undefined;
}
function togglePause() {
  if (!ui.paused) { ui.paused = true; return undefined; }
  return resume();
}
// Keep the side panel below the sticky top bar.
new ResizeObserver(() => document.documentElement.style.setProperty('--toph', document.querySelector('header')!.offsetHeight + 'px')).observe(document.querySelector('header')!);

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
  const p = V.world(S, id), v = ui.view, h = v.w * V.MAP_ASPECT;
  if (!p || (p.x > v.x + v.w * 0.08 && p.x < v.x + v.w * 0.92 && p.y > v.y + h * 0.08 && p.y < v.y + h * 0.92)) return;
  v.x = p.x - v.w / 2; v.y = p.y - h / 2;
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
    if (ui.sel !== i || ui.tab !== 'sys') ui.scrollTo = 'top';
    ui.attn.sys = ui.attn.sys.filter((x) => x !== i);
    ui.sel = i; ui.tab = 'sys';
    reveal(i);
  },
  zoom: (d) => {
    if (d.z === 'in') zoomCentre(1 / 1.5);
    else if (d.z === 'out') zoomCentre(1.5);
    else { ui.view = d.z === 'home' ? { ...V.HOME_VIEW } : { x: REGION_BOX.x, y: REGION_BOX.y, w: REGION_BOX.w }; setView(); }
  },
  atlas: () => { window.scrollTo({ top: 0 }); },
  layer: (d) => { ui.layer = d.layer as V.UI['layer']; },
  voice: (d) => { ui.voice = d.voice as V.UI['voice']; },
  tab: (d) => { ui.tab = d.t as V.Tab; ui.scrollTo = d.f ?? 'top'; },
  hintok: (d) => { ui.seen.push(d.h!); saveGuide(); },
  hintgo: (d) => {
    ui.seen.push(d.h!); saveGuide();
    ui.tab = d.t as V.Tab; ui.scrollTo = d.f ?? 'top';
    if (d.id) { ui.sel = +d.id; reveal(ui.sel); }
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
  diplomacy: (d) => cmd({ type: 'diplomacy', id: d.e as Rival, order: d.order as DiplomaticOrder }),
  accession: (d) => cmd({ type: 'accession', id: +d.id! }),
  colonize: (d) => cmd({ type: 'colonize', id: Number(d.id), kit: d.kit === 'true', gate: d.gate === 'true' }),
  cargo: (d) => { const k = d.k as 'kit' | 'gate'; ui.cargo[k] = !ui.cargo[k]; },
  gateway: (d) => cmd({ type: 'gateway', id: +d.id! }),
  maintain: (d) => cmd({ type: 'maintain', a: +d.x!, b: +d.y!, keep: d.keep === 'true' }),
  relight: (d) => cmd({ type: 'relight', a: +d.x!, b: +d.y! }),
  reform: () => cmd({ type: 'reform' }),
  integrate: (d) => cmd({ type: 'integrate', id: +d.id! }),
  loosen: (d) => cmd({ type: 'loosen', id: +d.id! }),
  emig: (d) => cmd({ type: 'emigration', to: d.to as Emig }),
  comms: (d) => cmd({ type: 'comms', to: d.to as sim.Comms }),
  mint: (d) => cmd({ type: 'mint', to: d.to as sim.Mode }),
  print: () => cmd({ type: 'print' }),
  bonds: () => cmd({ type: 'bonds' }),
  redeem: (d) => cmd({ type: 'redeem', b: Number(d.b) }),
  establish: (d) => cmd({ type: 'establish', p: d.p as ProgKey }),
  abolish: (d) => cmd({ type: 'abolish', p: d.p as ProgKey }),
  ask: () => { ui.ask = true; },
  noreset: () => { ui.ask = false; },
  reset: () => { S = freshGame(); ui.bids = null; ui.ask = false; ui.hideOver = false; ui.paused = true; ui.tab = 'pet'; ui.sel = 0; lastSave = 0; },
  view: () => { ui.hideOver = true; },
};
function act(el: HTMLElement) {
  const fn = A[el.dataset.a!];
  if (!fn) return;
  const msg = fn(el.dataset);
  if (msg) toast(msg);
  save();
  panelDirty = true;
  renderAll();
}
document.addEventListener('pointerdown', () => { pointerDown = true; });
document.addEventListener('pointerup', () => { pointerDown = false; });
document.addEventListener('pointercancel', () => { pointerDown = false; });
window.addEventListener('blur', () => { pointerDown = false; });
document.addEventListener('click', (e) => {
  if (dragged) return;
  const t = (e.target as Element).closest<HTMLElement>('[data-a]');
  if (t && !(t as HTMLButtonElement).disabled) act(t);
});
document.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if ((e.key === 'Enter' || e.key === ' ') && t.classList?.contains('sys')) { e.preventDefault(); act(t); return; }
  const inField = t instanceof HTMLInputElement || t instanceof HTMLButtonElement;
  if (e.key === ' ' && !inField && !S.over) { e.preventDefault(); const m = togglePause(); if (m) toast(m); panelDirty = true; renderAll(); }
  if (['1', '2', '3'].includes(e.key) && !(t instanceof HTMLInputElement)) { ui.speed = [1, 2, 4][+e.key - 1]; renderAll(); }
});
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement, k = el.dataset?.in as 'tariff' | 'toll' | 'fund' | undefined;
  if (!k) return;
  if (k === 'fund') {
    const p = el.dataset.p as ProgKey;
    if (+el.value !== S.progs[p]?.fund) cmd({ type: 'fund', p, v: +el.value });
    const T = V.fundText(p, S.progs[p]?.fund ?? 0);
    $(`fund-${p}V`).textContent = T.v; $(`fund-${p}E`).innerHTML = T.e; $(`fund-${p}C`).innerHTML = V.curve(p, S.progs[p]?.fund ?? 0);
    if (S.progs[p]) $(`fund-${p}K`).innerHTML = V.progCostRow(S.progs[p]!.over, S.progs[p]!.fund);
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
    ui.auto[el.dataset.auto as EventType] = el.checked;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(ui.auto)); } catch { /* ignore */ }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// Exposed for debugging in the browser console: window.game.S
(window as unknown as { game: unknown }).game = { get S() { return S; }, sim, ui };

initTooltips(() => S, () => ui.autoLock);
renderAll();
requestAnimationFrame(frame);
