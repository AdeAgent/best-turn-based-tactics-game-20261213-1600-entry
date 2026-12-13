// Canvas-drawn unit art: every class reads by silhouette alone —
// keeper with lamp-mace, harpooner with long spear, lenswright with a
// glass disc, gull-scout under a white gull; shades are hooded tide-figures.
export function drawUnit(ctx, u, cx, cy, t, opts = {}) {
  const bob = Math.sin(t / 420 + u.id * 1.7) * 1.6;
  const y = cy + bob;
  ctx.save();
  ctx.translate(cx, y);
  if (opts.ghost) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = "rgba(4,12,24,.45)";
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === "warden" ? "#ffd166" : "#7fb2ff";
  ctx.lineWidth = opts.active ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(0, 24, 19, 7, 0, 0, Math.PI * 2); ctx.stroke();
  const c = u.color, d = u.dark;
  if (u.side === "shade") drawShade(ctx, u, c, d, t);
  else drawWarden(ctx, u, c, d, t);
  ctx.restore();
}

function cloak(ctx, c, d, w = 15, h = 34) {
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.moveTo(-w, 24); ctx.quadraticCurveTo(-w - 3, -h + 12, 0, -h);
  ctx.quadraticCurveTo(w + 3, -h + 12, w, 24);
  ctx.quadraticCurveTo(0, 17, -w, 24); ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-w + 5, 22); ctx.quadraticCurveTo(-w + 3, -4, 0, -h + 7);
  ctx.quadraticCurveTo(w - 3, -4, w - 5, 22);
  ctx.quadraticCurveTo(0, 15, -w + 5, 22); ctx.fill();
}
function face(ctx, skin = "#f2c99a") {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -22, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#26303c";
  ctx.fillRect(-4.5, -24, 2.4, 2.4); ctx.fillRect(2.2, -24, 2.4, 2.4);
}

function drawWarden(ctx, u, c, d, t) {
  if (u.kind === "keeper") {
    cloak(ctx, c, d, 17, 36); face(ctx);
    ctx.fillStyle = "#5b3a1a"; ctx.fillRect(-9, -33, 18, 5); // keeper's cap
    ctx.strokeStyle = "#3a2a16"; ctx.lineWidth = 4;          // lamp-mace
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(24, -14); ctx.stroke();
    const glow = 0.75 + Math.sin(t / 180) * 0.25;
    ctx.fillStyle = `rgba(255,214,110,${glow})`;
    ctx.beginPath(); ctx.arc(26, -19, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#8a6a2a"; ctx.lineWidth = 2; ctx.strokeRect(20, -27, 12, 15);
  } else if (u.kind === "harpoon") {
    cloak(ctx, c, d, 13, 34); face(ctx, "#c98d5f");
    ctx.strokeStyle = "#d9e6e2"; ctx.lineWidth = 3.5;        // long harpoon, diagonal
    ctx.beginPath(); ctx.moveTo(-20, 20); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = "#e8f4f1";
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.lineTo(17, -25); ctx.lineTo(23, -18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#9ad1c8"; ctx.lineWidth = 2;          // rope coil
    ctx.beginPath(); ctx.arc(-13, 6, 6, 0, Math.PI * 2); ctx.stroke();
  } else if (u.kind === "lens") {
    cloak(ctx, c, d, 14, 35); face(ctx, "#8a5a3b");
    ctx.fillStyle = "#fff3b0";                                // lens disc held high
    ctx.beginPath(); ctx.arc(17, -24, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = "rgba(255,243,176,.8)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, -30); ctx.lineTo(34, -38); ctx.moveTo(27, -20); ctx.lineTo(38, -20); ctx.stroke();
    ctx.strokeStyle = "#6b5310"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(16, -14); ctx.stroke();
  } else { // gull scout
    cloak(ctx, c, d, 12, 32); face(ctx, "#f2c99a");
    const flap = Math.sin(t / 160 + u.id) * 6;                // the gull, wings up
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(2, -38, 10, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(-24, -52 - flap, -30, -38 - flap);
    ctx.quadraticCurveTo(-16, -36, -4, -34); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -40); ctx.quadraticCurveTo(26, -54 - flap, 32, -40 - flap);
    ctx.quadraticCurveTo(18, -36, 8, -34); ctx.fill();
    ctx.fillStyle = "#ffb347";
    ctx.beginPath(); ctx.moveTo(11, -40); ctx.lineTo(19, -37); ctx.lineTo(11, -35); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#c7d2dc"; ctx.lineWidth = 3;           // short knife
    ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(22, -2); ctx.stroke();
  }
}

function drawShade(ctx, u, c, d, t) {
  const sway = Math.sin(t / 500 + u.id * 2.3) * 2;
  ctx.translate(sway, 0);
  if (u.kind === "brute") {
    cloak(ctx, c, d, 21, 40);
    ctx.fillStyle = "#a9c6ee"; ctx.beginPath(); ctx.arc(0, -26, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0d1830"; ctx.fillRect(-5, -28, 3, 3); ctx.fillRect(2.5, -28, 3, 3);
    ctx.strokeStyle = "#22365e"; ctx.lineWidth = 7;           // anchor arm
    ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(28, 16); ctx.stroke();
    ctx.strokeStyle = "#8fb0dd"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(28, 8); ctx.lineTo(28, 24); ctx.moveTo(19, 18); ctx.quadraticCurveTo(28, 27, 37, 18); ctx.stroke();
  } else if (u.kind === "archer") {
    cloak(ctx, c, d, 13, 35);
    ctx.fillStyle = "#cfe2ff"; ctx.beginPath(); ctx.arc(0, -23, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0d1830"; ctx.fillRect(-4, -25, 2.4, 2.4); ctx.fillRect(2, -25, 2.4, 2.4);
    ctx.strokeStyle = "#dbeafe"; ctx.lineWidth = 3.5;         // mist bow
    ctx.beginPath(); ctx.arc(16, -6, 17, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = "rgba(219,234,254,.65)"; ctx.lineWidth = 1.6;
    const bx = 16 + Math.cos(1.2) * 17, by = Math.sin(1.2) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -6 - by); ctx.lineTo(bx, -6 + by); ctx.stroke();
  } else if (u.kind === "hound") {
    ctx.fillStyle = d;                                        // four-legged, low
    ctx.beginPath(); ctx.ellipse(0, 8, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(-2, 4, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -2, 9, 0, Math.PI * 2); ctx.fill();   // head
    ctx.beginPath(); ctx.moveTo(24, -4); ctx.lineTo(34, 0); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill(); // snout
    ctx.beginPath(); ctx.moveTo(14, -9); ctx.lineTo(17, -19); ctx.lineTo(21, -9); ctx.closePath(); ctx.fill(); // ear
    ctx.fillStyle = "#bfe3ff"; ctx.beginPath(); ctx.arc(22, -4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = d; ctx.lineWidth = 5;
    for (const lx of [-14, -5, 8, 16]) { ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx - 2, 25); ctx.stroke(); }
    ctx.strokeStyle = c; ctx.lineWidth = 4;                   // tail
    ctx.beginPath(); ctx.moveTo(-21, 4); ctx.quadraticCurveTo(-30, -4, -27, -13); ctx.stroke();
  } else { // tide shade
    cloak(ctx, c, d, 15, 37);
    ctx.fillStyle = "#d7e7ff"; ctx.beginPath(); ctx.arc(0, -24, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0d1830";
    ctx.beginPath(); ctx.arc(-3.4, -25, 1.9, 0, Math.PI * 2); ctx.arc(3.4, -25, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#a9c6ee"; ctx.lineWidth = 4;           // claw arms
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, 12); ctx.moveTo(12, 0); ctx.lineTo(22, 12); ctx.stroke();
    ctx.strokeStyle = "#d7e7ff"; ctx.lineWidth = 2;
    for (const sx of [-1, 1]) for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(sx * 22, 12); ctx.lineTo(sx * 22 + i * 4, 19); ctx.stroke();
    }
  }
  // dripping tide hem
  ctx.fillStyle = "rgba(127,178,255,.55)";
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 7, 26 + ((u.id + i) % 3), 2, 0, Math.PI * 2); ctx.fill(); }
}
