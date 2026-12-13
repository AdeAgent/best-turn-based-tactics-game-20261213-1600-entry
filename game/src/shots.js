// Screenshot staging (?shot=cover|beacon|title|victory&seed=7): real battle
// states, arranged mid-fight so each render proves grid, ranges, turn order.
import { createBattle, reachable } from "./tactics.js";

function place(state, kind, x, y, hp) {
  const u = state.units.find(v => v.kind === kind && v.alive);
  if (u) { u.x = x; u.y = y; u.vx = x; u.vy = y; if (hp) u.hp = hp; }
  return u;
}
function setActive(state, unit) {
  const rest = state.queue.filter(id => id !== unit.id);
  state.queue = [unit.id, ...rest];
  state.turn = 0;
}

export function applyShot(G, shot, seed) {
  if (shot === "title") {
    G.state = createBattle(0, seed); G.screen = "title";
    return;
  }
  if (shot === "beacon") {
    const s = createBattle(1, seed);
    s.round = 4; s.beamDir = 2; s.hold = 1; s.kills = 2; s.score = 200;
    const keeper = place(s, "keeper", 6, 3, 24);       // standing in the beacon ring
    place(s, "harpoon", 4, 4, 18); place(s, "lens", 5, 6, 20); place(s, "gull", 9, 3, 13);
    const brute = place(s, "brute", 6, 4, 19);
    place(s, "shade", 9, 5, 11); place(s, "archer", 10, 2, 14); place(s, "hound", 9, 6, 9);
    s.units.filter(u => u.kind === "hound")[1].alive = false;
    s.units.filter(u => u.kind === "shade")[0].alive = false;
    s.log = ["Beacon held 1/2 rounds.", "Round 4: the beam swings south.",
      "Mara the Keeper hits Brine Brute for 11 (in the beam +10/+2)."];
    setActive(s, keeper);
    G.state = s; G.mapIndex = 1; G.screen = "battle";
    G.hover = { x: brute.x, y: brute.y }; G.forecastTarget = brute; G.inspect = keeper;
    G.reach = reachable(s, keeper);
    return;
  }
  if (shot === "victory") {
    const s = createBattle(1, seed);
    s.round = 6; s.kills = 7; s.score = 1185; s.over = "won"; s.hold = 2;
    place(s, "keeper", 6, 3, 21); place(s, "harpoon", 5, 4, 15);
    place(s, "lens", 6, 5, 20); place(s, "gull", 7, 3, 9);
    s.units.filter(u => u.side === "shade").forEach(u => { u.alive = false; u.hp = 0; });
    s.log = ["Beacon held 2/2 rounds.", "The last shade is swept away by the tide."];
    G.state = s; G.mapIndex = 1; G.totalScore = 940; G.screen = "over";
    return;
  }
  // cover (default): mid-battle on the causeway, harpooner about to strike
  const s = createBattle(0, seed);
  s.round = 3; s.beamDir = 1; s.kills = 1; s.score = 100; // beam south-east
  place(s, "keeper", 6, 2, 26);
  const harpoon = place(s, "harpoon", 5, 4, 19);
  place(s, "lens", 4, 6, 20); place(s, "gull", 8, 3, 14);
  const shade = s.units.filter(u => u.kind === "shade")[0];
  shade.x = 8; shade.y = 4; shade.vx = 8; shade.vy = 4; shade.hp = 13;
  place(s, "brute", 9, 4, 27); place(s, "archer", 10, 2, 14); place(s, "hound", 9, 6, 12);
  s.units.filter(u => u.kind === "shade")[2].alive = false;
  s.log = ["Round 3: the beam swings south-east.",
    "Pip & the Gull hits Tide Shade for 8 (shade exposed +15/+2).",
    "Mist Archer misses Mara the Keeper — rolled 71 vs 65% (cover -20)."];
  setActive(s, harpoon);
  G.state = s; G.mapIndex = 0; G.screen = "battle";
  G.hover = { x: shade.x, y: shade.y }; G.forecastTarget = shade; G.inspect = harpoon;
  G.reach = reachable(s, harpoon);
}
