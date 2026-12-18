// Nested tooltips, in the manner of Crusader Kings III.
// Hover anything with data-tip="key" and its tooltip appears. Middle-click (press the mouse wheel) to lock it:
// a locked tooltip stays while the pointer moves into it, and the highlighted terms inside open tooltips of
// their own, which can be locked in turn, as deep as you like. A locked tooltip closes when the pointer
// leaves it for a moment, or with Escape. Optionally, tooltips lock by themselves after a second.
// Content comes from tips.ts; this file is only behaviour.
import { econ, type GameState } from '../sim';
import { tip } from './tips';

interface Open { key: string; el: HTMLDivElement; locked: boolean; html: string; born: number; away: number }

const OPEN_DELAY = 220, NESTED_DELAY = 160, GRACE = 400, AUTO_LOCK = 1000;
const stack: Open[] = [];
let pending: { key: string; depth: number; at: number } | null = null;
let px = -1, py = -1, mouse = false;
let getState: () => GameState = () => { throw new Error('tooltips not started'); };
let autoLock = () => false;

/** Depth of an element: 0 on the page, i + 1 inside the i-th open tooltip (the deepest that contains it). */
function depthOf(el: Element | null) {
  for (let i = stack.length - 1; i >= 0; i--) if (el && stack[i].el.contains(el)) return i + 1;
  return 0;
}
function close(from: number) {
  while (stack.length > from) stack.pop()!.el.remove();
}
function render(t: Open) {
  const S = getState(), T = tip(S, econ(S), t.key);
  if (!T) return false;
  const foot = t.locked ? 'Locked. Hover a highlighted word for more; move away to close.'
    : `Middle-click to lock${autoLock() ? ', or wait' : ''}`;
  const html = `<div class="ttip-h">${T.title}</div><div class="ttip-b">${T.body}</div><div class="ttip-f">${foot}${!t.locked && autoLock() ? '<i class="ttip-bar"></i>' : ''}</div>`;
  if (html !== t.html) { t.el.innerHTML = html; t.html = html; }
  t.el.classList.toggle('locked', t.locked);
  return true;
}
function place(el: HTMLElement) {
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = px + 18, y = py + 20;
  if (x + w > innerWidth - 8) x = Math.max(8, px - w - 14);
  if (y + h > innerHeight - 8) y = Math.max(8, py - h - 14 >= 8 ? py - h - 14 : innerHeight - h - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
function open(key: string, depth: number) {
  close(depth);
  const el = document.createElement('div');
  el.className = 'ttip'; el.setAttribute('role', 'tooltip'); el.style.zIndex = String(40 + depth);
  const t: Open = { key, el, locked: false, html: '', born: performance.now(), away: 0 };
  document.body.appendChild(el);
  if (!render(t)) { el.remove(); return; }
  stack.push(t);
  place(el);
}
function lock(t: Open) {
  if (t.locked) return;
  t.locked = true; t.away = 0;
  render(t);
}

/** Work out what should be open from where the pointer is now. Runs on every move and ten times a second. */
function update() {
  if (!mouse || px < 0) return;
  const now = performance.now(), target = document.elementFromPoint(px, py);
  let depth = depthOf(target);
  // An unlocked tooltip can't be entered: touching it closes it.
  if (depth > 0 && !stack[depth - 1].locked) { close(depth - 1); depth = depthOf(target); }
  for (let i = 0; i < depth; i++) stack[i].away = 0;
  const a = target?.closest<HTMLElement>('[data-tip]'), key = a && depthOf(a) === depth ? a.dataset.tip! : null;
  // Tooltips deeper than the pointer: keep the one whose anchor is under it; locked ones get a moment's grace.
  for (let i = stack.length - 1; i >= depth; i--) {
    const t = stack[i];
    if (i === depth && t.key === key) { t.away = 0; continue; }
    if (t.locked) { if (!t.away) t.away = now; if (now - t.away < GRACE) continue; }
    close(i);
  }
  const here = stack[depth];
  if (key && !(here && here.key === key)) {
    if (!pending || pending.key !== key || pending.depth !== depth) pending = { key, depth, at: now };
    // Replacing a locked tooltip takes longer, so passing over other words on the way into it doesn't close it.
    else if (now - pending.at >= (here?.locked ? GRACE : depth ? NESTED_DELAY : OPEN_DELAY)) { pending = null; open(key, depth); }
  } else pending = null;
  const top = stack[stack.length - 1];
  if (top && !top.locked && autoLock() && now - top.born >= AUTO_LOCK) lock(top);
}

export function initTooltips(state: () => GameState, auto: () => boolean) {
  getState = state; autoLock = auto;
  document.addEventListener('pointermove', (e) => {
    mouse = e.pointerType === 'mouse';
    px = e.clientX; py = e.clientY;
    update();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.button === 1) { // the wheel: lock the newest tooltip, or open and lock the one about to appear
      e.preventDefault();
      if (pending && !(stack[pending.depth]?.key === pending.key)) { open(pending.key, pending.depth); pending = null; }
      const top = stack[stack.length - 1];
      if (top) lock(top);
      return;
    }
    if (depthOf(e.target as Element) === 0) close(0); // a click on the page clears tooltips
  });
  document.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(0); });
  document.addEventListener('pointerleave', () => { if (!stack.some((t) => t.locked)) close(0); });
  window.addEventListener('blur', () => close(0));
  setInterval(update, 100);
  // Numbers change while the game runs: refresh what is open.
  setInterval(() => { for (let i = 0; i < stack.length; i++) if (!render(stack[i])) { close(i); break; } }, 500);
}
