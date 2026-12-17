// Entry point: game loop, input handling and saving. Rendering lives in view.ts.
import './style.css';
import * as sim from '../sim';
import { DAYS_PER_SECOND, econ, newGame, type CoId, type EventType, type GameState, type IndKey, type Mode, type Obl } from '../sim';
import * as V from './view';

const SAVE_KEY = 'tsohd-save-v3';
const SETTINGS_KEY = 'tsohd-settings-v1';
const GUIDE_KEY = 'tsohd-guide-v1';
const $ = (id: string) => document.getElementById(id)!;

function load(): GameState {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && s.v === 3) return s; } catch { /* ignore */ }
  return newGame();
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ } }
function loadAuto(): Record<EventType, boolean> {
  const d: Record<EventType, boolean> = { petition: true, raid: true, unrest: true, secession: true, year: true, info: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return d; }
}

function loadGuide(): { seen: string[]; hints: boolean } {
  try { const g = JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}'); return { seen: Array.isArray(g.seen) ? g.seen : [], hints: g.hints !== false }; } catch { return { seen: [], hints: true }; }
}
function saveGuide() { try { localStorage.setItem(GUIDE_KEY, JSON.stringify({ seen: ui.seen, hints: ui.hints })); } catch { /* ignore */ } }

let S = load();
const ui: V.UI = { tab: 'pet', sel: 0, pick: null, pickTo: null, bids: null, hideOver: false, ask: false, paused: true, speed: 1, auto: loadAuto(), ...loadGuide(), scrollTo: null };
let panelDirty = true, pointerDown = false, lastPanel = 0, lastMap = 0, lastSave = S.day;

let toastTimer = 0;
function toast(m: string) {
  const t = $('toast');
  t.textContent = m; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove('on'), 2800);
}

function renderTop() {
  const E = econ(S);
  $('clock').innerHTML = V.clock(S, ui);
  $('stats').innerHTML = V.stats(S);
  $('map').innerHTML = V.map(S, ui, E);
  $('hint').innerHTML = V.hint(S, ui);
  $('glance').innerHTML = V.glance(S);
  const b = document.getElementById('books');
  if (b && ui.tab === 'pol') b.innerHTML = V.books(E);
  return E;
}
function renderPanel(E = econ(S)) {
  $('tabs').innerHTML = V.tabs(S, ui);
  $('panel').innerHTML = V.panel(S, ui, E);
  const md = $('modal');
  md.hidden = !(S.over && !ui.hideOver);
  if (!md.hidden) md.innerHTML = V.overModal(S);
  panelDirty = false;
  if (ui.scrollTo) { scrollPanel(ui.scrollTo); ui.scrollTo = null; }
}
/** Bring a card into view: inside the side panel when it scrolls on its own (wide screens), else the page. */
function scrollPanel(id: string) {
  const el = document.getElementById(id), pn = $('panel');
  if (id === 'top') { pn.scrollTop = 0; return; }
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
  if (now - lastMap > 100) { lastMap = now; renderTop(); }
  const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'range';
  if (!pointerDown && !typing && (panelDirty || (!ui.paused && now - lastPanel > 700))) { lastPanel = now; renderPanel(); }
  requestAnimationFrame(frame);
}
function drainEvents() {
  for (const e of S.events) {
    if (e.type !== 'info' || ui.auto.info) toast(e.t);
    if (ui.auto[e.type]) { ui.paused = true; if (e.type === 'petition') ui.tab = 'pet'; }
    panelDirty = true;
  }
  S.events.length = 0;
}

/* ---------- input ---------- */
type Data = DOMStringMap;
const A: Record<string, (d: Data) => string | undefined | void> = {
  pause: () => { ui.paused = !ui.paused; },
  speed: (d) => { ui.speed = +d.s!; ui.paused = false; },
  sel: (d) => {
    const i = +d.id!;
    if (ui.pick != null) { ui.pickTo = i === ui.pick ? null : i; return; }
    if (ui.sel !== i || ui.tab !== 'sys') ui.scrollTo = 'top';
    ui.sel = i; ui.tab = 'sys';
  },
  tab: (d) => { ui.tab = d.t as V.Tab; ui.scrollTo = d.f ?? 'top'; },
  hintok: (d) => { ui.seen.push(d.h!); saveGuide(); },
  hintgo: (d) => {
    ui.seen.push(d.h!); saveGuide();
    ui.tab = d.t as V.Tab; ui.scrollTo = d.f ?? 'top';
    if (d.id) ui.sel = +d.id;
  },
  hintoff: () => { ui.hints = false; saveGuide(); return 'Hints are off. You can turn them back on under Log & settings.'; },
  hintsagain: () => { ui.seen = []; ui.hints = true; saveGuide(); return 'Hints will appear again as they become relevant.'; },
  ind: (d) => {
    const k = d.k as IndKey;
    if (d.m === 'charter') { ui.bids = ui.bids === k ? null : k; return; } // show the companies' bids first
    ui.bids = null;
    return sim.setIndustry(S, k, d.m as Mode);
  },
  award: (d) => { const m = sim.charterIndustry(S, d.k as IndKey, d.co as CoId); if (!m) ui.bids = null; return m; },
  nobids: () => { ui.bids = null; },
  ans: (d) => { sim.answer(S, +d.id!, +d.i!); },
  fleet: (d) => sim.moveFleet(S, +d.id!),
  pick: (d) => { ui.pick = +d.id!; ui.pickTo = null; return 'Now tap the other end on the map.'; },
  cancelPick: () => { ui.pick = ui.pickTo = null; },
  build: () => { const m = sim.buildLane(S, ui.pick!, ui.pickTo!); if (!m) { ui.sel = ui.pickTo!; ui.pick = ui.pickTo = null; } return m; },
  ship: () => sim.commission(S),
  mercs: () => sim.hireMercs(S),
  develop: (d) => sim.develop(S, +d.id!),
  grant: (d) => sim.grant(S, +d.id!),
  imp: (d) => sim.toggleImposition(S, +d.id!, d.o as 'head' | 'levy'),
  neg: (d) => sim.negotiate(S, +d.id!, d.o as Obl),
  audit: (d) => sim.audit(S, +d.id!),
  recall: (d) => sim.recall(S, +d.id!),
  assault: () => sim.assault(S),
  restore: (d) => sim.restore(S, +d.id!),
  draw: () => sim.drawReserve(S),
  adv: () => sim.takeAdvance(S),
  loan: () => sim.requestLoan(S),
  repay: () => sim.repay(S),
  ask: () => { ui.ask = true; },
  noreset: () => { ui.ask = false; },
  reset: () => { S = newGame(); ui.bids = null; ui.ask = false; ui.hideOver = false; ui.paused = true; ui.tab = 'pet'; ui.sel = 0; lastSave = 0; },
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
document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('[data-a]');
  if (t && !(t as HTMLButtonElement).disabled) act(t);
});
document.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if ((e.key === 'Enter' || e.key === ' ') && t.classList?.contains('sys')) { e.preventDefault(); act(t); return; }
  const inField = t instanceof HTMLInputElement || t instanceof HTMLButtonElement;
  if (e.key === ' ' && !inField && !S.over) { e.preventDefault(); ui.paused = !ui.paused; renderAll(); }
  if (['1', '2', '3'].includes(e.key) && !(t instanceof HTMLInputElement)) { ui.speed = [1, 2, 4][+e.key - 1]; renderAll(); }
});
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement, k = el.dataset?.in as 'tariff' | 'toll' | undefined;
  if (!k) return;
  sim.setRate(S, k, +el.value);
  $(k + 'V').textContent = S[k] + '%';
  renderTop();
});
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset?.in) { save(); panelDirty = true; }
  if (el.dataset?.guide) { ui.hints = el.checked; saveGuide(); panelDirty = true; }
  if (el.dataset?.auto) {
    ui.auto[el.dataset.auto as EventType] = el.checked;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(ui.auto)); } catch { /* ignore */ }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// Exposed for debugging in the browser console: window.game.S
(window as unknown as { game: unknown }).game = { get S() { return S; }, sim, ui };

renderAll();
requestAnimationFrame(frame);
