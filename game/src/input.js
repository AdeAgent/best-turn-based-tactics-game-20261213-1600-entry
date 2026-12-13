// Mouse + keyboard input: hover forecast, click to move/strike, arrows+Enter,
// Space end turn, 1 ability, H help, P pause, M mute, R restart.
import { BX, BY, TILE, COLS, ROWS } from "./config.js";
import { BUTTONS } from "./hud.js";

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export function attachInput(canvas, G, handlers) {
  function pos(ev) {
    const rect = canvas.getBoundingClientRect();
    return { x: (ev.clientX - rect.left) * (canvas.width / rect.width),
             y: (ev.clientY - rect.top) * (canvas.height / rect.height) };
  }
  function tileAt(p) {
    const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  }
  canvas.addEventListener("mousemove", ev => {
    const tile = tileAt(pos(ev));
    if (tile) handlers.hover(tile);
  });
  canvas.addEventListener("click", ev => {
    const p = pos(ev);
    if (G.screen === "title") { if (inRect(p, BUTTONS.start)) handlers.start(); return; }
    if (G.screen === "over") { if (inRect(p, BUTTONS.next)) handlers.next(); return; }
    if (G.screen === "help") { handlers.help(); return; }
    if (G.screen === "pause") { handlers.pause(); return; }
    if (inRect(p, BUTTONS.ability)) return handlers.ability();
    if (inRect(p, BUTTONS.endTurn)) return handlers.endTurn();
    if (inRect(p, BUTTONS.help)) return handlers.help();
    if (inRect(p, BUTTONS.pause)) return handlers.pause();
    if (inRect(p, BUTTONS.mute)) return handlers.mute();
    const tile = tileAt(p);
    if (tile) handlers.clickTile(tile.x, tile.y);
  });
  window.addEventListener("keydown", ev => {
    const k = ev.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) ev.preventDefault();
    if (k === "h") return handlers.help();
    if (k === "p" || k === "escape") return handlers.pause();
    if (k === "m") return handlers.mute();
    if (G.screen === "title" && (k === "enter" || k === " ")) return handlers.start();
    if (G.screen === "over" && (k === "enter" || k === " ")) return handlers.next();
    if (G.screen !== "battle") return;
    if (k === "r") return handlers.restart();
    if (k === " " || k === "e") return handlers.endTurn();
    if (k === "1") return handlers.ability();
    const cur = G.hover || { x: 0, y: 0 };
    const next = { ...cur };
    if (k === "arrowleft" || k === "a") next.x--;
    else if (k === "arrowright" || k === "d") next.x++;
    else if (k === "arrowup" || k === "w") next.y--;
    else if (k === "arrowdown" || k === "s") next.y++;
    else if (k === "enter") return handlers.clickTile(cur.x, cur.y);
    else return;
    next.x = Math.max(0, Math.min(COLS - 1, next.x));
    next.y = Math.max(0, Math.min(ROWS - 1, next.y));
    handlers.hover(next);
  });
}
