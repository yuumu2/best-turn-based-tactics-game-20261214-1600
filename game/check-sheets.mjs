import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { censusFromData } from "./src/config.js";
import { ABILITIES, LOADOUT } from "./src/data/classes.js";
import { ENEMIES } from "./src/data/enemies.js";
import { MAPS } from "./src/data/maps.js";
import { distance } from "./src/engine/grid.js";
import { medalThresholds, reconcileLedger, scoreBattle } from "./src/engine/state.js";
import { beatOf } from "./src/engine/timeline.js";
import { buildSheet1, buildSheet2, buildSheet3, buildSheet4, sheetBuilders } from "./src/sheets.js";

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
console.log("Census, all 48 loadout abilities, Map 3 base HP (101), and all four sheet builders verified.");

const first = buildSheet1();
const pyre = first.state.units.find(unit => unit.id === first.targetId);
const acolyte = first.state.units.find(unit => unit.archetype === "chime-acolyte");
assert.deepEqual([pyre.team, beatOf(first.state, pyre), pyre.hp], ["enemy", 5, 16]);
assert.deepEqual([acolyte.team, beatOf(first.state, acolyte), acolyte.hp], ["enemy", 8, 15]);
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

const third = buildSheet3();
assert.equal(third.state.map.id, 18);
assert.equal(third.phase, "BRIEFING");
assert.deepEqual([2, 8].map(beat => third.state.track[beat].unitIds[0]), ["vesper-1", "vesper-1"]);
assert.equal(third.state.units.filter(unit => unit.archetype === "bell-breaker").length, 2);
console.log("Sheets 1–3 verified: exact Echo forecast, Ally Intercept and Rail Charge, and Vesper at B2/B8.");

const fourth = buildSheet4();
const { ledger, units, map, round } = fourth.state;
assert.deepEqual(Object.values(ledger.damage), [51, 36, 15, 8, 0, 0, 0, 6]);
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
assert.deepEqual(fourth.relicDraft, ["echo-chamber", "brass-escapement", "chime-resonator"]);
console.log("Sheet 4 verified: 116 damage, 76/85 squad HP, Platinum 1,305, and +145 to Chrono-S.");

const selftest = spawnSync(process.execPath, [fileURLToPath(new URL("./src/engine/selftest.mjs", import.meta.url))],
  { encoding: "utf8" });
assert.ifError(selftest.error);
assert.equal(selftest.status, 0, selftest.stdout + selftest.stderr);
console.log("Engine selftest passed, including the four Echo edge cases.");
