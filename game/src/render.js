// Board rendering: terrain, rotating lighthouse beam, move/attack overlays,
// units with HP bars, path preview, and floating combat numbers.
import { COLS, ROWS, TILE, BX, BY } from "./config.js";
import { beamTiles, key, activeUnit, attackTargets } from "./tactics.js";
import { drawUnit } from "./art.js";

export const tileCenter = (x, y) => ({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 });

const TILE_COLORS = {
  ".": ["#c9b18a", "#bfa57e"], "~": ["#5e9db8", "#5490aa"], "C": ["#a89a7d", "#9c8e70"],
  "^": ["#8d8577", "#7f7768"], "#": ["#6b6f78", "#5d616a"], "W": ["#1d4e6e", "#1a4664"],
  "B": ["#d8c58f", "#cdb87f"], "L": ["#7a7264", "#6e6759"],
};

export function drawBoard(ctx, G, t) {
  const s = G.state;
  // sea frame
  ctx.fillStyle = "#123a56";
  ctx.fillRect(BX - 10, BY - 10, COLS * TILE + 20, ROWS * TILE + 20);
  const beam = beamTiles(s);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = s.map.rows[y][x];
    const px = BX + x * TILE, py = BY + y * TILE;
    ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
    ctx.fillRect(px, py, TILE, TILE);
    drawTerrainDetail(ctx, ch, px, py, x, y, t);
    if (beam.has(key(x, y))) { // the beam never hides the board: warm wash only
      ctx.fillStyle = "rgba(255,214,100,.48)";
      ctx.fillRect(px, py, TILE, TILE);
    }
  }
  // move range (blue) then attack range (red diamond outline)
  const active = activeUnit(s);
  if (G.screen === "battle" && active && active.side === "warden" && !active.moved && G.reach) {
    for (const tile of G.reach.values()) {
      if (tile.x === active.x && tile.y === active.y) continue;
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = "rgba(30,140,255,.55)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(190,230,255,.95)"; ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = "rgba(220,240,255,.9)";
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (G.screen === "battle" && active && active.side === "warden" && !active.acted) {
    ctx.strokeStyle = "rgba(255,70,60,.55)"; ctx.lineWidth = 2;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - active.x) + Math.abs(y - active.y);
      if (d >= active.range[0] && d <= active.range[1])
        ctx.strokeRect(BX + x * TILE + 4, BY + y * TILE + 4, TILE - 8, TILE - 8);
    }
    for (const foe of attackTargets(s, active)) { // targetable: bold red + reticle
      const c = tileCenter(foe.x, foe.y);
      ctx.strokeStyle = "#ff2d20"; ctx.lineWidth = 3.5;
      ctx.strokeRect(BX + foe.x * TILE + 2, BY + foe.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.beginPath();
      ctx.moveTo(c.x - 22, c.y - 30); ctx.lineTo(c.x - 12, c.y - 30); ctx.lineTo(c.x - 12, c.y - 20);
      ctx.moveTo(c.x + 22, c.y - 30); ctx.lineTo(c.x + 12, c.y - 30); ctx.lineTo(c.x + 12, c.y - 20);
      ctx.stroke();
    }
  }
  // path preview to hovered reachable tile
  if (G.path && G.path.length > 1) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    G.path.forEach((p, i) => { const c = tileCenter(p.x, p.y); i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // grid + coordinates
  ctx.strokeStyle = "rgba(20,30,45,.35)"; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(BX + x * TILE, BY); ctx.lineTo(BX + x * TILE, BY + ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(BX, BY + y * TILE); ctx.lineTo(BX + COLS * TILE, BY + y * TILE); ctx.stroke(); }
  ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
  for (let x = 0; x < COLS; x++) ctx.fillText("ABCDEFGHIJKL"[x], BX + x * TILE + TILE / 2, BY - 14 + 10);
  for (let y = 0; y < ROWS; y++) ctx.fillText(String(y + 1), BX - 14 + 8, BY + y * TILE + TILE / 2 + 4);
  // cursor / hover
  if (G.hover && G.screen === "battle") {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.strokeRect(BX + G.hover.x * TILE + 1.5, BY + G.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  drawLighthouse(ctx, s, t);
  // units, back row first
  const sorted = [...s.units].filter(u => u.alive).sort((a, b) => a.vy - b.vy);
  for (const u of sorted) {
    const c = tileCenter(u.vx, u.vy);
    if (active && u.id === active.id && G.screen === "battle") {
      const pulse = 3 + Math.sin(t / 200) * 2;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
      ctx.strokeRect(BX + u.x * TILE + pulse, BY + u.y * TILE + pulse, TILE - pulse * 2, TILE - pulse * 2);
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px system-ui"; ctx.textAlign = "center";
      ctx.fillText("▼ ACTING", c.x, BY + u.y * TILE - 6);
    }
    drawUnit(ctx, u, c.x, c.y + 4, t, { active: active && u.id === active.id });
    drawHpBar(ctx, u, c.x, BY + u.y * TILE + 3);
    if (u.pinned > 0) {
      ctx.fillStyle = "#ff2d20"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center";
      ctx.fillText("PINNED", c.x, BY + u.y * TILE + TILE - 4);
    }
  }
  // projectiles
  for (const p of G.projectiles) {
    ctx.strokeStyle = p.color; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(p.x - p.dx * 16, p.y - p.dy * 16); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // floating numbers
  ctx.textAlign = "center";
  for (const f of G.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    ctx.font = "bold 26px system-ui";
    ctx.strokeStyle = "rgba(10,20,35,.85)"; ctx.lineWidth = 5;
    ctx.strokeText(f.text, f.x, f.y - f.age / 28);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - f.age / 28);
    ctx.globalAlpha = 1;
  }
}

function drawHpBar(ctx, u, cx, top) {
  const w = 46, h = 8, x = cx - w / 2;
  ctx.fillStyle = "rgba(8,16,28,.8)"; ctx.fillRect(x - 1, top - 1, w + 2, h + 2);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = u.side === "warden" ? (frac > 0.35 ? "#51d88a" : "#ffb347") : "#ff6b5e";
  ctx.fillRect(x, top, w * frac, h);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 9.5px system-ui"; ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(8,16,28,.9)"; ctx.lineWidth = 3;
  ctx.strokeText(`${u.hp}/${u.maxHp}`, cx, top + h - 0.5);
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, top + h - 0.5);
}

function drawTerrainDetail(ctx, ch, px, py, x, y, t) {
  ctx.save(); ctx.translate(px, py);
  const seed = (x * 31 + y * 17) % 7;
  if (ch === "W" || ch === "~") {
    ctx.strokeStyle = ch === "W" ? "rgba(140,200,240,.5)" : "rgba(255,255,255,.55)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      const wy = 18 + i * 26 + Math.sin(t / 600 + x + y + i) * 2;
      ctx.beginPath();
      ctx.moveTo(8, wy); ctx.quadraticCurveTo(20, wy - 6, 32, wy); ctx.quadraticCurveTo(44, wy + 6, 56, wy);
      ctx.stroke();
    }
    if (ch === "~") { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "left"; ctx.fillText("slow", 4, 12); }
  } else if (ch === "C") {
    ctx.fillStyle = "#7d7260";
    for (const [ox, oy, s] of [[12, 42, 16], [32, 48, 20], [44, 36, 13], [24, 30, 11]]) {
      ctx.beginPath(); ctx.moveTo(ox - s / 2, oy); ctx.lineTo(ox, oy - s); ctx.lineTo(ox + s / 2, oy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#3d362a"; ctx.font = "bold 10.5px system-ui"; ctx.textAlign = "left";
    ctx.fillText("COVER", 4, 13);
  } else if (ch === "^") {
    ctx.fillStyle = "#6e6759";
    ctx.beginPath(); ctx.moveTo(4, 56); ctx.lineTo(32, 12); ctx.lineTo(60, 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4f1e6";
    ctx.beginPath(); ctx.moveTo(24, 26); ctx.lineTo(32, 12); ctx.lineTo(40, 26); ctx.lineTo(32, 31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2e2a22"; ctx.font = "bold 10.5px system-ui"; ctx.textAlign = "left";
    ctx.fillText("HIGH", 4, 13);
  } else if (ch === "#") {
    ctx.fillStyle = "#4c5058";
    ctx.beginPath(); ctx.moveTo(6, 58); ctx.lineTo(20, 18); ctx.lineTo(38, 30); ctx.lineTo(50, 10); ctx.lineTo(60, 58); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, 18); ctx.lineTo(30, 44); ctx.moveTo(50, 10); ctx.lineTo(44, 40); ctx.stroke();
  } else if (ch === "B") {
    const pulse = 0.6 + Math.sin(t / 300) * 0.4;
    ctx.strokeStyle = `rgba(255,170,0,${pulse})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(32, 32, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#b97d00"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText("BEACON", 32, 14);
    ctx.fillStyle = "#ffb300"; ctx.beginPath(); ctx.arc(32, 34, 6, 0, Math.PI * 2); ctx.fill();
  } else if (ch === ".") {
    ctx.fillStyle = "rgba(90,70,40,.35)";
    ctx.beginPath(); ctx.arc(12 + seed * 6, 14 + (seed % 3) * 16, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(48 - seed * 4, 50 - (seed % 4) * 9, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLighthouse(ctx, s, t) {
  const c = tileCenter(s.lamp.x, s.lamp.y);
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = "rgba(4,12,24,.4)";
  ctx.beginPath(); ctx.ellipse(0, 27, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  // striped tower
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "#e8e2d4" : "#c0392b";
    const wTop = 11 + i * 2.2, wBot = 13.2 + i * 2.2, y0 = -34 + i * 15;
    ctx.beginPath();
    ctx.moveTo(-wTop, y0); ctx.lineTo(wTop, y0); ctx.lineTo(wBot, y0 + 15); ctx.lineTo(-wBot, y0 + 15);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#2c3e50"; ctx.fillRect(-13, -44, 26, 11);       // lamp room
  const glow = 0.8 + Math.sin(t / 220) * 0.2;
  ctx.fillStyle = `rgba(255,226,130,${glow})`;
  ctx.beginPath(); ctx.arc(0, -38, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1a2733";
  ctx.beginPath(); ctx.moveTo(-15, -44); ctx.lineTo(0, -56); ctx.lineTo(15, -44); ctx.closePath(); ctx.fill();
  ctx.restore();
}
