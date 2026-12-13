// HUD: top bar, turn-order queue, active-unit card, damage forecast,
// ability/end-turn buttons, combat log, and title/help/pause/end screens.
import { W, H, PANEL_X, PANEL_W, BEAM_DIRS } from "./config.js";
import { activeUnit, forecast, terrainAt } from "./tactics.js";
import { drawUnit } from "./art.js";

export const BUTTONS = {
  ability: { x: PANEL_X + 16, y: 470, w: 196, h: 52 },
  endTurn: { x: PANEL_X + 224, y: 470, w: 196, h: 52 },
  help: { x: PANEL_X + 16, y: 532, w: 128, h: 40 },
  pause: { x: PANEL_X + 156, y: 532, w: 128, h: 40 },
  mute: { x: PANEL_X + 296, y: 532, w: 124, h: 40 },
  start: { x: W / 2 - 170, y: 520, w: 340, h: 64 },
  next: { x: W / 2 - 190, y: 500, w: 380, h: 60 },
};

function rr(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size = 16, color = "#eaf2fb", align = "left", bold = false) {
  ctx.fillStyle = color; ctx.font = `${bold ? "bold " : ""}${size}px system-ui`;
  ctx.textAlign = align; ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size = 15, color = "#c9d9ea", lh = 20) {
  ctx.font = `${size}px system-ui`;
  const words = s.split(" "); let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + " " + word).width > maxW && line) {
      text(ctx, line, x, yy, size, color); line = word; yy += lh;
    } else line = line ? line + " " + word : word;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}
function button(ctx, r, label, sub, fill, enabled = true) {
  ctx.fillStyle = enabled ? fill : "#33424f";
  rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + (sub ? 24 : r.h / 2 + 6), 17, enabled ? "#ffffff" : "#8fa5b8", "center", true);
  if (sub) text(ctx, sub, r.x + r.w / 2, r.y + 43, 12.5, enabled ? "#e8f2ff" : "#71879c", "center");
}

export function drawHud(ctx, G, t) {
  const s = G.state;
  // backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0d2438"); grad.addColorStop(1, "#081826");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // top bar
  ctx.fillStyle = "rgba(6,18,30,.85)"; ctx.fillRect(0, 0, W, 92);
  text(ctx, "SALTLINE WARDENS", 24, 38, 30, "#ffd166", "left", true);
  text(ctx, s.map.title + "  ·  " + s.map.objective, 24, 68, 16.5, "#cfe3f5");
  const shadesLeft = s.units.filter(u => u.alive && u.side === "shade").length;
  const wardensLeft = s.units.filter(u => u.alive && u.side === "warden").length;
  text(ctx, `Round ${s.round}`, 724, 38, 22, "#ffffff", "left", true);
  text(ctx, `Beam → ${BEAM_DIRS[s.beamDir]} (swings each round)`, 724, 66, 15, "#ffe9a8");
  text(ctx, `Wardens ${wardensLeft}/4   Shades left ${shadesLeft}   Score ${G.totalScore + s.score}`, 1256, 38, 17, "#cfe3f5", "right", true);
  if (s.map.holdRounds) text(ctx, `Beacon held ${s.hold}/${s.map.holdRounds}`, 1256, 66, 15, "#ffb300", "right", true);

  drawPanel(ctx, G, t);
}

function drawPanel(ctx, G, t) {
  const s = G.state;
  ctx.fillStyle = "rgba(10,26,42,.92)";
  rr(ctx, PANEL_X, 108, PANEL_W, 576, 14); ctx.fill();
  ctx.strokeStyle = "rgba(140,190,240,.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  const px = PANEL_X + 16;

  // TURN ORDER queue
  text(ctx, "TURN ORDER  (fastest acts first)", px, 136, 15, "#9fc7ee", "left", true);
  const queue = s.queue.map(id => s.units.find(u => u.id === id)).filter(u => u && u.alive);
  queue.slice(0, 10).forEach((u, i) => {
    const cx = px + 21 + i * 41, cy = 172;
    const isActive = s.queue[s.turn] === u.id;
    ctx.fillStyle = isActive ? "#ffd166" : u.side === "warden" ? "#1d4a63" : "#27355c";
    rr(ctx, cx - 19, cy - 24, 38, 48, 8); ctx.fill();
    if (isActive) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.save(); ctx.translate(cx, cy + 2); ctx.scale(0.52, 0.52); ctx.translate(-cx, -(cy + 2));
    drawUnit(ctx, u, cx, cy + 2, t);
    ctx.restore();
    text(ctx, String(u.speed), cx, cy + 21, 11, isActive ? "#5b4300" : "#cfe3f5", "center", true);
    if (i < Math.min(queue.length, 10) - 1) text(ctx, "›", cx + 20.5, cy + 2, 16, "#6f8fab", "center", true);
  });

  // active / inspected unit card
  const active = activeUnit(s);
  const shown = G.inspect && G.inspect.alive ? G.inspect : active;
  let y = 238;
  if (shown) {
    ctx.fillStyle = shown.side === "warden" ? "rgba(255,209,102,.14)" : "rgba(127,178,255,.14)";
    rr(ctx, px, y - 24, PANEL_W - 32, 104, 10); ctx.fill();
    ctx.save(); ctx.translate(px + 34, y + 30); ctx.scale(0.85, 0.85); ctx.translate(-(px + 34), -(y + 30));
    drawUnit(ctx, shown, px + 34, y + 30, t);
    ctx.restore();
    text(ctx, shown.name, px + 72, y + 2, 20, "#ffffff", "left", true);
    text(ctx, shown.role + (active && shown.id === active.id ? "  ·  ACTING NOW" : ""), px + 72, y + 24, 14.5, "#cfe3f5");
    text(ctx, `HP ${shown.hp}/${shown.maxHp}  Move ${shown.move}  Rng ${shown.range[0]}-${shown.range[1]}  Dmg ${shown.dmg}  Spd ${shown.speed}`,
      px + 72, y + 47, 15, "#ffe9a8", "left", true);
    const terr = terrainAt(s, shown.x, shown.y).name;
    text(ctx, `Standing on: ${terr}${shown.pinned ? "  ·  PINNED" : ""}`, px + 72, y + 69, 13.5, "#9fc7ee");
    y += 96;
  }

  // forecast / hint box
  ctx.fillStyle = "rgba(255,70,60,.13)";
  rr(ctx, px, y - 6, PANEL_W - 32, 104, 10); ctx.fill();
  const target = G.forecastTarget;
  if (active && target && target.alive) {
    const f = forecast(s, active, target);
    text(ctx, `FORECAST: ${active.name.split(" ")[0]} → ${target.name}`, px + 12, y + 20, 16, "#ffb3ab", "left", true);
    text(ctx, `${f.hit}% to hit · ${f.dmg} damage${f.lethal ? " · LETHAL" : ""} · target HP ${target.hp}`, px + 12, y + 46, 19, "#ffffff", "left", true);
    text(ctx, f.notes.length ? f.notes.join("  ·  ") : "no modifiers — clean shot", px + 12, y + 72, 14.5, "#ffd9d4");
    text(ctx, "Click the red-outlined shade to strike.", px + 12, y + 92, 13.5, "#c9d9ea");
  } else if (active && active.side === "shade") {
    text(ctx, `${active.name} is moving…`, px + 12, y + 24, 18, "#a9c6ee", "left", true);
    wrap(ctx, "Shades hunt the weakest warden and shun the beam. Cover and high rock are your friends.", px + 12, y + 50, PANEL_W - 56, 14.5);
  } else if (active) {
    text(ctx, G.mode === "ability" ? "Choose an ability target (click a unit)" : "Your move, Warden", px + 12, y + 24, 18, "#ffe9a8", "left", true);
    wrap(ctx, active.moved
      ? "Moved. Strike a red-outlined shade, use the ability, or End Turn (Space)."
      : "Blue tiles = move range. Red outlines = attack range. Hover a shade for the damage forecast. Arrows + Enter also work.",
      px + 12, y + 50, PANEL_W - 56, 14.5);
  }

  // buttons
  const canAct = G.screen === "battle" && active && active.side === "warden" && !G.busy;
  const ab = active && active.ability;
  button(ctx, BUTTONS.ability,
    ab ? `★ ${ab.name}` : "★ Ability",
    ab ? (active.cd > 0 ? `ready in ${active.cd} round(s)` : ab.text) : "",
    "#7a4d00", !!(canAct && ab && active.cd === 0 && !active.acted));
  button(ctx, BUTTONS.endTurn, "End Turn ⏎", "Space — next in queue", "#14532d", !!canAct);
  button(ctx, BUTTONS.help, "Help (H)", "", "#274b63");
  button(ctx, BUTTONS.pause, "Pause (P)", "", "#274b63");
  button(ctx, BUTTONS.mute, G.muted ? "Sound: off" : "Sound: on", "", "#274b63");

  // combat log
  let ly = 606;
  text(ctx, "LOG", px, ly, 13, "#9fc7ee", "left", true); ly += 20;
  for (const line of s.log.slice(-3)) ly = wrap(ctx, "• " + line, px, ly, PANEL_W - 32, 13.5, "#c9d9ea", 17);
}

export function drawTitle(ctx, G, t) {
  ctx.fillStyle = "rgba(5,16,28,.87)"; ctx.fillRect(0, 0, W, H);
  text(ctx, "SALTLINE WARDENS", W / 2, 150, 72, "#ffd166", "center", true);
  text(ctx, "Hold the lighthouse causeway against the tide-shades.", W / 2, 196, 24, "#eaf2fb", "center");
  const lines = [
    "Turn-based tactics on a 12×9 grid · 4 wardens, 4 jobs · 2 maps that end",
    "Initiative queue: fastest acts first — plan around the turn order",
    "The lighthouse beam swings 45° every round: wardens inside hit harder,",
    "shades caught in it are exposed (+15% / +2) and dazzled when they strike",
    "Cover rubble, high rock and shallows change every forecast — misses explain why",
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 252 + i * 34, 20, "#cfe3f5", "center"));
  button(ctx, BUTTONS.start, "▶  START — MAP 1", "Enter · click a blue tile to move, a red shade to strike", "#14532d");
  text(ctx, "Mouse + keyboard · H help · P pause · M mute · abilities on button or key 1", W / 2, 632, 16, "#9fc7ee", "center");
}

export function drawHelp(ctx) {
  ctx.fillStyle = "rgba(5,16,28,.88)"; ctx.fillRect(0, 0, W, H);
  text(ctx, "HOW TO PLAY", W / 2, 92, 44, "#ffd166", "center", true);
  const rows = [
    ["Goal", "Map 1: defeat all 6 shades. Map 2: hold the beacon ring 2 full rounds, or defeat all 7. Lose every warden and the light goes out."],
    ["Turn order", "Units act one at a time by Speed (queue, top right). Pip the gull-scout (9) first, the Brine Brute (3) last."],
    ["Move & strike", "Blue tiles = move range (terrain costs: shallows/rubble 2, rock/water blocked). Red outlines = attack range. Hover a shade: forecast shows hit %, damage and every modifier."],
    ["The beam", "The lighthouse beam swings 45° clockwise each round. Warden in beam: +10% hit, +2 dmg. Shade in beam: attackers get +15%/+2 against it, and its own strikes are -15%."],
    ["Terrain", "Reef rubble = cover (-20% to be hit). High rock = +10% hit shooting out. Shallows slow you."],
    ["Abilities (key 1)", "Keeper Bell Slam (adjacent AoE) · Harpooner Pin (range 2-4, no move) · Lenswright Mend/Flare · Gull Dash (+4 move). Cooldowns tick each round."],
    ["Keys", "Click / arrows + Enter to move & strike · Space end turn · 1 ability · H help · P pause · M mute · R restart map"],
  ];
  let y = 150;
  for (const [k, v] of rows) {
    text(ctx, k, 170, y, 19, "#ffd166", "left", true);
    y = wrap(ctx, v, 420, y, 700, 17, "#eaf2fb", 23) + 14;
  }
  text(ctx, "Press H or click anywhere to return", W / 2, 676, 17, "#9fc7ee", "center");
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(5,16,28,.78)"; ctx.fillRect(0, 0, W, H);
  text(ctx, "PAUSED", W / 2, 320, 64, "#ffd166", "center", true);
  text(ctx, "The tide waits. Press P or click to resume.", W / 2, 372, 22, "#eaf2fb", "center");
}

export function drawOver(ctx, G) {
  const s = G.state, won = s.over === "won";
  ctx.fillStyle = won ? "rgba(8,32,20,.9)" : "rgba(34,10,14,.9)";
  ctx.fillRect(0, 0, W, H);
  text(ctx, won ? "☀ THE LIGHT HOLDS" : "🌊 THE TIDE TAKES THE ROCK", W / 2, 190, 56, won ? "#ffd166" : "#ff9d94", "center", true);
  const survivors = s.units.filter(u => u.alive && u.side === "warden");
  const lines = won
    ? [`${s.map.title} cleared in ${s.round} rounds · ${s.kills} shades swept away`,
       `Survivors: ${survivors.map(u => `${u.name.split(" ")[0]} (${u.hp} HP)`).join(" · ") || "none"}`,
       `Map score ${s.score}  ·  Campaign score ${G.totalScore + s.score}`]
    : [`The wardens fell on ${s.map.title} in round ${s.round}.`,
       `${s.kills} shades were swept away before the dark.`,
       `Score ${G.totalScore + s.score} — use cover, ride the beam, pin the brute.`];
  lines.forEach((l, i) => text(ctx, l, W / 2, 258 + i * 40, 23, "#eaf2fb", "center"));
  const label = won && G.mapIndex === 0 ? "▶  NEXT — MAP 2: LAMP ROCK" : won ? "▶  PLAY AGAIN (MAP 1)" : "↻  TRY THE MAP AGAIN";
  button(ctx, BUTTONS.next, label, "Enter", won ? "#14532d" : "#7a2b20");
}
