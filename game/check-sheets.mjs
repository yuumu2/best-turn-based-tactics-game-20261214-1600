import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { censusFromData } from "./src/config.js";
import { ABILITIES, CLASSES, LOADOUT } from "./src/data/classes.js";
import { BOSS, ENEMIES } from "./src/data/enemies.js";
import { MAPS } from "./src/data/maps.js";
import { distance, isPassable, tileAt, tileKey } from "./src/engine/grid.js";
import { planIntents } from "./src/engine/ai.js";
import { battleOverlays, drawBriefing } from "./src/sheets.js";
import { renderFrame } from "./src/render/board.js";
import { drawForecast, drawFooter, drawInspector, drawRail } from "./src/render/hud.js";
import { drawDebrief } from "./src/render/debrief.js";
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
const ironward = first.state.units.find(unit => unit.id === first.targetId);
const pyre = first.state.units.find(unit => unit.archetype === "censer-pyre");
const acolyte = first.state.units.find(unit => unit.archetype === "chime-acolyte");
assert.deepEqual([ironward.id, beatOf(first.state, ironward), ironward.hp], ["ironward-1", 5, 22]);
assert.deepEqual([pyre.team, beatOf(first.state, pyre), pyre.hp], ["enemy", 7, 16]);
assert.deepEqual([acolyte.team, beatOf(first.state, acolyte), acolyte.hp], ["enemy", 9, 15]);
assert.equal(first.state.track[8], null);
assert.ok(first.state.units.every(unit => unit.hp === unit.maxHp));
assert.equal(first.state.damageEvents.length, 0);
assert.equal(first.state.ledger.railEvents, 0);
assert.deepEqual(first.state.track.slice(1).map(token => token?.unitIds[0] ?? null),
  ["tick-hound-1", "arbalest", null, "halberdier", "ironward-1", "horologist", "censer-pyre-1",
    null, "chime-acolyte-1", "ironward-2", "crossbow-sexton-1", "vanguard"]);
assert.deepEqual(first.forecast.events.map(event => [event.targetId, event.bucket, event.amount]), [
  [ironward.id, "Direct", 10], [ironward.id, "Crash", 6], [pyre.id, "Crash", 6], [pyre.id, "Echo", 4],
]);
assert.deepEqual(first.railEvents.map(event => event.kind), ["SHUNT", "CRASH", "ECHO"]);
assert.equal(first.railEvents[1].unitId, pyre.id);
assert.equal(tileAt(first.state.grid, first.state.units.find(unit => unit.id === "arbalest")).type, "terrace");
assert.ok(tileAt(first.state.grid, ironward).elevation <= 1);
console.log(first.forecast.text);
assert.equal(first.state.units.filter(unit => unit.team === "ally" && unit.hp > 0).length, 4);
assert.equal(first.forecast.text, "10 BASE + 3 HIGH - 3 ARM = 10 DIRECT (22 -> 12 HP) | SHUNT B5 -> B7 CRASH | +6 CRASH = 16 TOTAL DMG (22 -> 6 HP) | ECHO B8 CENSER-PYRE -4 TRUE (10 -> 6 HP)");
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
for (const view of [first, second, third]) {
  const { state } = view;
  const origins = state.intents.map(intent => tileKey(intent.origin));
  assert.equal(new Set(origins).size, origins.length);
  assert.equal(new Set(state.units.map(tileKey)).size, state.units.length);
  for (const unit of state.units) {
    const tile = tileAt(state.grid, unit);
    assert.ok(isPassable(tile) && tile.type !== "chimePad", unit.id + " needs an open tile");
  }
}
assert.equal(new Set([first, second, third].map(view => view.state.grid.map(tile => tile.elevation).join(""))).size, 3);
assert.ok(tileAt(second.state.grid, bombardier).elevation > tileAt(second.state.grid, hound).elevation);
assert.deepEqual(second.boardBadges.map(badge => badge.kind), ["Direct", "Intercept"]);
const supportTest = structuredClone(first.state);
assert.ok(supportTest.intents.some(intent => intent.name === "Hasten"));
supportTest.units.find(unit => unit.id === ironward.id).hp--;
const mend = planIntents(supportTest).find(intent => intent.name === "Mend Bell");
assert.equal(mend?.targetId, ironward.id);
supportTest.intents = [mend];
assert.deepEqual(battleOverlays(supportTest, supportTest.units[0], first.ability).danger, []);
assert.equal(third.state.map.id, 18);
assert.equal(third.phase, "BRIEFING");
assert.deepEqual([2, 8].map(beat => third.state.track[beat].unitIds[0]), ["vesper-1", "vesper-1"]);
assert.equal(third.state.units.filter(unit => unit.archetype === "bell-breaker").length, 2);
assert.equal(third.state.map, MAPS.find(map => map.id === 18));
assert.equal(third.state.grid.filter(tile => tile.type === "chimePad").length, 2);
console.log("Sheets 1–3 verified: exact Echo forecast, Ally Intercept and Rail Charge, and Vesper at B2/B8.");

const fourth = buildSheet4();
assert.deepEqual(first.state.units.filter(unit => unit.team === "ally").map(unit => unit.id),
  fourth.state.units.filter(unit => unit.team === "ally").map(unit => unit.id));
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

// Exercise the Canvas entry points without writing captures or requiring a browser.
function renderLabels(view) {
  const labels = [];
  const ctx = new Proxy({
    globalAlpha: 1,
    fillText(text, x, y) { labels.push({ text, x, y }); },
    measureText(text) { return { width: String(text).length * 7 }; },
    createRadialGradient() { return { addColorStop() {} }; },
  }, { get: (object, key) => object[key] ?? (() => {}) });
  renderFrame(ctx, view);
  drawRail(ctx, view);
  assert.ok(labels.some(label => label.text.endsWith("12-BEAT RAIL")));
  if (view.boardBadges?.length) {
    const badges = labels.slice(-view.boardBadges.length);
    assert.ok(badges.some(label => label.text === "-10"));
    for (const badge of badges) {
      assert.ok(badge.y - 14 >= 100 && badge.y + 5 <= 628);
      for (const other of badges) {
        if (badge !== other && badge.x === other.x) assert.ok(Math.abs(badge.y - other.y) >= 22);
      }
    }
  }
  if (view.phase === "BRIEFING") drawBriefing(ctx, view);
  else {
    drawInspector(ctx, view);
    const stripStart = labels.length;
    drawForecast(ctx, view);
    if (view.forecast) {
      const strip = labels.slice(stripStart);
      for (const clause of view.forecast.text.split(" | ")) {
        const line = strip.find(label => label.text === clause);
        assert.ok(line && line.y - 13 >= 635 && line.y + 4 <= 684, clause);
      }
    }
  }
  drawFooter(ctx, view);
  if (view.phase === "VICTORY") drawDebrief(ctx, view);
  const footer = labels.filter(label => label.y >= 689);
  assert.equal(footer.length, 1);
  assert.ok(footer[0].text.endsWith(view.hotkeys));
  return labels.map(label => label.text);
}
const [battleLabels, moveLabels, briefingLabels, victoryLabels] = [first, second, third, fourth].map(renderLabels);
assert.equal(battleLabels.filter(text => text === "CRASH +6").length, 2);
assert.ok(battleLabels.includes("ECHO -4") && battleLabels.includes("+4 ECHO"));
assert.ok(moveLabels.includes("INTERCEPT +5"));
assert.equal(briefingLabels.filter(text => text.startsWith("ALT: ")).length, 16);
assert.equal(briefingLabels.filter(text => text.startsWith("✓ ")).length, 17);
assert.equal(briefingLabels.filter(text => text === "BOSS").length, 1 + MAPS.filter(map =>
  map.roster.some(entry => entry.id === BOSS.id)).length);
assert.ok(victoryLabels.includes("Tempo bonus"));
console.log("Terrain, support targeting, reserved origins, rail headers, badge stacks, forecast bounds, briefing markers and single-line footers verified.");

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
