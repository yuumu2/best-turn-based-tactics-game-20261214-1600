import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { censusFromData } from "./src/config.js";
import { ABILITIES, CLASSES, LOADOUT } from "./src/data/classes.js";
import { BOSS, ENEMIES } from "./src/data/enemies.js";
import { MAPS } from "./src/data/maps.js";
import { distance } from "./src/engine/grid.js";
import { createBattleState, medalThresholds, parScoreForMap, reconcileLedger, scoreBattle } from "./src/engine/state.js";
import { beatOf } from "./src/engine/timeline.js";
import { buildSheet1, buildSheet2, buildSheet3, buildSheet4, createBriefing, sheetBuilders } from "./src/sheets.js";

const census = censusFromData();
assert.deepEqual([census.classes, census.abilities, census.enemies, census.bosses, census.maps, census.relics],
  [8, 48, 21, 1, 18, 15]);
const reachable = new Set(Object.values(LOADOUT).flatMap(loadout =>
  [...Object.values(loadout.slots), loadout.passive, ...loadout.variants.map(variant => variant.id)]));
assert.deepEqual(reachable, new Set(ABILITIES.map(ability => ability.id)));
assert.equal(reachable.size, 48);
const map3 = MAPS.find(map => map.id === 3);
const enemyHP = new Map(ENEMIES.map(enemy => [enemy.id, enemy.hp]));
assert.equal(map3.roster.reduce((sum, entry) => sum + entry.count * enemyHP.get(entry.id), 0), 101);
assert.deepEqual(sheetBuilders, [buildSheet1, buildSheet2, buildSheet3, buildSheet4]);
const speeds = new Map([...CLASSES, ...ENEMIES, BOSS].map(unit => [unit.id, unit.spd]));
for (const build of sheetBuilders) {
  const view = build();
  assert.ok(view.hotkeys);
  for (const unit of view.state.units) assert.equal(unit.spd, speeds.get(unit.archetype), unit.id);
}
console.log("Census, all 48 loadout abilities, Map 3 base HP (101), and all four sheet builders verified.");

const first = buildSheet1();
const pyre = first.state.units.find(unit => unit.id === first.targetId);
const acolyte = first.state.units.find(unit => unit.archetype === "chime-acolyte");
assert.deepEqual([pyre.team, beatOf(first.state, pyre), pyre.hp], ["enemy", 5, 16]);
assert.deepEqual([acolyte.team, beatOf(first.state, acolyte), acolyte.hp], ["enemy", 8, 15]);
assert.equal(first.state.track[7], null);
assert.equal(first.state.units.filter(unit => unit.team === "ally" && unit.hp > 0).length, 4);
assert.equal(first.forecast.text, "10 BASE + 3 HIGH - 1 ARM = 12 DMG (16 -> 4 HP) | SHUNT B5 -> B7 SLIDE | ECHO B8 CHIME-ACOLYTE -4 TRUE (15 -> 11 HP) | THREAT: NONE - PYRE BROKEN");
assert.deepEqual(first.state.relics, ["pendulum-boots", "iron-counterweight"]);
assert.deepEqual(first.railEvents.map(event => event.beat), [5, 7, 8]);

const second = buildSheet2();
const bombardier = second.state.units.find(unit => unit.id === second.selectedId);
const hound = second.state.units.find(unit => unit.id === second.targetId);
const chronoblade = second.state.units.find(unit => unit.archetype === "chronoblade");
assert.deepEqual([bombardier.hp, hound.hp, distance(bombardier, hound)], [20, 12, 4]);
assert.deepEqual([beatOf(second.state, hound), beatOf(second.state, chronoblade)], [2, 3]);
assert.deepEqual([second.forecast.base, second.forecast.terms.high, second.forecast.terms.arm],
  [7, 3, 0]);
assert.deepEqual([second.forecast.damage, second.forecast.rail.kind, second.forecast.totalDamage, second.forecast.after],
  [10, "INTERCEPT", 15, 0]);
assert.ok(second.state.intents.some(intent => intent.label === "RAIL CHARGE: SHUNT -2 | REWIND FLOOR B1"));
assert.ok(["move", "range", "danger"].every(kind => second.overlays[kind].length > 0));
const incoming = second.state.intents.filter(intent => intent.dmg > 0);
assert.ok(incoming.length > 0);
for (const intent of incoming) {
  assert.equal(intent.targetId, bombardier.id);
  assert.ok(intent.label.includes("DMG " + intent.net + " NET"));
}

const third = buildSheet3();
assert.equal(third.state.map.id, 18);
assert.equal(third.phase, "BRIEFING");
assert.deepEqual([2, 8].map(beat => third.state.track[beat].unitIds[0]), ["vesper-1", "vesper-1"]);
assert.equal(third.state.units.filter(unit => unit.archetype === "bell-breaker").length, 2);
assert.equal(third.state.map, MAPS.find(map => map.id === 18));
assert.equal(third.state.grid.filter(tile => tile.type === "chimePad").length, 2);
console.log("Sheets 1–3 verified: exact Echo forecast, Ally Intercept and Rail Charge, and Vesper at B2/B8.");

const fourth = buildSheet4();
const { ledger, units, map, round } = fourth.state;
assert.deepEqual(Object.values(ledger.damage), [67, 24, 15, 4, 0, 0, 0, 6]);
assert.equal(ledger.damage.Crash / 12 + ledger.damage.Intercept / 5 + ledger.damage.Echo / 4, ledger.railEvents);
assert.deepEqual([ledger.enemyBaseHP, ledger.enemyHealed, ledger.overkill], [101, 7, 8]);
assert.deepEqual([ledger.squadMaxHP, ledger.grossDamageTaken, ledger.squadHealed], [85, 15, 6]);
assert.deepEqual(reconcileLedger(ledger), { dealt: 116, expected: 116, balanced: true, squadHP: 76 });
const squad = units.filter(unit => unit.team === "ally" && unit.hp > 0);
assert.equal(squad.reduce((sum, ally) => sum + ally.hp, 0), 76);
const score = scoreBattle({ ...ledger, par: map.par, rounds: round, surviving: squad.length });
assert.deepEqual(Object.values(score.components), [360, 300, 120, 300, 300, -75]);
assert.equal(score.total, 1305);
const tiers = medalThresholds(fourth.parScore);
assert.equal(tiers.Platinum, 1305);
assert.equal(tiers["Chrono-S"] - score.total, 145);
assert.equal(parScoreForMap(map3), 1450);
assert.ok(MAPS.every(map => parScoreForMap(map) > 0));
assert.deepEqual(fourth.relicDraft, ["echo-chamber", "brass-escapement", "chime-resonator"]);
console.log("Sheet 4 verified: 116 damage, 76/85 squad HP, Platinum 1,305, and +145 to Chrono-S.");

const briefing = createBriefing();
for (const [i, hero] of CLASSES.entries()) {
  const x = 850 + i % 4 * 101;
  const y = 177 + Math.floor(i / 4) * 92;
  briefing.click({ x, y: y + 63 });
  briefing.click({ x, y: y + 78 });
  const { loadout } = briefing.configuration();
  const state = createBattleState(1, [hero.id], { loadout });
  assert.deepEqual(state.units[0].skills.slice(1).map(skill => skill.id),
    LOADOUT[hero.id].variants.map(variant => variant.id));
  briefing.click({ x, y: y + 63 });
  assert.equal(briefing.configuration().loadout[hero.id][2], undefined);
}
assert.equal(briefing.click({ x: 1000, y: 588 }), true);
console.log("Briefing controls can equip both ALT slots for all eight classes.");

const selftest = spawnSync(process.execPath, [fileURLToPath(new URL("./src/engine/selftest.mjs", import.meta.url))],
  { encoding: "utf8" });
assert.ifError(selftest.error);
assert.equal(selftest.status, 0, selftest.stdout + selftest.stderr);
console.log("Engine selftest passed, including the four Echo edge cases.");
