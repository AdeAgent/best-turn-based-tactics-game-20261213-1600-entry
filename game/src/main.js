// Saltline Wardens entry point: game state, turn flow (warden input, then
// animated shade AI turns), projectiles/floaters, and the render loop.
import { createBattle, activeUnit, reachable, pathTo, unitAt, attackTargets,
  applyMove, applyAttack, applyAbility, endTurn, planEnemy, checkEnd, key } from "./tactics.js";
import { drawBoard, tileCenter } from "./render.js";
import { drawHud, drawTitle, drawHelp, drawPause, drawOver } from "./hud.js";
import { attachInput } from "./input.js";
import { applyShot } from "./shots.js";
import { sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);

const G = {
  screen: "title", state: createBattle(0, seed), mapIndex: 0, totalScore: 0,
  hover: null, inspect: null, forecastTarget: null, reach: null, path: null,
  mode: "normal", busy: false, muted: false, floats: [], projectiles: [], anim: null,
};

function refresh() {
  const active = activeUnit(G.state);
  G.reach = active && active.side === "warden" && !active.moved
    ? reachable(G.state, active, active.move + (active.bonusMove || 0)) : null;
  if (active && active.side === "warden") {
    G.inspect = G.inspect && G.inspect.alive ? G.inspect : active;
    const targets = attackTargets(G.state, active);
    if (!G.forecastTarget || !targets.includes(G.forecastTarget))
      G.forecastTarget = targets[0] || null;
  }
}

function startMap(index, keepScore = true) {
  G.mapIndex = index;
  if (!keepScore) G.totalScore = 0;
  G.state = createBattle(index, seed + index * 101);
  G.screen = "battle"; G.mode = "normal"; G.busy = false;
  G.floats = []; G.projectiles = []; G.anim = null;
  const active = activeUnit(G.state);
  G.hover = active ? { x: active.x, y: active.y } : null;
  G.inspect = active; G.forecastTarget = null;
  refresh();
  maybeEnemyTurn();
}

function floatAt(unit, text, color, delay = 0) {
  const c = tileCenter(unit.x, unit.y);
  G.floats.push({ x: c.x, y: c.y - 34, text, color, age: -delay });
}
function fireProjectile(from, to, color) {
  const a = tileCenter(from.x, from.y), b = tileCenter(to.x, to.y);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  G.projectiles.push({ x: a.x, y: a.y - 18, tx: b.x, ty: b.y - 18,
    dx: dx / len, dy: dy / len, speed: len / 0.26, color });
}

function animatePath(unit, path, done) {
  if (!path || path.length <= 1) { unit.vx = unit.x; unit.vy = unit.y; done && done(); return; }
  G.anim = { unit, path, i: 1, t: 0, done };
}

function afterAction() {
  refresh();
  if (checkEnd(G.state)) {
    G.busy = true;
    setTimeout(() => {
      G.screen = "over"; G.busy = false;
      if (G.state.over === "won") sfx.win(); else sfx.lose();
    }, 900);
    return true;
  }
  return false;
}

function strike(attacker, defender) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1;
  if (ranged) fireProjectile(attacker, defender, attacker.side === "warden" ? "#ffd166" : "#7fb2ff");
  const result = applyAttack(G.state, attacker, defender);
  if (result.hit) { floatAt(defender, `-${result.dmg}`, "#ff8a7a", ranged ? 260 : 0); sfx.hit(); }
  else { floatAt(defender, "MISS", "#cfe3f5", ranged ? 260 : 0); sfx.miss(); }
  if (!afterAction() && attacker.side === "warden") {
    // acting spends the turn after a short beat so the result reads
    G.busy = true;
    setTimeout(() => { G.busy = false; advanceTurn(); }, 750);
  }
}

function advanceTurn() {
  if (G.screen !== "battle" || G.state.over) return;
  G.mode = "normal";
  endTurn(G.state);
  const active = activeUnit(G.state);
  if (active) { G.inspect = active; G.hover = { x: active.x, y: active.y }; }
  G.forecastTarget = null;
  sfx.turn();
  if (!afterAction()) maybeEnemyTurn();
  refresh();
}

function maybeEnemyTurn() {
  const active = activeUnit(G.state);
  if (!active || active.side !== "shade" || G.state.over || G.screen !== "battle") return;
  G.busy = true;
  setTimeout(() => {
    if (G.screen === "pause") { setTimeout(maybeEnemyTurn, 400); return; }
    const unit = activeUnit(G.state);
    if (!unit || unit.side !== "shade") { G.busy = false; return; }
    const plan = planEnemy(G.state, unit);
    const dest = plan.moveTo || { x: unit.x, y: unit.y };
    const reach = reachable(G.state, unit);
    const path = pathTo(reach, dest.x, dest.y);
    applyMove(G.state, unit, dest.x, dest.y);
    if (path.length > 1) sfx.move();
    animatePath(unit, path, () => {
      if (plan.type === "attack" && plan.target.alive) {
        strike(unit, plan.target);
        if (!G.state.over) setTimeout(() => { G.busy = false; advanceTurn(); }, 850);
      } else {
        G.busy = false;
        setTimeout(advanceTurn, 350);
      }
    });
  }, 620);
}

const handlers = {
  hover(tile) {
    G.hover = tile;
    const active = activeUnit(G.state);
    const u = unitAt(G.state, tile.x, tile.y);
    if (u) G.inspect = u;
    if (active && active.side === "warden" && u && u.side === "shade" &&
        attackTargets(G.state, active).includes(u)) G.forecastTarget = u;
    G.path = G.reach && G.reach.has(key(tile.x, tile.y)) ? pathTo(G.reach, tile.x, tile.y) : null;
  },
  clickTile(x, y) {
    if (G.busy || G.screen !== "battle") return;
    const active = activeUnit(G.state);
    if (!active || active.side !== "warden") return;
    const clicked = unitAt(G.state, x, y);
    if (G.mode === "ability") {
      const effects = applyAbility(G.state, active, clicked);
      if (effects) {
        G.mode = "normal"; sfx.bell();
        for (const e of effects) floatAt(e.target, e.heal ? `+${e.heal}` : `-${e.dmg}`, e.heal ? "#51d88a" : "#ffb3ab");
        if (!afterAction()) { G.busy = true; setTimeout(() => { G.busy = false; advanceTurn(); }, 750); }
      } else { G.mode = "normal"; sfx.miss(); }
      refresh();
      return;
    }
    if (clicked && clicked.side === "shade" && !active.acted &&
        attackTargets(G.state, active).includes(clicked)) {
      G.forecastTarget = clicked;
      strike(active, clicked);
      return;
    }
    if (!active.moved && G.reach && G.reach.has(key(x, y)) && !(x === active.x && y === active.y)) {
      const path = applyMove(G.state, active, x, y);
      G.busy = true; sfx.move();
      animatePath(active, path, () => { G.busy = false; G.path = null; refresh(); });
      refresh();
      return;
    }
    if (clicked) { G.inspect = clicked; sfx.select(); }
  },
  ability() {
    if (G.busy || G.screen !== "battle") return;
    const active = activeUnit(G.state);
    if (!active || active.side !== "warden" || !active.ability || active.cd > 0 || active.acted) return;
    if (active.ability.id === "slam" || active.ability.id === "dash") {
      const effects = applyAbility(G.state, active);
      if (!effects) { sfx.miss(); return; }
      if (active.ability.id === "slam") {
        sfx.bell();
        for (const e of effects) floatAt(e.target, `-${e.dmg}`, "#ffb3ab");
        if (!afterAction()) { G.busy = true; setTimeout(() => { G.busy = false; advanceTurn(); }, 750); }
      } else { sfx.gull(); floatAt(active, "+4 MOVE", "#fbb6ce"); }
      refresh();
    } else {
      G.mode = G.mode === "ability" ? "normal" : "ability";
      sfx.select(); refresh();
    }
  },
  endTurn() {
    if (G.busy || G.screen !== "battle") return;
    const active = activeUnit(G.state);
    if (active && active.side === "warden") advanceTurn();
  },
  start() { sfx.bell(); startMap(0, false); },
  next() {
    if (G.state.over === "won" && G.mapIndex === 0) { G.totalScore += G.state.score; startMap(1); }
    else if (G.state.over === "won") startMap(0, false);
    else startMap(G.mapIndex);
  },
  restart() { startMap(G.mapIndex); },
  help() { if (G.screen === "help") G.screen = G.prevScreen || "battle"; else { G.prevScreen = G.screen; G.screen = "help"; } },
  pause() {
    if (G.screen === "battle") G.screen = "pause";
    else if (G.screen === "pause") G.screen = "battle";
  },
  mute() { G.muted = toggleMute(); },
};

attachInput(canvas, G, handlers);
if (params.get("shot")) { applyShot(G, params.get("shot"), seed); refresh(); }
window.__saltline = { G, handlers, startMap };

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  // path animation
  if (G.anim) {
    const a = G.anim;
    a.t += dt / 150;
    const from = a.path[a.i - 1], to = a.path[a.i];
    const k = Math.min(1, a.t);
    a.unit.vx = from.x + (to.x - from.x) * k;
    a.unit.vy = from.y + (to.y - from.y) * k;
    if (k >= 1) {
      a.i++; a.t = 0;
      if (a.i >= a.path.length) { const done = a.done; G.anim = null; done && done(); }
    }
  }
  for (const u of G.state.units) {
    if (!G.anim || G.anim.unit !== u) { u.vx += (u.x - u.vx) * 0.35; u.vy += (u.y - u.vy) * 0.35; }
  }
  G.projectiles = G.projectiles.filter(p => {
    p.x += p.dx * p.speed * dt / 1000; p.y += p.dy * p.speed * dt / 1000;
    return Math.hypot(p.tx - p.x, p.ty - p.y) > 8;
  });
  G.floats = G.floats.filter(f => (f.age += dt) < 1150);
  drawHud(ctx, G, now);
  drawBoard(ctx, G, now);
  if (G.screen === "title") drawTitle(ctx, G, now);
  else if (G.screen === "help") drawHelp(ctx);
  else if (G.screen === "pause") drawPause(ctx);
  else if (G.screen === "over") drawOver(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
