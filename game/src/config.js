// Saltline Wardens: shared constants and unit class tables.
export const W = 1280, H = 720;
export const COLS = 12, ROWS = 9, TILE = 64;
export const BX = 24, BY = 108;            // board origin on the canvas
export const PANEL_X = 816, PANEL_W = 440;

// Terrain: move cost (Infinity = impassable), cover = hit-chance penalty
// for anyone shooting a unit standing there, high = hit bonus shooting out.
export const TERRAIN = {
  ".": { name: "Causeway stone", cost: 1, cover: 0,  high: false },
  "~": { name: "Shallows (slow)", cost: 2, cover: 0,  high: false },
  "C": { name: "Reef rubble (cover)", cost: 2, cover: 20, high: false },
  "^": { name: "High rock (+10 hit)", cost: 1, cover: 0, high: true },
  "#": { name: "Reef rock", cost: Infinity, cover: 0, high: false },
  "W": { name: "Deep water", cost: Infinity, cover: 0, high: false },
  "B": { name: "Beacon ring", cost: 1, cover: 0, high: false },
  "L": { name: "The lighthouse", cost: Infinity, cover: 0, high: true },
};

// Four wardens, four jobs: wall, ranged pin, healer/flare, fast scout.
export const WARDENS = {
  keeper:   { name: "Mara the Keeper", role: "Keeper · lamp-mace", hp: 30, move: 4, range: [1, 1], dmg: 9,  speed: 5, color: "#ffb347", dark: "#8a4d12",
              ability: { id: "slam", name: "Bell Slam", key: "1", cd: 3, text: "All adjacent shades take 6" } },
  harpoon:  { name: "Ivo the Harpooner", role: "Harpooner · range 2-3", hp: 22, move: 3, range: [2, 3], dmg: 8, speed: 6, color: "#4fd1c5", dark: "#14524c",
              ability: { id: "pin", name: "Pinning Harpoon", key: "1", cd: 3, text: "Rng 2-4 · 5 dmg · pinned" } },
  lens:     { name: "Sella the Lenswright", role: "Lenswright · mend & flare", hp: 20, move: 3, range: [1, 2], dmg: 5, speed: 4, color: "#f6e05e", dark: "#7a6210",
              ability: { id: "mend", name: "Mend / Flare", key: "1", cd: 2, text: "Heal ally 10 or flare 7" } },
  gull:     { name: "Pip & the Gull", role: "Gull-scout · fast", hp: 18, move: 6, range: [1, 1], dmg: 6, speed: 9, color: "#fbb6ce", dark: "#7a2b4a",
              ability: { id: "dash", name: "Gull Dash", key: "1", cd: 2, text: "+4 move, then still act" } },
};

// The tide's force: chaser, brute, mist-archer, fast hound.
export const SHADES = {
  shade:  { name: "Tide Shade", role: "Shade · claw", hp: 16, move: 4, range: [1, 1], dmg: 6, speed: 5, color: "#5b7fb8", dark: "#1d2f52" },
  brute:  { name: "Brine Brute", role: "Brute · anchor arm", hp: 34, move: 3, range: [1, 1], dmg: 11, speed: 3, color: "#4a5d8f", dark: "#141f3d" },
  archer: { name: "Mist Archer", role: "Archer · range 2-3", hp: 14, move: 3, range: [2, 3], dmg: 7, speed: 6, color: "#7f9fd4", dark: "#26395e" },
  hound:  { name: "Drowned Hound", role: "Hound · very fast", hp: 12, move: 6, range: [1, 1], dmg: 5, speed: 8, color: "#3e6b7a", dark: "#12262e" },
};

export const BEAM_DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
export const BEAM_VEC = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
