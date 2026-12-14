// engine.js — turns, combat and monster minds.
//
// The heart of the game: every monster telegraphs its intent. A wolf
// lines up a charge, a brute winds up a crushing blow, a spitter sights
// down a row. The red tiles are where pain lands next turn — so an
// ordinary encounter is a choice: step off the line, brace and take it
// cheap, dash through, flare to blind, throw a stone, or claim the
// high stone (^, +2 damage) and trade. Terrain argues too: brush (")
// hides you, scree (,) is loud, ice (=) carries you, lava (%) burns
// the uncloaked, wind in Region 7 shoves the unroped.

import { generate, passableTile, regionAt, REGIONS, GEAR, QUESTS, W, H } from './world.js';
import { makeRng, key, dist } from './rng.js';

export const MONSTERS = {
  rat:    { ch: 'r', name: 'cave rat',    hp: 4,  atk: 2, xp: 6,  color: '#b08968', mind: 'scurry' },
  goblin: { ch: 'g', name: 'pass goblin', hp: 7,  atk: 3, xp: 10, color: '#7fb069', mind: 'flank' },
  wolf:   { ch: 'w', name: 'ridge wolf',  hp: 8,  atk: 4, xp: 14, color: '#a8b5c4', mind: 'charge' },
  spitter:{ ch: 's', name: 'venom spitter', hp: 6, atk: 3, xp: 14, color: '#c4a35a', mind: 'spit' },
  brute:  { ch: 'O', name: 'stone brute', hp: 16, atk: 6, xp: 22, color: '#d08c60', mind: 'windup' },
  wraith: { ch: 'W', name: 'curse wraith', hp: 11, atk: 5, xp: 26, color: '#b8a9e8', mind: 'blink' },
  beast:  { ch: 'D', name: 'the Pass Beast', hp: 34, atk: 7, xp: 80, color: '#e85d5d', mind: 'beast' },
};

const PACKS = {
  1: ['rat', 'rat'], 2: ['rat', 'goblin'], 3: ['goblin', 'spitter'],
  4: ['wolf', 'goblin'], 5: ['wolf', 'spitter'], 6: ['brute', 'spitter'],
  7: ['wolf', 'wolf', 'goblin'], 8: ['brute', 'wolf', 'goblin'],
  9: ['wraith', 'spitter'],
};

export function newGame(seed) {
  const world = generate(seed);
  const rng = makeRng('beasts:' + seed);
  const S = {
    seed, world, rng,
    grid: world.grid.map((row) => row.slice()),
    turn: 0, phase: 'title', // title | play | dead | won
    quest: world.questKind, objectiveDone: false, storm: false,
    player: {
      x: world.start.x, y: world.start.y, hp: 26, maxHp: 26,
      atk: 5, def: 0, level: 1, xp: 0, xpNext: 30,
      potions: 2, stones: 3, gold: 0, kills: 0,
      gear: {}, braced: false, dashCd: 0, flareCd: 0,
    },
    monsters: [], items: world.items.map((i) => ({ ...i })),
    log: [], danger: new Map(), seen: new Set(),
    outcome: '', altarHits: 0, windDir: 1, lastHit: null,
  };
  for (let n = 1; n <= 9; n++) {
    for (const kind of PACKS[n]) spawn(S, kind, n);
  }
  if (S.quest === 'beast') {
    const b = spawn(S, 'beast', 9, world.shrine);
    b.awake = true;
  }
  log(S, 'The mountain calls. ' + QUESTS[S.quest].title + '.');
  log(S, world.clue);
  log(S, 'Arrows/WASD move & bump to fight. ? for help.');
  updateSeen(S);
  planIntents(S);
  return S;
}

function spawn(S, kind, region, at) {
  const def = MONSTERS[kind];
  let pos = at;
  if (!pos) {
    for (let tries = 0; tries < 200 && !pos; tries++) {
      const x = S.rng.int(1, W - 2), y = S.rng.int(1, H - 2);
      if (regionAt(x, y) !== region) continue;
      if (!passableTile(S.grid[y][x], { rope: 1, cloak: 1 })) continue;
      if (dist(x, y, S.player.x, S.player.y) < 7) continue;
      if (S.monsters.some((m) => m.x === x && m.y === y)) continue;
      pos = { x, y };
    }
  }
  if (!pos) return null;
  const m = {
    kind, ...def, x: pos.x, y: pos.y, maxHp: def.hp,
    awake: false, stunned: 0, windup: 0, intent: '', id: S.monsters.length + 1,
  };
  S.monsters.push(m);
  return m;
}

export function log(S, msg) {
  S.log.push(msg);
  if (S.log.length > 60) S.log.shift();
}

export function visionRadius(S) {
  const region = regionAt(S.player.x, S.player.y);
  if (region === 3 && !S.player.gear.lantern) return 4; // the dark hollow
  return S.player.gear.lantern ? 11 : 8;
}

export function updateSeen(S) {
  const r = visionRadius(S);
  for (let y = Math.max(0, S.player.y - r); y <= Math.min(H - 1, S.player.y + r); y++) {
    for (let x = Math.max(0, S.player.x - r); x <= Math.min(W - 1, S.player.x + r); x++) {
      if (dist(x, y, S.player.x, S.player.y) <= r && lineOfSight(S, x, y)) {
        S.seen.add(key(x, y));
      }
    }
  }
}

export function lineOfSight(S, x, y) {
  const steps = Math.max(Math.abs(x - S.player.x), Math.abs(y - S.player.y), 1);
  for (let i = 1; i < steps; i++) {
    const tx = Math.round(S.player.x + ((x - S.player.x) * i) / steps);
    const ty = Math.round(S.player.y + ((y - S.player.y) * i) / steps);
    if (S.grid[ty][tx] === '#') return false;
  }
  return true;
}

export function visible(S, x, y) {
  return dist(x, y, S.player.x, S.player.y) <= visionRadius(S) &&
    lineOfSight(S, x, y);
}

const monsterAt = (S, x, y) => S.monsters.find((m) => m.x === x && m.y === y);
const itemAt = (S, x, y) => S.items.find((i) => i.x === x && i.y === y);

function canStand(S, x, y, who) {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const gear = who === 'player' ? S.player.gear : { rope: 1, cloak: 1 };
  if (!passableTile(S.grid[y][x], gear)) return false;
  if (who !== 'player' && monsterAt(S, x, y)) return false;
  return true;
}

// --- intents: what each awake monster will do, and where it hurts ---
export function planIntents(S) {
  S.danger = new Map();
  const p = S.player;
  const mark = (x, y, m) => {
    if (x >= 0 && y >= 0 && x < W && y < H) S.danger.set(key(x, y), m.name);
  };
  for (const m of S.monsters) {
    m.intent = '';
    if (!m.awake || m.stunned > 0) continue;
    const d = dist(m.x, m.y, p.x, p.y);
    if (m.mind === 'charge' || m.mind === 'beast') {
      const dx = Math.sign(p.x - m.x), dy = Math.sign(p.y - m.y);
      const aligned = (m.x === p.x || m.y === p.y ||
        Math.abs(p.x - m.x) === Math.abs(p.y - m.y)) && d >= 2 && d <= 5;
      if (aligned && lineClear(S, m.x, m.y, p.x, p.y)) {
        m.intent = 'charge';
        for (let i = 1; i <= d; i++) mark(m.x + dx * i, m.y + dy * i, m);
      }
    } else if (m.mind === 'spit') {
      if (d >= 2 && d <= 6 && lineOfSightFrom(S, m.x, m.y, p.x, p.y)) {
        m.intent = 'spit';
        mark(p.x, p.y, m);
      }
    } else if (m.mind === 'windup') {
      if (m.windup > 0) {
        m.intent = 'smash';
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) mark(m.x + dx, m.y + dy, m);
      } else if (d <= 2) m.intent = 'windup';
    } else if (d === 1) {
      m.intent = 'bite';
      mark(p.x, p.y, m);
    }
  }
}

function lineClear(S, x0, y0, x1, y1) {
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let x = x0 + dx, y = y0 + dy;
  while (x !== x1 || y !== y1) {
    if (S.grid[y][x] === '#' || monsterAt(S, x, y)) return false;
    x += dx; y += dy;
  }
  return true;
}

function lineOfSightFrom(S, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 1; i < steps; i++) {
    const tx = Math.round(x0 + ((x1 - x0) * i) / steps);
    const ty = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (S.grid[ty][tx] === '#') return false;
  }
  return true;
}

// --- the player's turn. Returns true if a turn was spent. ---
export function act(S, action) {
  if (S.phase !== 'play') return false;
  const p = S.player;
  p.braced = false;
  let spent = false;

  if (action.type === 'move' || action.type === 'dash') {
    const steps = action.type === 'dash' ? 2 : 1;
    if (action.type === 'dash') {
      if (p.dashCd > 0) { log(S, `Dash recharging (${p.dashCd}).`); return false; }
      p.dashCd = 3;
    }
    for (let i = 0; i < steps; i++) {
      const nx = p.x + action.dx, ny = p.y + action.dy;
      const m = monsterAt(S, nx, ny);
      const it = itemAt(S, nx, ny);
      if (m) { hitMonster(S, m, false); spent = true; break; }
      if (it && it.kind === 'altar') { strikeAltar(S, it); spent = true; break; }
      if (!canStand(S, nx, ny, 'player')) {
        explainBlock(S, nx, ny);
        break;
      }
      p.x = nx; p.y = ny; spent = true;
      onEnterTile(S);
      if (S.phase !== 'play') return true;
    }
  } else if (action.type === 'wait') {
    spent = true;
    log(S, 'You hold still and listen to the wind.');
  } else if (action.type === 'brace') {
    p.braced = true; spent = true;
    log(S, 'You brace behind your pack. Next blows land at half strength.');
  } else if (action.type === 'flare') {
    if (!p.gear.lantern) { log(S, 'No lantern to flare. One lies in Region 1.'); return false; }
    if (p.flareCd > 0) { log(S, `Lantern flare recharging (${p.flareCd}).`); return false; }
    p.flareCd = 5; spent = true;
    let n = 0;
    for (const m of S.monsters) {
      if (dist(m.x, m.y, p.x, p.y) <= 2) { m.stunned = 2; m.awake = true; n++; }
    }
    log(S, n ? `Lantern flare! ${n} beast${n > 1 ? 's' : ''} blinded for 2 turns.`
             : 'Lantern flare — nothing close enough to blind.');
  } else if (action.type === 'throw') {
    if (p.stones <= 0) { log(S, 'No stones left. Look for (o) in the pass.'); return false; }
    const targets = S.monsters
      .filter((m) => visible(S, m.x, m.y) && dist(m.x, m.y, p.x, p.y) <= 6)
      .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
    if (!targets.length) { log(S, 'No beast in stone range.'); return false; }
    p.stones--; spent = true;
    hitMonster(S, targets[0], true);
  } else if (action.type === 'potion') {
    if (p.potions <= 0) { log(S, 'No draughts left. Look for (!).'); return false; }
    if (p.hp >= p.maxHp) { log(S, 'Already at full strength.'); return false; }
    p.potions--; spent = true;
    const heal = Math.min(p.maxHp - p.hp, 10 + p.level * 2);
    p.hp += heal;
    log(S, `You drink a draught and recover ${heal} HP.`);
  }
  if (!spent) return false;

  S.turn++;
  if (p.dashCd > 0) p.dashCd--;
  if (p.flareCd > 0) p.flareCd--;
  environmentTurn(S);
  if (S.phase === 'play') monsterTurn(S);
  updateSeen(S);
  planIntents(S);
  return true;
}

function explainBlock(S, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const ch = S.grid[y][x];
  if (ch === ':') log(S, 'A chasm (:). You need the climbing rope from Region 4.');
  else if (ch === '%') log(S, 'Lava vents (%). The ember cloak from Region 5 would let you cross.');
  else if (ch === 'R') log(S, 'Storm rockfall (R) blocks the way. Find another pass (+).');
}

function onEnterTile(S) {
  const p = S.player;
  const ch = S.grid[p.y][p.x];
  // Ice carries you one tile further without crampons.
  if (ch === '=' && !p.gear.crampons) {
    log(S, 'The ice (=) carries you — crampons from Region 2 would grip.');
  }
  const it = itemAt(S, p.x, p.y);
  if (it && it.kind !== 'altar') {
    S.items = S.items.filter((i) => i !== it);
    if (it.kind === 'gear') {
      p.gear[it.id] = true;
      log(S, `Taken: ${it.name} ${GEAR[it.id].ch} — ${GEAR[it.id].why}.`);
    } else if (it.kind === 'potion') { p.potions++; log(S, 'Taken: healing draught (!). Press Q to drink.'); }
    else if (it.kind === 'stones') { p.stones += 3; log(S, 'Taken: 3 throwing stones (o). Press T to throw.'); }
    else if (it.kind === 'gold') { p.gold += it.amount; log(S, `Taken: ${it.amount} old coins ($).`); }
    else if (it.kind === 'sword') { p.atk += it.bonus; log(S, `Taken: ${it.name} — attack +${it.bonus}.`); }
    else if (it.kind === 'armor') { p.def += it.bonus; log(S, `Taken: ${it.name} — defence +${it.bonus}.`); }
    else if (it.kind === 'relic') {
      log(S, 'The Sun Relic Ω is yours! Now the pass changes behind you — run for the gate (<) in Region 1.');
      completeObjective(S);
    }
  }
  if (ch === '<' && S.objectiveDone) {
    S.phase = 'won';
    S.outcome = `You came down from the pass alive, the calling answered.`;
  } else if (ch === '<') {
    log(S, 'The pass gate (<). Finish the quest first — the mountain is still calling.');
  }
}

function strikeAltar(S, altar) {
  S.altarHits++;
  log(S, `You strike the cursed altar † (${S.altarHits}/3). The summit screams.`);
  if (S.altarHits < 3) {
    const w = spawn(S, 'wraith', 9);
    if (w) { w.awake = true; log(S, 'A curse wraith (W) tears free of the stone!'); }
  } else {
    S.items = S.items.filter((i) => i !== altar);
    log(S, 'The curse breaks like ice on a lake. Now escape — the pass is changing!');
    completeObjective(S);
  }
}

// The return journey: storm, rockfalls on some passes, fresh hunters.
function completeObjective(S) {
  S.objectiveDone = true;
  S.storm = true;
  const doors = S.rng.shuffle(S.world.doors);
  let dropped = 0;
  for (const d of doors) {
    if (dropped >= 4) break;
    if (dist(d.x, d.y, S.player.x, S.player.y) < 8) continue;
    if (S.grid[d.y][d.x] === '+') { S.grid[d.y][d.x] = 'R'; dropped++; }
  }
  for (const n of [8, 6, 5, 3, 2]) {
    const hunter = spawn(S, n >= 6 ? 'wolf' : 'goblin', n);
    if (hunter) hunter.awake = true;
  }
  log(S, `STORM: snow blinds the pass, rockfall (R) seals ${dropped} passes, and hunters wake. Reach the gate (<) in Region 1!`);
}

function hitMonster(S, m, thrown) {
  const p = S.player;
  const high = S.grid[p.y][p.x] === '^' ? 2 : 0;
  const dmg = Math.max(1, p.atk + high + S.rng.int(-1, 2) - (thrown ? 2 : 0));
  m.hp -= dmg; m.awake = true;
  S.lastHit = { x: m.x, y: m.y, turn: S.turn };
  log(S, `${thrown ? 'Your stone' : 'You'} hit the ${m.name} for ${dmg}${high ? ' (high stone ^ +2)' : ''}. (${Math.max(0, m.hp)}/${m.maxHp} HP)`);
  if (m.mind === 'blink' && m.hp > 0) {
    const spots = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = m.x + dx, y = m.y + dy;
      if (canStand(S, x, y, 'monster') && !(x === p.x && y === p.y)) spots.push({ x, y });
    }
    if (spots.length) {
      const s = S.rng.pick(spots); m.x = s.x; m.y = s.y;
      log(S, 'The wraith blinks away — flank it, do not chase in a line.');
    }
  }
  if (m.hp <= 0) killMonster(S, m);
}

function killMonster(S, m) {
  const p = S.player;
  S.monsters = S.monsters.filter((x) => x !== m);
  p.kills++; p.xp += m.xp;
  log(S, `The ${m.name} falls. +${m.xp} XP.`);
  if (S.rng.chance(0.3)) {
    S.items.push({ kind: 'potion', ch: '!', name: 'healing draught', x: m.x, y: m.y });
    log(S, 'It drops a healing draught (!).');
  }
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext; p.level++; p.xpNext = Math.round(p.xpNext * 1.5);
    p.maxHp += 5; p.hp = Math.min(p.maxHp, p.hp + 8); p.atk += 1;
    log(S, `LEVEL ${p.level}! +5 max HP, +1 attack, wounds knit.`);
  }
  if (m.kind === 'beast') {
    log(S, 'The Pass Beast is dead. The mountain exhales — and the storm answers. Run for the gate (<)!');
    completeObjective(S);
  }
}

function hurtPlayer(S, raw, source) {
  const p = S.player;
  let dmg = Math.max(1, raw - p.def + S.rng.int(-1, 1));
  if (p.braced) dmg = Math.max(1, Math.ceil(dmg / 2));
  if (S.grid[p.y][p.x] === '"') dmg = Math.max(1, dmg - 1); // brush cover
  p.hp -= dmg;
  S.lastHit = { x: p.x, y: p.y, turn: S.turn };
  log(S, `${source} hits you for ${dmg}${p.braced ? ' (braced)' : ''}. (${Math.max(0, p.hp)}/${p.maxHp} HP)`);
  if (p.hp <= 0) {
    S.phase = 'dead';
    S.outcome = `Death ends the run in Region ${regionAt(p.x, p.y)}, ${REGIONS[regionAt(p.x, p.y)].name}. The mountain keeps its secret.`;
  }
}

function environmentTurn(S) {
  const p = S.player;
  const region = regionAt(p.x, p.y);
  if (S.grid[p.y][p.x] === '%' && !p.gear.cloak) hurtPlayer(S, 4, 'The lava vent (%)');
  if (region === 7 && S.turn % 4 === 0 && !p.gear.rope) {
    const nx = p.x + S.windDir;
    if (canStand(S, nx, p.y, 'player') && !monsterAt(S, nx, p.y)) {
      p.x = nx;
      log(S, `A gust shoves you ${S.windDir > 0 ? 'east' : 'west'}! A rope (Region 4) would anchor you.`);
      onEnterTile(S);
    }
    if (S.turn % 12 === 0) S.windDir *= -1;
  }
}

function monsterTurn(S) {
  const p = S.player;
  const hidden = S.grid[p.y][p.x] === '"';
  const loud = S.grid[p.y][p.x] === ',';
  for (const m of [...S.monsters]) {
    if (S.phase !== 'play') return;
    if (!S.monsters.includes(m)) continue;
    const d = dist(m.x, m.y, p.x, p.y);
    if (!m.awake) {
      const sense = hidden ? 2 : loud ? 8 : 6;
      if (d <= sense && lineOfSightFrom(S, m.x, m.y, p.x, p.y)) {
        m.awake = true;
        log(S, `A ${m.name} (${m.ch}) has your scent!`);
      } else continue;
    }
    if (m.stunned > 0) { m.stunned--; continue; }
    if (hidden && d > 2 && S.rng.chance(0.6)) {
      log(S, `The ${m.name} loses you in the brush (").`);
      m.awake = false; continue;
    }

    if (m.intent === 'charge' && d >= 2) {
      const dx = Math.sign(p.x - m.x), dy = Math.sign(p.y - m.y);
      let steps = 0;
      while (steps < d - 1 && canStand(S, m.x + dx, m.y + dy, 'monster')) {
        m.x += dx; m.y += dy; steps++;
      }
      log(S, `The ${m.name} charges down the line you stood on!`);
      hurtPlayer(S, m.atk + 2, `The charging ${m.name}`);
      continue;
    }
    if (m.intent === 'spit' && d >= 2 && d <= 6 &&
        lineOfSightFrom(S, m.x, m.y, p.x, p.y)) {
      hurtPlayer(S, m.atk, `The ${m.name}'s venom`);
      continue;
    }
    if (m.mind === 'windup') {
      if (m.windup > 0) {
        m.windup = 0;
        if (d <= 1) hurtPlayer(S, m.atk + 4, `The ${m.name}'s crushing smash`);
        else log(S, `The ${m.name} smashes empty stone where you stood.`);
        continue;
      }
      if (d <= 2) {
        m.windup = 1;
        log(S, `The ${m.name} winds up — red tiles are death next turn. Move, dash or brace!`);
        continue;
      }
    }
    if (d === 1) { hurtPlayer(S, m.atk, `The ${m.name}`); continue; }
    // Otherwise close in. Goblins flank, spitters keep their distance,
    // rats scurry twice — position is a resource.
    const moves = m.mind === 'scurry' ? 2 : 1;
    for (let i = 0; i < moves; i++) stepToward(S, m);
  }
}

function stepToward(S, m) {
  const p = S.player;
  const d = dist(m.x, m.y, p.x, p.y);
  if (d <= 1) return;
  const options = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = m.x + dx, y = m.y + dy;
    if (!canStand(S, x, y, 'monster')) continue;
    if (x === p.x && y === p.y) continue;
    let score = dist(x, y, p.x, p.y) + S.rng.next() * 0.4;
    if (m.mind === 'flank') {
      // Prefer tiles beside the player, not in front: two goblins pin you.
      const beside = Math.abs(x - p.x) + Math.abs(y - p.y) === 1;
      if (beside) score -= 1.5;
    }
    if (m.mind === 'spit') score = Math.abs(dist(x, y, p.x, p.y) - 4);
    options.push({ x, y, score });
  }
  options.sort((a, b) => a.score - b.score);
  if (options.length && (m.mind === 'spit' || options[0].score < d + 0.5)) {
    m.x = options[0].x; m.y = options[0].y;
  }
}

// Click-to-move: one BFS step toward a tile (mouse play).
export function pathStep(S, tx, ty) {
  const p = S.player;
  const prev = new Map([[key(p.x, p.y), null]]);
  const q = [[p.x, p.y]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (prev.has(key(nx, ny))) continue;
      const m = monsterAt(S, nx, ny);
      if (!canStand(S, nx, ny, 'player') && !m) continue;
      prev.set(key(nx, ny), [x, y]);
      q.push([nx, ny]);
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  let cur = [tx, ty];
  while (prev.get(key(cur[0], cur[1])) &&
         !(prev.get(key(cur[0], cur[1]))[0] === p.x &&
           prev.get(key(cur[0], cur[1]))[1] === p.y)) {
    cur = prev.get(key(cur[0], cur[1]));
  }
  return { dx: Math.sign(cur[0] - p.x), dy: Math.sign(cur[1] - p.y) };
}
