// Pure battle logic: initiative queue, Dijkstra movement over terrain,
// damage forecasts with cover / high ground / lighthouse beam, abilities,
// enemy AI planning, and win/lose checks. No DOM, so Node tests drive it.
import { COLS, ROWS, TERRAIN, WARDENS, SHADES, BEAM_VEC } from "./config.js";
import { MAPS } from "./maps.js";
import { makeRng } from "./random.js";

export const key = (x, y) => x + "," + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

let nextId = 1;
function makeUnit(kind, side, x, y) {
  const base = side === "warden" ? WARDENS[kind] : SHADES[kind];
  return { id: nextId++, kind, side, x, y, vx: x, vy: y, name: base.name, role: base.role,
    hp: base.hp, maxHp: base.hp, move: base.move, range: base.range, dmg: base.dmg,
    speed: base.speed, color: base.color, dark: base.dark,
    ability: base.ability || null, cd: 0, pinned: 0, moved: false, acted: false, alive: true };
}

export function createBattle(mapIndex, seed = 7) {
  const map = MAPS[mapIndex];
  nextId = 1;
  const units = [
    ...map.wardens.map(([k, x, y]) => makeUnit(k, "warden", x, y)),
    ...map.shades.map(([k, x, y]) => makeUnit(k, "shade", x, y)),
  ];
  let lamp = { x: 5, y: 0 };
  map.rows.forEach((row, y) => { const x = row.indexOf("L"); if (x >= 0) lamp = { x, y }; });
  const state = { mapIndex, map, units, lamp, round: 1, beamDir: 0, hold: 0,
    queue: [], turn: 0, over: null, score: 0, kills: 0, rng: makeRng(seed),
    log: [`${map.title} — ${map.objective}`] };
  startRound(state);
  return state;
}

export function terrainAt(state, x, y) { return TERRAIN[state.map.rows[y][x]]; }
export function unitAt(state, x, y) { return state.units.find(u => u.alive && u.x === x && u.y === y) || null; }
export function activeUnit(state) {
  const id = state.queue[state.turn];
  return state.units.find(u => u.id === id && u.alive) || null;
}

// Initiative: fastest first, wardens win ties. The queue is the turn order.
export function startRound(state) {
  state.queue = state.units.filter(u => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === "warden" ? -1 : 1))
    .map(u => u.id);
  state.turn = 0;
  for (const u of state.units) { u.moved = false; u.acted = false; if (u.cd > 0) u.cd--; }
}

// The lighthouse beam: a widening cone, rotating 45 degrees each round.
// Wardens inside it strike truer and harder; shades inside it are exposed.
export function beamTiles(state) {
  const [dx, dy] = BEAM_VEC[state.beamDir];
  const tiles = new Set();
  for (let step = 1; step <= 8; step++) {
    const cx = state.lamp.x + dx * step, cy = state.lamp.y + dy * step;
    const spread = step <= 2 ? 0 : step <= 5 ? 1 : 2;
    for (let ox = -spread; ox <= spread; ox++)
      for (let oy = -spread; oy <= spread; oy++) {
        const x = cx + (dy !== 0 ? ox : 0), y = cy + (dx !== 0 ? oy : 0);
        if (inBoard(x, y)) tiles.add(key(x, y));
      }
  }
  return tiles;
}
export const inBeam = (state, u) => beamTiles(state).has(key(u.x, u.y));

// Dijkstra over terrain costs; other units block the way, pinned units stay.
export function reachable(state, unit, budget = unit.move) {
  const out = new Map();
  if (unit.pinned > 0 || !unit.alive) { out.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }); return out; }
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    out.set(key(cur.x, cur.y), { x: cur.x, y: cur.y, cost: cur.cost, from: prev.get(key(cur.x, cur.y)) || null });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (!isFinite(t.cost)) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.id !== unit.id) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget || cost >= (best.get(key(x, y)) ?? Infinity)) continue;
      best.set(key(x, y), cost); prev.set(key(x, y), key(cur.x, cur.y));
      open.push({ x, y, cost });
    }
  }
  return out;
}

export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k) { const n = reach.get(k); if (!n) break; path.unshift({ x: n.x, y: n.y }); k = n.from; }
  return path;
}

export function attackTargets(state, unit, from = unit) {
  return state.units.filter(u => u.alive && u.side !== unit.side &&
    dist(from, u) >= unit.range[0] && dist(from, u) <= unit.range[1]);
}

// Every modifier is named, so a miss always explains itself in the log.
export function forecast(state, attacker, defender) {
  const beam = beamTiles(state);
  const notes = [];
  let hit = 85, dmg = attacker.dmg;
  const cover = terrainAt(state, defender.x, defender.y).cover;
  if (cover) { hit -= cover; notes.push(`cover -${cover}`); }
  if (terrainAt(state, attacker.x, attacker.y).high) { hit += 10; notes.push("high ground +10"); }
  if (attacker.side === "warden" && beam.has(key(attacker.x, attacker.y))) { hit += 10; dmg += 2; notes.push("in the beam +10/+2"); }
  if (defender.side === "shade" && beam.has(key(defender.x, defender.y))) { hit += 15; dmg += 2; notes.push("shade exposed +15/+2"); }
  if (attacker.side === "shade" && beam.has(key(attacker.x, attacker.y))) { hit -= 15; notes.push("shade dazzled -15"); }
  return { hit: Math.max(5, Math.min(100, hit)), dmg, notes,
    lethal: dmg >= defender.hp, d: dist(attacker, defender) };
}

export function applyMove(state, unit, x, y) {
  const reach = reachable(state, unit, unit.bonusMove ? unit.move + unit.bonusMove : unit.move);
  if (!reach.has(key(x, y))) return null;
  const path = pathTo(reach, x, y);
  unit.x = x; unit.y = y; unit.moved = true;
  return path;
}

function hurt(state, target, dmg, sourceName) {
  target.hp -= dmg;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false;
    if (target.side === "shade") { state.kills++; state.score += 100; }
    state.log.push(`${target.name} is swept away by the tide.`);
  }
  return dmg;
}

export function applyAttack(state, attacker, defender) {
  const f = forecast(state, attacker, defender);
  const roll = Math.floor(state.rng() * 100) + 1;
  attacker.acted = true;
  if (roll > f.hit) {
    const why = f.notes.length ? ` (${f.notes.join(", ")})` : "";
    state.log.push(`${attacker.name} misses ${defender.name} — rolled ${roll} vs ${f.hit}%${why}.`);
    return { hit: false, dmg: 0, roll, forecast: f };
  }
  hurt(state, defender, f.dmg, attacker.name);
  state.log.push(`${attacker.name} hits ${defender.name} for ${f.dmg}${f.notes.length ? " (" + f.notes.join(", ") + ")" : ""}.`);
  checkEnd(state);
  return { hit: true, dmg: f.dmg, roll, forecast: f };
}

// Abilities return a list of effects for animation/log; cooldowns tick per round.
export function applyAbility(state, unit, target = null) {
  if (!unit.ability || unit.cd > 0 || unit.acted) return null;
  const id = unit.ability.id;
  const effects = [];
  if (id === "slam") {
    const foes = state.units.filter(u => u.alive && u.side === "shade" && dist(unit, u) === 1);
    if (!foes.length) return null;
    for (const foe of foes) { hurt(state, foe, 6, unit.name); effects.push({ target: foe, dmg: 6 }); }
    state.log.push(`${unit.name} rings the bell: ${foes.length} shade(s) take 6.`);
  } else if (id === "pin") {
    if (!target || dist(unit, target) < 2 || dist(unit, target) > 4) return null;
    hurt(state, target, 5, unit.name); target.pinned = 1;
    effects.push({ target, dmg: 5 });
    state.log.push(`${unit.name} pins ${target.name} to the reef (5 dmg, cannot move).`);
  } else if (id === "mend") {
    if (!target || dist(unit, target) > 3) return null;
    if (target.side === "warden") {
      const healed = Math.min(10, target.maxHp - target.hp);
      if (healed <= 0) return null;
      target.hp += healed; effects.push({ target, heal: healed });
      state.log.push(`${unit.name} mends ${target.name} for ${healed}.`);
    } else {
      hurt(state, target, 7, unit.name); effects.push({ target, dmg: 7 });
      state.log.push(`${unit.name} flares the lens into ${target.name} for 7.`);
    }
  } else if (id === "dash") {
    unit.bonusMove = 4; unit.moved = false;
    effects.push({ target: unit, dash: true });
    state.log.push(`${unit.name} rides the gull: +4 move.`);
    unit.cd = unit.ability.cd;
    return effects; // dash does not spend the action
  } else return null;
  unit.cd = unit.ability.cd;
  unit.acted = true;
  checkEnd(state);
  return effects;
}

export function checkEnd(state) {
  if (state.over) return state.over;
  const shades = state.units.filter(u => u.alive && u.side === "shade").length;
  const wardens = state.units.filter(u => u.alive && u.side === "warden").length;
  if (shades === 0) state.over = "won";
  else if (wardens === 0) state.over = "lost";
  else if (state.map.holdRounds && state.hold >= state.map.holdRounds) state.over = "won";
  if (state.over === "won") {
    const hpLeft = state.units.filter(u => u.alive && u.side === "warden").reduce((s, u) => s + u.hp, 0);
    state.score += 250 + hpLeft * 5 + Math.max(0, 12 - state.round) * 25;
  }
  return state.over;
}

// Advance the initiative queue; a new round rotates the beam and checks the beacon.
export function endTurn(state) {
  const unit = activeUnit(state);
  if (unit) { unit.bonusMove = 0; if (unit.pinned > 0) unit.pinned--; }
  do { state.turn++; } while (state.turn < state.queue.length && !activeUnit(state));
  if (state.turn >= state.queue.length) {
    if (state.map.holdRounds) {
      const held = state.units.some(u => u.alive && u.side === "warden" && state.map.rows[u.y][u.x] === "B");
      state.hold = held ? state.hold + 1 : 0;
      state.log.push(held ? `Beacon held ${state.hold}/${state.map.holdRounds} rounds.` : "Beacon ring empty — hold reset.");
    }
    state.round++;
    state.beamDir = (state.beamDir + 1) % 8;
    state.log.push(`Round ${state.round}: the beam swings ${["east","south-east","south","south-west","west","north-west","north","north-east"][state.beamDir]}.`);
    startRound(state);
  }
  checkEnd(state);
  return activeUnit(state);
}

// Enemy AI: strike the weakest reachable warden; otherwise advance to the
// tile that best sets up next turn (in range, cover/high, out of the beam).
export function planEnemy(state, unit) {
  const foes = state.units.filter(u => u.alive && u.side === "warden");
  if (!foes.length) return { type: "wait" };
  const reach = reachable(state, unit);
  let best = null;
  for (const tile of reach.values()) {
    for (const foe of foes) {
      const d = Math.abs(tile.x - foe.x) + Math.abs(tile.y - foe.y);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      const ghost = { ...unit, x: tile.x, y: tile.y };
      const f = forecast(state, ghost, foe);
      const value = f.hit * f.dmg + (f.lethal ? 4000 : 0) + (foe.maxHp - foe.hp) * 4 - tile.cost;
      if (!best || value > best.value) best = { type: "attack", moveTo: tile, target: foe, value };
    }
  }
  if (best) return best;
  const beam = beamTiles(state);
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const tile of reach.values()) {
    const nearest = Math.min(...foes.map(f => Math.abs(tile.x - f.x) + Math.abs(tile.y - f.y)));
    const t = terrainAt(state, tile.x, tile.y);
    let score = -nearest * 10 - tile.cost + t.cover * 0.4 + (t.high ? 4 : 0);
    if (beam.has(key(tile.x, tile.y))) score -= 9; // shades shun the light
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { type: "advance", moveTo: bestTile };
}
