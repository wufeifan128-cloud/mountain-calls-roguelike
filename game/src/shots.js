// shots.js — deterministic scenes for screenshots (?shot=cover|fight|
// return|end). Each poses a real moment with the game's own state, so
// the screenshots show exactly what a player sees: the nine-region
// pass with its panel, an ordinary encounter with a telegraphed choice,
// the storm-changed way back, and the run's outcome.

import { MONSTERS, planIntents, updateSeen, log } from './engine.js';

function place(S, kind, x, y, extra = {}) {
  const def = MONSTERS[kind];
  const m = {
    kind, ...def, x, y, maxHp: def.hp,
    awake: true, stunned: 0, windup: 0, intent: '', id: 900 + S.monsters.length,
    ...extra,
  };
  S.monsters.push(m);
  return m;
}

function revealAll(S) {
  for (let y = 0; y < S.grid.length; y++)
    for (let x = 0; x < S.grid[0].length; x++) S.seen.add(x + ',' + y);
}

export function applyShot(S, name) {
  const p = S.player;
  S.phase = 'play';
  revealAll(S);
  p.gear = { lantern: true, crampons: true, rope: true };
  p.level = 3; p.xp = 18; p.xpNext = 67; p.atk = 9; p.def = 1;
  p.hp = 21; p.maxHp = 36; p.potions = 3; p.stones = 4; p.gold = 64; p.kills = 7;
  S.turn = 118;
  S.monsters = S.monsters.filter((m) => m.kind === 'beast');

  if (name === 'cover') {
    // Region 9, Summit Shrine: the quest itself, ringed by chasm (:),
    // rope in hand, wraith and spitter guarding the last steps.
    p.x = S.world.shrine.x - 6; p.y = S.world.shrine.y + 3;
    p.gear.cloak = true;
    place(S, 'wraith', S.world.shrine.x - 4, S.world.shrine.y - 3);
    place(S, 'spitter', S.world.shrine.x + 4, S.world.shrine.y + 4);
    S.log = [];
    log(S, 'Region 9 — Summit Shrine. The quest waits beyond the chasm (:).');
    log(S, 'Your rope (~) crosses it. The panel clue was true.');
  } else if (name === 'fight') {
    // Region 5, Frozen Tarn: a wolf has lined up its charge, a brute is
    // winding up, a spitter sights down the ice. You stand on a high
    // stone (^) — trade, dash, brace, blind, or step off the line?
    p.x = 39; p.y = 19;
    S.grid[p.y][p.x] = '^';
    for (let x = 33; x <= 46; x++) if (S.grid[19][x] === '#') S.grid[19][x] = '=';
    place(S, 'wolf', 35, 19);                    // charge line through you
    place(S, 'brute', 41, 17, { windup: 1 });    // smash covers your tile
    place(S, 'spitter', 44, 23);
    place(S, 'goblin', 37, 22);
    S.log = [];
    log(S, 'The ridge wolf lines up its charge — red is where pain lands.');
    log(S, 'You hold the high stone (^, +2 dmg). Brace (B), dash (F), flare (E) or trade?');
    log(S, 'Taken: climbing rope ~ — crosses chasms, anchors in wind.');
  } else if (name === 'return') {
    // Objective done: storm, rockfalls on the passes, hunters awake.
    p.x = 40; p.y = 20;
    p.gear.cloak = true;
    S.objectiveDone = true;
    S.storm = true;
    S.turn = 264; p.kills = 13; p.gold = 121; p.hp = 17;
    let dropped = 0;
    for (const d of S.world.doors) {
      if (dropped >= 5) break;
      if (Math.abs(d.x - p.x) + Math.abs(d.y - p.y) < 9) continue;
      if (S.grid[d.y][d.x] === '+') { S.grid[d.y][d.x] = 'R'; dropped++; }
    }
    place(S, 'wolf', 45, 18);
    place(S, 'wolf', 34, 24);
    place(S, 'goblin', 47, 25);
    S.log = [];
    log(S, 'STORM: snow blinds the pass, rockfall (R) seals the passes, hunters wake.');
    log(S, 'The pass has changed behind you. Reach the gate (<) in Region 1!');
  } else if (name === 'end') {
    p.x = S.world.start.x; p.y = S.world.start.y;
    p.gear.cloak = true;
    S.objectiveDone = true;
    S.storm = true;
    S.phase = 'won';
    S.turn = 301; p.kills = 15; p.gold = 148; p.hp = 14; p.level = 4;
    S.outcome = 'You came down from the pass alive, the calling answered.';
  }
  updateSeen(S);
  planIntents(S);
  return S;
}
