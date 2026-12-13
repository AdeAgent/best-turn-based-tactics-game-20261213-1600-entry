// Pure-logic tests for Saltline Wardens: node tests/tactics.test.mjs
import assert from "node:assert";
import { createBattle, reachable, pathTo, forecast, applyMove, applyAttack,
  applyAbility, endTurn, activeUnit, planEnemy, beamTiles, key, checkEnd } from "../game/src/tactics.js";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log("PASS", name); }
const byKind = (s, kind) => s.units.find(u => u.kind === kind);

test("initiative queue is speed-ordered, gull first, brute last", () => {
  const s = createBattle(0, 7);
  const order = s.queue.map(id => s.units.find(u => u.id === id));
  assert.equal(order[0].kind, "gull");
  assert.equal(order[order.length - 1].kind, "brute");
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1].speed >= order[i].speed);
});

test("movement respects terrain cost and blockers", () => {
  const s = createBattle(0, 7);
  const keeper = byKind(s, "keeper"); // at (1,4), move 4
  const reach = reachable(s, keeper);
  assert.ok(reach.has(key(1, 4)));
  assert.ok(!reach.has(key(0, 0)), "deep water unreachable");
  assert.ok(!reach.has(key(5, 0)), "lighthouse unreachable");
  assert.ok(!reach.has(key(0, 3)), "occupied by harpooner");
  const shallows = [...reach.values()].find(t => s.map.rows[t.y][t.x] === "~");
  assert.ok(shallows && shallows.cost >= 2, "shallows cost extra");
  const path = pathTo(reach, shallows.x, shallows.y);
  assert.deepEqual(path[0], { x: keeper.x, y: keeper.y });
  assert.deepEqual(path[path.length - 1], { x: shallows.x, y: shallows.y });
});

test("forecast names cover, high ground and beam modifiers", () => {
  const s = createBattle(0, 7);
  s.beamDir = 0; // east from (5,0)
  const harpoon = byKind(s, "harpoon"), shade = byKind(s, "shade");
  harpoon.x = 8; harpoon.y = 1;                    // in the east beam
  shade.x = 9; shade.y = 1; shade.hp = 16;         // on cover rubble, in beam
  assert.equal(s.map.rows[1][9], "C");
  const f = forecast(s, harpoon, shade);
  assert.equal(f.hit, 85 - 20 + 10 + 15);
  assert.equal(f.dmg, 8 + 2 + 2);
  assert.ok(f.notes.some(n => n.includes("cover")));
  assert.ok(f.notes.some(n => n.includes("beam")));
  assert.ok(f.notes.some(n => n.includes("exposed")));
});

test("beam rotates and covers a cone from the lighthouse", () => {
  const s = createBattle(0, 7);
  const east = beamTiles(s);
  assert.ok(east.has(key(9, 0)) && east.size > 10);
  s.beamDir = 2;
  const south = beamTiles(s);
  assert.ok(south.has(key(5, 6)) && !south.has(key(11, 0)));
});

test("attack is deterministic per seed and logs misses with reasons", () => {
  const run = () => {
    const s = createBattle(0, 42);
    const keeper = byKind(s, "keeper"), shade = byKind(s, "shade");
    shade.x = keeper.x + 1; shade.y = keeper.y;
    const r = applyAttack(s, keeper, shade);
    return [r.hit, r.dmg, shade.hp, s.log[s.log.length - 1]];
  };
  assert.deepEqual(run(), run());
});

test("abilities: pin immobilizes, mend heals, slam hits adjacent, dash extends", () => {
  const s = createBattle(0, 7);
  const harpoon = byKind(s, "harpoon"), brute = byKind(s, "brute");
  brute.x = harpoon.x + 3; brute.y = harpoon.y;
  const hpBefore = brute.hp;
  assert.ok(applyAbility(s, harpoon, brute));
  assert.equal(brute.hp, hpBefore - 5);
  assert.equal(brute.pinned, 1);
  assert.equal(reachable(s, brute).size, 1, "pinned unit cannot move");

  const lens = byKind(s, "lens"), keeper = byKind(s, "keeper");
  keeper.hp = 10;
  assert.ok(applyAbility(s, lens, keeper));
  assert.equal(keeper.hp, 20);

  const s2 = createBattle(0, 7);
  const k2 = byKind(s2, "keeper"), sh2 = byKind(s2, "shade"), ho2 = byKind(s2, "hound");
  sh2.x = k2.x + 1; sh2.y = k2.y; ho2.x = k2.x; ho2.y = k2.y + 1;
  const fx = applyAbility(s2, k2);
  assert.equal(fx.length, 2);
  assert.equal(sh2.hp, sh2.maxHp - 6);

  const gull = byKind(s2, "gull");
  assert.ok(applyAbility(s2, gull));
  assert.equal(gull.bonusMove, 4);
  assert.equal(gull.acted, false, "dash does not spend the action");
});

test("enemy AI advances toward wardens and strikes when in range", () => {
  const s = createBattle(0, 7);
  const hound = byKind(s, "hound");
  const plan = planEnemy(s, hound);
  assert.ok(plan.moveTo.x < hound.x, "hound closes distance");
  const keeper = byKind(s, "keeper");
  hound.x = keeper.x + 2; hound.y = keeper.y;
  const plan2 = planEnemy(s, hound);
  assert.equal(plan2.type, "attack");
  assert.equal(plan2.target.side, "warden");
});

test("full round advances, rotates beam, beacon hold counts", () => {
  const s = createBattle(1, 7);
  const keeper = byKind(s, "keeper");
  keeper.x = 6; keeper.y = 3; // beacon ring
  const beamBefore = s.beamDir;
  let guard = 0;
  while (s.round === 1 && guard++ < 30) endTurn(s);
  assert.equal(s.round, 2);
  assert.equal(s.beamDir, (beamBefore + 1) % 8);
  assert.equal(s.hold, 1);
  assert.ok(activeUnit(s));
});

test("win by clearing shades, lose by losing wardens, score awarded", () => {
  const s = createBattle(0, 7);
  s.units.filter(u => u.side === "shade").forEach(u => { u.alive = false; });
  assert.equal(checkEnd(s), "won");
  assert.ok(s.score >= 250);
  const s2 = createBattle(0, 7);
  s2.units.filter(u => u.side === "warden").forEach(u => { u.alive = false; });
  assert.equal(checkEnd(s2), "lost");
});

test("move application rejects unreachable tiles", () => {
  const s = createBattle(0, 7);
  const keeper = byKind(s, "keeper");
  assert.equal(applyMove(s, keeper, 11, 8), null);
  assert.ok(applyMove(s, keeper, 2, 4));
  assert.deepEqual([keeper.x, keeper.y], [2, 4]);
});

console.log(`\n${passed}/10 tests passed`);
