// render.js — ASCII drawn on canvas: the whole nine-region pass at a
// glance (charted, dim where unseen), bright where your light reaches,
// red where a telegraphed blow will land. The side panel always names
// the seed, region, quest, clue and gear, so the run reads instantly.

import { W, H, RW, RH, REGIONS, GEAR, QUESTS, regionAt } from './world.js';
import { visible } from './engine.js';
import { key } from './rng.js';

export const VIEW = { w: 1280, h: 720 };
const MAP = { x: 12, y: 54, cw: 11, ch: 15.4 };
const PANEL_X = 884;

const TILE_COLORS = {
  '#': '#5a6274', '.': '#8a8f7a', ',': '#b09a72', '"': '#5da463',
  '^': '#c9d4e3', '*': '#e8e4c9', '+': '#e0b45c', '<': '#ffd75e',
  '=': '#7fd4e8', ':': '#9a7fd4', '%': '#ff7a45', 'R': '#e85d5d',
};

function wrap(ctx, text, x, y, maxW, lh, maxLines = 99) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, y); y += lh; lines++;
      if (lines >= maxLines) return y;
      line = word;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

export function draw(ctx, S, ui) {
  const p = S.player;
  ctx.fillStyle = S.storm ? '#10141f' : '#0d1117';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Header: title, seed, turn, storm warning.
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 12, 32);
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText(`seed ${S.seed}   turn ${S.turn}   ${QUESTS[S.quest].title}` +
    (S.storm ? '   *** STORM — GET BACK TO THE GATE (<) ***' : ''), 430, 32);

  drawMap(ctx, S);
  drawPanel(ctx, S, ui);

  // Bottom control strip.
  ctx.fillStyle = '#161c26';
  ctx.fillRect(0, VIEW.h - 30, VIEW.w, 30);
  ctx.fillStyle = '#c9d4e3';
  ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Move/bump: arrows · WASD · HJKL · YUGV · click    ' +
    'F dash   E flare   B brace   T throw   Q draught   . wait   ? help', 12, VIEW.h - 10);

  if (S.phase === 'title') drawTitle(ctx, S);
  if (S.phase === 'dead' || S.phase === 'won') drawEnd(ctx, S);
  if (ui.help) drawHelp(ctx);
}

function drawMap(ctx, S) {
  const p = S.player;
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = MAP.x + x * MAP.cw, py = MAP.y + y * MAP.ch;
      const ch = S.grid[y][x];
      const isVisible = visible(S, x, y);
      const isSeen = S.seen.has(key(x, y));
      // Region tint wash so the nine regions read as nine places.
      ctx.globalAlpha = isVisible ? 0.16 : 0.07;
      ctx.fillStyle = REGIONS[regionAt(x, y)].tint;
      ctx.fillRect(px, py, MAP.cw, MAP.ch);
      ctx.globalAlpha = 1;
      if (S.danger.has(key(x, y)) && isVisible) {
        ctx.fillStyle = 'rgba(232,40,40,0.45)';
        ctx.fillRect(px, py, MAP.cw, MAP.ch);
      }
      if (S.storm && ch !== '#' && (x * 7 + y * 13 + S.turn) % 9 === 0) {
        ctx.fillStyle = 'rgba(220,235,255,0.5)';
        ctx.fillText('*', px + MAP.cw / 2, py + 12);
        continue;
      }
      ctx.fillStyle = TILE_COLORS[ch] || '#ccc';
      ctx.globalAlpha = isVisible ? 1 : isSeen ? 0.58 : 0.24;
      ctx.fillText(ch, px + MAP.cw / 2, py + 12.5);
      ctx.globalAlpha = 1;
    }
  }
  // Region borders + labels.
  ctx.strokeStyle = 'rgba(201,212,227,0.28)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(MAP.x + i * RW * MAP.cw, MAP.y);
    ctx.lineTo(MAP.x + i * RW * MAP.cw, MAP.y + H * MAP.ch);
    ctx.moveTo(MAP.x, MAP.y + i * RH * MAP.ch);
    ctx.lineTo(MAP.x + W * MAP.cw, MAP.y + i * RH * MAP.ch);
    ctx.stroke();
  }
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  for (let n = 1; n <= 9; n++) {
    const col = (n - 1) % 3, row = 2 - Math.floor((n - 1) / 3);
    const here = regionAt(p.x, p.y) === n;
    ctx.fillStyle = here ? '#ffd75e' : 'rgba(201,212,227,0.75)';
    ctx.fillText(`${n} ${REGIONS[n].name.toUpperCase()}`,
      MAP.x + col * RW * MAP.cw + 5, MAP.y + row * RH * MAP.ch + 13);
  }
  // Items, then monsters (only in sight), then you.
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  for (const it of S.items) {
    if (!S.seen.has(key(it.x, it.y))) continue;
    const px = MAP.x + it.x * MAP.cw + MAP.cw / 2;
    const py = MAP.y + it.y * MAP.ch + 12.5;
    ctx.fillStyle = it.kind === 'relic' || it.kind === 'altar' ? '#ffd75e'
      : it.kind === 'gear' ? '#7fd4e8' : '#e8e4c9';
    ctx.globalAlpha = visible(S, it.x, it.y) ? 1 : 0.55;
    ctx.fillText(it.ch, px, py);
    ctx.globalAlpha = 1;
  }
  for (const m of S.monsters) {
    if (!visible(S, m.x, m.y)) continue;
    const px = MAP.x + m.x * MAP.cw + MAP.cw / 2;
    const py = MAP.y + m.y * MAP.ch + 12.5;
    if (m.awake) {
      ctx.fillStyle = 'rgba(232,40,40,0.30)';
      ctx.fillRect(px - MAP.cw / 2, py - 12.5, MAP.cw, MAP.ch);
    }
    ctx.fillStyle = m.color;
    ctx.fillText(m.ch, px, py);
    // Health pips + intent mark: the tactical read.
    if (m.hp < m.maxHp) {
      ctx.fillStyle = '#3a3f4a';
      ctx.fillRect(px - 6, py + 2, 12, 3);
      ctx.fillStyle = '#e85d5d';
      ctx.fillRect(px - 6, py + 2, 12 * Math.max(0, m.hp / m.maxHp), 3);
    }
    if (m.intent) {
      ctx.fillStyle = '#ff5252';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText('!', px + 7, py - 6);
      ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    }
    if (m.stunned > 0) {
      ctx.fillStyle = '#ffd75e';
      ctx.fillText('z', px + 7, py - 6);
    }
  }
  // You, @, with a lantern glow.
  const px = MAP.x + p.x * MAP.cw + MAP.cw / 2;
  const py = MAP.y + p.y * MAP.ch + 12.5;
  const glow = ctx.createRadialGradient(px, py - 5, 2, px, py - 5, 46);
  glow.addColorStop(0, 'rgba(255,215,94,0.35)');
  glow.addColorStop(1, 'rgba(255,215,94,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - 46, py - 51, 92, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('@', px, py);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = '#232a36'; ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText(label, x + 6, y + 11);
}

function drawPanel(ctx, S, ui) {
  const p = S.player;
  const x = PANEL_X, w = VIEW.w - PANEL_X - 14;
  let y = 66;
  ctx.fillStyle = '#121823';
  ctx.fillRect(x - 8, 46, w + 16, VIEW.h - 86);
  ctx.strokeStyle = '#2c3648'; ctx.strokeRect(x - 8, 46, w + 16, VIEW.h - 86);

  const region = REGIONS[regionAt(p.x, p.y)];
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`Region ${region.n}/9 — ${region.name}`, x, y); y += 20;
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px ui-monospace, monospace';
  ctx.fillText(region.note + (S.storm ? ' · storm-changed' : ''), x, y); y += 24;

  bar(ctx, x, y - 12, w, p.hp / p.maxHp, p.hp <= 7 ? '#e85d5d' : '#5da463',
    `HP ${Math.max(0, p.hp)}/${p.maxHp}   Lv ${p.level}`); y += 10;
  bar(ctx, x, y - 2, w, p.xp / p.xpNext, '#7a6fd4',
    `XP ${p.xp}/${p.xpNext}  ATK ${p.atk} DEF ${p.def}  $${p.gold}  kills ${p.kills}`);
  y += 26;

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText('QUEST — ' + QUESTS[S.quest].title, x, y); y += 18;
  ctx.fillStyle = '#e8e4c9';
  ctx.font = '13.5px ui-monospace, monospace';
  y = wrap(ctx, S.objectiveDone
    ? 'Done. Now escape: reach the pass gate (<) in Region 1, through the storm-changed pass.'
    : `Find ${QUESTS[S.quest].target} in Region 9: ${QUESTS[S.quest].verb}.`,
    x, y, w, 17);
  ctx.fillStyle = '#9fd4a8';
  y = wrap(ctx, S.world.clue, x, y + 2, w, 17);
  y += 8;

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText('GEAR (gates the danger)', x, y); y += 19;
  ctx.font = '13.5px ui-monospace, monospace';
  for (const [id, g] of Object.entries(GEAR)) {
    const have = !!p.gear[id];
    ctx.fillStyle = have ? '#7fd4e8' : '#5a6274';
    ctx.fillText(`${have ? '[x]' : '[ ]'} ${g.ch} ${g.name} — ${g.why}`, x, y);
    y += 18;
  }
  ctx.fillStyle = '#e8e4c9';
  ctx.fillText(`! draughts ${p.potions} (Q)    o stones ${p.stones} (T)`, x, y); y += 24;

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText('TACTICS', x, y); y += 19;
  ctx.font = '13.5px ui-monospace, monospace';
  ctx.fillStyle = '#c9d4e3';
  const tactics = [
    `F dash ${p.dashCd ? `(cd ${p.dashCd})` : 'READY'} · E flare ${p.flareCd ? `(cd ${p.flareCd})` : p.gear.lantern ? 'READY' : '(needs lantern)'}`,
    'B brace: halve the next blows',
    'Red tiles = telegraphed pain. Step off,',
    'brace, dash, blind — or trade from ^.',
    '^ high +2 dmg · " brush hides · , loud',
    '= ice slides · : chasm · % lava · R rockfall',
  ];
  for (const line of tactics) { ctx.fillText(line, x, y); y += 18; }
  y += 6;

  // Nearest awake threats with their intents, named.
  const threats = S.monsters.filter((m) => m.awake && visible(S, m.x, m.y));
  if (threats.length) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 14px ui-monospace, monospace';
    for (const m of threats.slice(0, 3)) {
      ctx.fillText(`! ${m.ch} ${m.name} ${m.hp}/${m.maxHp}` +
        (m.intent ? ` — will ${m.intent}!` : m.stunned ? ' — blinded' : ' — closing in'), x, y);
      y += 18;
    }
    y += 4;
  }

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText('LOG', x, y); y += 18;
  ctx.fillStyle = '#aebacd';
  ctx.font = '12.5px ui-monospace, monospace';
  for (const line of S.log.slice(-7)) {
    y = wrap(ctx, '· ' + line, x, y, w, 15.5, 2);
    if (y > VIEW.h - 52) break;
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,9,14,0.82)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(title, VIEW.w / 2, 190);
  ctx.fillStyle = '#e8e4c9';
  ctx.font = '17px ui-monospace, Menlo, Consolas, monospace';
  let y = 240;
  for (const line of lines) { ctx.fillText(line, VIEW.w / 2, y); y += 27; }
  ctx.textAlign = 'left';
}

const MOUNTAIN = [
  '                /\\',
  '               /  \\        *  Ω  *',
  '              / /\\ \\      †     D',
  '             / /  \\ \\   ~  :  %  =',
  '        ____/ /    \\ \\____',
  '       /  @  /  w  O   \\   g  s  r',
  '  ____/_____/___________\\________',
];

function drawTitle(ctx, S) {
  ctx.fillStyle = 'rgba(6,9,14,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd4a8';
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
  MOUNTAIN.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 92 + i * 24));
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 46px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', VIEW.w / 2, 330);
  ctx.fillStyle = '#e8e4c9';
  ctx.font = '18px ui-monospace, Menlo, Consolas, monospace';
  const lines = [
    'An ASCII roguelike of nine regions. One @, one quest, one way back.',
    `Seed ${S.seed}: ${QUESTS[S.quest].title}. ${S.world.clue}`,
    'Gear gates the danger. Monsters telegraph their blows in red —',
    'every ordinary fight is a choice: step off, brace, dash, blind, trade.',
    '',
    'Press ENTER or click to climb.  ? help · N new seed',
    'All ASCII art drawn in code; no external assets. Original work.',
  ];
  let y = 372;
  ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
  for (const line of lines) {
    // The clue line is long; wrap it centred.
    if (ctx.measureText(line).width > 1050) {
      const words = line.split(' '); let cur = '';
      for (const word of words) {
        if (ctx.measureText(cur + ' ' + word).width > 1050) {
          ctx.fillText(cur, VIEW.w / 2, y); y += 25; cur = word;
        } else cur = cur ? cur + ' ' + word : word;
      }
      ctx.fillText(cur, VIEW.w / 2, y); y += 25;
    } else { ctx.fillText(line, VIEW.w / 2, y); y += 25; }
  }
  ctx.textAlign = 'left';
}

function drawEnd(ctx, S) {
  const p = S.player;
  const won = S.phase === 'won';
  overlay(ctx, won ? 'THE CALLING ANSWERED' : 'THE MOUNTAIN KEEPS YOU', [
    S.outcome,
    '',
    `Quest: ${QUESTS[S.quest].title} — ${S.objectiveDone ? 'completed' : 'unfinished'}`,
    `Seed ${S.seed} · ${S.turn} turns · level ${p.level} · ${p.kills} kills · $${p.gold} carried down`,
    `HP ${Math.max(0, p.hp)}/${p.maxHp} · gear: ${
      Object.keys(GEAR).filter((id) => p.gear[id]).join(', ') || 'none'}`,
    '',
    won ? 'You crossed nine regions and came back through the storm.'
        : 'Death ends the run. The pass is already forgetting your footprints.',
    '',
    'Press ENTER for a new seed, or R to retry this one.',
    'All ASCII art drawn in code; no external assets.',
  ], won ? '#ffd75e' : '#e85d5d');
}

function drawHelp(ctx) {
  overlay(ctx, 'HOW TO CLIMB', [
    'Cross nine regions (1 Pinefoot → 9 Summit Shrine), do the one quest',
    'your seed sets, then escape through the storm-changed pass to (<).',
    '',
    'Move / bump-attack: arrows, WASD, HJKL, YUGV diagonals, or click.',
    'F dash 2 tiles (cd 3) · E lantern flare blinds (cd 5) · B brace',
    'T throw a stone at the nearest beast · Q drink a draught · . wait',
    '',
    'Red tiles are telegraphed: wolf charges, brute smashes, spitter venom.',
    'Step off the line, brace, dash through, blind them, hide in brush (")',
    'or claim a high stone (^, +2 damage) and trade blows on your terms.',
    '',
    'Gear gates danger: lantern (dark) · crampons (ice) · rope (chasm, wind)',
    'ember cloak (lava). The cairn clue in the panel is always true.',
    '',
    'Press ? or ESC to close.',
  ], '#7fd4e8');
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - MAP.x) / MAP.cw);
  const y = Math.floor((py - MAP.y) / MAP.ch);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  return { x, y };
}
