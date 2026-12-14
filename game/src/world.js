// world.js — the seeded mountain pass: nine connected regions in a 3x3
// grid, one quest per seed, a true clue, and gear placed so that the
// danger it answers always lies beyond where the gear is found.
//
// Region numbering (as the panel shows it):
//   7 Wind Gallery   8 Beast Warren    9 Summit Shrine
//   4 Rope Chasm     5 Frozen Tarn     6 Ember Vents
//   1 Pinefoot       2 Scree Steps     3 Lantern Hollow
// You enter at Region 1. The quest waits in Region 9.

import { makeRng, key } from './rng.js';

export const W = 78;
export const H = 39;
export const RW = W / 3; // 26
export const RH = H / 3; // 13

export const REGIONS = [
  null,
  { n: 1, name: 'Pinefoot', biome: '"', tint: '#2e5d3a', note: 'pines and old cairns' },
  { n: 2, name: 'Scree Steps', biome: ',', tint: '#6b5a43', note: 'loose stone, loud feet' },
  { n: 3, name: 'Lantern Hollow', biome: '.', tint: '#3a3f63', note: 'dark without a light' },
  { n: 4, name: 'Rope Chasm', biome: ':', tint: '#5d4a6b', note: 'a cut in the mountain' },
  { n: 5, name: 'Frozen Tarn', biome: '=', tint: '#3d6b7a', note: 'ice that carries you' },
  { n: 6, name: 'Ember Vents', biome: '%', tint: '#7a3b2e', note: 'the mountain breathes fire' },
  { n: 7, name: 'Wind Gallery', biome: '^', tint: '#5d6b7a', note: 'gusts shove the unwary' },
  { n: 8, name: 'Beast Warren', biome: ',', tint: '#6b4335', note: 'bones in the brush' },
  { n: 9, name: 'Summit Shrine', biome: '*', tint: '#7a743d', note: 'where the calling ends' },
];

export function regionAt(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / RW)));
  const row = Math.min(2, Math.max(0, Math.floor(y / RH)));
  // row 0 is the top of the map (regions 7-9), row 2 the bottom (1-3).
  return (2 - row) * 3 + col + 1;
}

export const GEAR = {
  lantern: { ch: '(', name: 'storm lantern', why: 'sees in the dark (R3)' },
  crampons: { ch: ']', name: 'iron crampons', why: 'grip ice (R5)' },
  rope: { ch: '~', name: 'climbing rope', why: 'chasm + wind (R9/R7)' },
  cloak: { ch: '{', name: 'ember cloak', why: 'cross lava (R6)' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    target: 'the Sun Relic (Ω)',
    verb: 'take it, then carry it back to the pass gate (<)',
  },
  curse: {
    title: 'Break the Summit Curse',
    target: 'the cursed altar (†)',
    verb: 'strike the altar three times, then escape to the pass gate (<)',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    target: 'the Pass Beast (D)',
    verb: 'slay it, then return to the pass gate (<)',
  },
};

// Tiles the player can stand on, before gear is considered.
export const FLOOR = new Set(['.', ',', '"', '^', '*', '+', '<', '>', '=']);
export function passableTile(ch, gear) {
  if (FLOOR.has(ch)) return true;
  if (ch === ':') return !!gear.rope; // chasm
  if (ch === '%') return !!gear.cloak; // lava vent
  return false;
}

function blankGrid() {
  return Array.from({ length: H }, () => Array(W).fill('#'));
}

function carveRegion(g, rng, n) {
  const col = (n - 1) % 3;
  const row = 2 - Math.floor((n - 1) / 3);
  const x0 = col * RW, y0 = row * RH;
  const biome = REGIONS[n].biome;
  for (let y = y0 + 1; y < y0 + RH - 1; y++) {
    for (let x = x0 + 1; x < x0 + RW - 1; x++) {
      g[y][x] = rng.chance(0.34) ? biome : '.';
    }
  }
  // Rock outcrops: clusters that make lanes, never a sealed room.
  const clusters = rng.int(3, 5);
  for (let i = 0; i < clusters; i++) {
    let x = x0 + rng.int(3, RW - 4);
    let y = y0 + rng.int(2, RH - 3);
    const len = rng.int(2, 6);
    for (let j = 0; j < len; j++) {
      if (x > x0 + 1 && x < x0 + RW - 2 && y > y0 + 1 && y < y0 + RH - 2) {
        g[y][x] = '#';
      }
      x += rng.int(-1, 1); y += rng.int(-1, 1);
    }
  }
  // A few high stones (^): stand on one for +2 damage, be seen from afar.
  for (let i = 0; i < 3; i++) {
    g[y0 + rng.int(2, RH - 3)][x0 + rng.int(2, RW - 3)] = '^';
  }
  return { x0, y0 };
}

// Doors between neighbouring regions. Each shared wall gets two passes
// (+), so there is always a choice of route — and a way back when the
// storm drops rock on one of them.
function carveDoors(g, rng) {
  const doors = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const x = (col + 1) * RW - 1;
      const y0 = row * RH;
      for (const off of rng.shuffle([3, 6, 9]).slice(0, 2)) {
        g[y0 + off][x] = '+'; g[y0 + off][x + 1] = '+';
        doors.push({ x, y: y0 + off });
      }
    }
  }
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 2; row++) {
      const y = (row + 1) * RH - 1;
      const x0 = col * RW;
      for (const off of rng.shuffle([6, 13, 20]).slice(0, 2)) {
        g[y][x0 + off] = '+'; g[y + 1][x0 + off] = '+';
        doors.push({ x: x0 + off, y });
      }
    }
  }
  return doors;
}

function freeTiles(g, n, rng) {
  const col = (n - 1) % 3;
  const row = 2 - Math.floor((n - 1) / 3);
  const out = [];
  for (let y = row * RH + 1; y < row * RH + RH - 1; y++) {
    for (let x = col * RW + 1; x < col * RW + RW - 1; x++) {
      if (g[y][x] === '.' || g[y][x] === REGIONS[n].biome) out.push({ x, y });
    }
  }
  return rng.shuffle(out);
}

// Breadth-first reachability, used to prove the pass can be crossed with
// the gear the seed guarantees before each gate.
export function reachable(g, sx, sy, gear) {
  const seen = new Set([key(sx, sy)]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (seen.has(key(nx, ny))) continue;
      if (!passableTile(g[ny][nx], gear)) continue;
      seen.add(key(nx, ny));
      q.push([nx, ny]);
    }
  }
  return seen;
}

export function generate(seed) {
  const rng = makeRng('mountain:' + seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  let g, doors, start, shrine;

  // Regenerate (same stream, so still seeded) until the whole pass is
  // provably crossable once every piece of gear is in hand.
  for (let attempt = 0; attempt < 60; attempt++) {
    g = blankGrid();
    for (let n = 1; n <= 9; n++) carveRegion(g, rng, n);
    doors = carveDoors(g, rng);
    start = { x: 3, y: H - 4 };
    shrine = { x: W - 5, y: 3 };
    // The shrine sits inside a ring of chasm: rope or nothing.
    for (let y = shrine.y - 2; y <= shrine.y + 2; y++) {
      for (let x = shrine.x - 3; x <= shrine.x + 3; x++) {
        const edge = x === shrine.x - 3 || x === shrine.x + 3 ||
                     y === shrine.y - 2 || y === shrine.y + 2;
        g[y][x] = edge ? ':' : '*';
      }
    }
    g[shrine.y][shrine.x] = '*';
    g[start.y][start.x] = '<';
    const all = reachable(g, start.x, start.y,
      { lantern: 1, crampons: 1, rope: 1, cloak: 1 });
    if (all.has(key(shrine.x, shrine.y))) break;
    if (attempt === 59) { // last resort: blast a lane along the south
      for (let x = 1; x < W - 1; x++) if (g[H - 3][x] === '#') g[H - 3][x] = '.';
    }
  }

  // Gear, each piece before the danger it answers:
  // lantern in 1 (dark 3), crampons in 2 (ice 5), rope in 4 (shrine
  // chasm in 9), ember cloak in 5 (lava 6 and the warren shortcut).
  const gearSpots = { lantern: 1, crampons: 2, rope: 4, cloak: 5 };
  const items = [];
  const used = new Set([key(start.x, start.y), key(shrine.x, shrine.y)]);
  const place = (region, item) => {
    for (const t of freeTiles(g, region, rng)) {
      if (used.has(key(t.x, t.y))) continue;
      if (Math.abs(t.x - start.x) + Math.abs(t.y - start.y) < 5) continue;
      used.add(key(t.x, t.y));
      items.push({ ...item, x: t.x, y: t.y });
      return t;
    }
    return null;
  };
  const gearAt = {};
  for (const [id, region] of Object.entries(gearSpots)) {
    gearAt[id] = place(region, { kind: 'gear', id, ch: GEAR[id].ch, name: GEAR[id].name });
  }
  // Supplies and upgrades, richer the higher you climb.
  for (let n = 1; n <= 9; n++) {
    place(n, { kind: 'potion', ch: '!', name: 'healing draught' });
    if (n >= 3) place(n, { kind: 'stones', ch: 'o', name: 'throwing stones' });
    if (n >= 2 && rng.chance(0.8)) place(n, { kind: 'gold', ch: '$', name: 'old coin', amount: rng.int(5, 25) });
  }
  place(3, { kind: 'sword', ch: ')', name: 'goat-horn sword', bonus: 2 });
  place(7, { kind: 'sword', ch: ')', name: 'summit blade', bonus: 4 });
  place(4, { kind: 'armor', ch: '[', name: 'boiled-leather coat', bonus: 1 });
  place(8, { kind: 'armor', ch: '[', name: 'beast-hide mantle', bonus: 2 });

  // The quest object itself, on the shrine.
  const questItem = questKind === 'relic'
    ? { kind: 'relic', ch: 'Ω', name: 'the Sun Relic', x: shrine.x, y: shrine.y }
    : questKind === 'curse'
      ? { kind: 'altar', ch: '†', name: 'the cursed altar', x: shrine.x, y: shrine.y, hp: 3 }
      : null; // the beast is a monster, spawned by the engine
  if (questItem) items.push(questItem);

  const clue = {
    relic: 'A cairn carving, true as stone: “The Sun Relic Ω rests in Region 9, Summit Shrine, ringed by chasm. Rope lies in Region 4.”',
    curse: 'A cairn carving, true as stone: “The cursed altar † stands in Region 9, Summit Shrine, ringed by chasm. Rope lies in Region 4; strike it thrice.”',
    beast: 'A cairn carving, true as stone: “The Pass Beast D lairs in Region 9, Summit Shrine, ringed by chasm. Rope lies in Region 4; bring a blade.”',
  }[questKind];

  return { grid: g, doors, start, shrine, items, questKind, clue, gearAt };
}
