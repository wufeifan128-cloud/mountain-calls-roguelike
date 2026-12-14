// main.js — boot, keyboard and mouse. One keypress, one turn: the
// mountain only moves when you do.

import { newGame, act, pathStep, log } from './engine.js';
import { draw, VIEW, tileAtPixel } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 100000);
let S = newGame(seed);
const ui = { help: false };
if (params.get('shot')) applyShot(S, params.get('shot'));

function render() {
  draw(ctx, S, ui);
  const p = S.player;
  status.textContent =
    `Seed ${S.seed}. HP ${Math.max(0, p.hp)} of ${p.maxHp}. ` +
    (S.log[S.log.length - 1] || '');
}
render();

function restart(newSeed) {
  seed = newSeed;
  S = newGame(seed);
  S.phase = 'play';
  render();
}

const DIRS = {
  arrowup: [0, -1], w: [0, -1], k: [0, -1],
  arrowdown: [0, 1], s: [0, 1], j: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0],
  arrowright: [1, 0], d: [1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: null, n: null, // b/n are brace/new below
};
const DIAGONALS = { y: [-1, -1], u: [1, -1], g: [-1, 1], v: [1, 1] };
let dashArmed = false;

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
    e.preventDefault();
  }
  if (k === '?' || (k === '/' && e.shiftKey)) { ui.help = !ui.help; render(); return; }
  if (k === 'escape') { ui.help = false; render(); return; }
  if (ui.help) return;

  if (S.phase === 'title') {
    if (k === 'enter' || k === ' ') { S.phase = 'play'; render(); }
    else if (k === 'n') restart(String(Math.floor(Math.random() * 900000) + 100000));
    return;
  }
  if (S.phase === 'dead' || S.phase === 'won') {
    if (k === 'enter') restart(String(Math.floor(Math.random() * 900000) + 100000));
    else if (k === 'r') restart(seed);
    return;
  }

  if (k === 'n' && e.shiftKey) {
    restart(String(Math.floor(Math.random() * 900000) + 100000));
    return;
  }
  if (k === 'f') {
    dashArmed = true;
    log(S, 'Dash armed: press a direction to dash 2 tiles.');
    render();
    return;
  }
  const dir = DIRS[k] || DIAGONALS[k] ||
    (k === '7' ? [-1, -1] : k === '9' ? [1, -1] : k === '1' ? [-1, 1] :
     k === '3' ? [1, 1] : k === '8' ? [0, -1] : k === '2' ? [0, 1] :
     k === '4' ? [-1, 0] : k === '6' ? [1, 0] : null);
  if (dir) {
    act(S, { type: dashArmed ? 'dash' : 'move', dx: dir[0], dy: dir[1] });
    dashArmed = false;
  } else if (k === '.' || k === '5' || k === ' ') act(S, { type: 'wait' });
  else if (k === 'b') act(S, { type: 'brace' });
  else if (k === 'e') act(S, { type: 'flare' });
  else if (k === 't') act(S, { type: 'throw' });
  else if (k === 'q') act(S, { type: 'potion' });
  else return;
  render();
});

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * VIEW.w;
  const py = ((e.clientY - rect.top) / rect.height) * VIEW.h;
  if (S.phase === 'title') { S.phase = 'play'; render(); return; }
  if (S.phase !== 'play' || ui.help) return;
  const tile = tileAtPixel(px, py);
  if (!tile) return;
  const step = pathStep(S, tile.x, tile.y);
  if (step && (step.dx || step.dy)) {
    act(S, { type: 'move', dx: step.dx, dy: step.dy });
    render();
  }
});
