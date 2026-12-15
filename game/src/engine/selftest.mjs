import assert from "node:assert/strict";
import { ABILITIES } from "../data/classes.js";
import { MAPS } from "../data/maps.js";
import { attackMath, executeAttack, executeUtility } from "./combat.js";
import { intentLabel } from "./ai.js";
import { createGrid, knockback, reachable, tileKey } from "./grid.js";
import { applyDamage, applyStatus, createBattleState, heal, medalThresholds, moveUnit, reconcileLedger, scoreBattle } from "./state.js";
import { bellQuake, beatOf, placeAnchor, shunt, slotRound } from "./timeline.js";
import { buildSheet1 } from "../sheets.js";

const find = (state, id) => state.units.find(unit => unit.archetype === id);
const battle = () => createBattleState(3, ["arbalest", "vanguard", "horologist"]);

function sheetOne() {
  const { state, forecast: result } = buildSheet1();
  assert.equal(state.ledger.enemyBaseHP, 101);
  const arbalest = find(state, "arbalest");
  const pyre = find(state, "censer-pyre");
  const acolyte = find(state, "chime-acolyte");
  assert.equal(arbalest.team, "ally");
  assert.equal(pyre.team, "enemy");
  assert.equal(acolyte.team, "enemy");
  // If the target token is on the SAME team as the shunted unit, it takes +4 TRUE damage (Echo bucket in the ledger).
  assert.equal(state.beat, 4);
  assert.deepEqual(state.track, slotRound(state.units));
  assert.equal(state.track[5].unitIds[0], "crossbow-sexton-1");
  assert.equal(state.track[3].unitIds[0], acolyte.id);
  assert.equal(state.track[7].unitIds[0], pyre.id);
  assert.equal(result.damage, 13);
  assert.equal(result.totalDamage, 19);
  assert.equal(result.after, 0);
  assert.equal(result.rail.echo, null);
  assert.equal(pyre.hp, 16);
  assert.equal(acolyte.hp, 15);
  assert.equal(result.text, "10 BASE + 3 HIGH - 0 ARM = 13 DIRECT (14 -> 1 HP) | SHUNT B5 -> B7 CRASH | +6 CRASH = 19 TOTAL DMG (14 -> 0 HP) | ECHO: NONE | THREAT: NONE - SEXTON BROKEN");
  return result.text;
}

function echoFixture({ right = true, opposingTeam = false, lethal = false } = {}) {
  const state = battle();
  const mover = find(state, "censer-pyre");
  const previous = find(state, "ironward");
  const next = find(state, opposingTeam ? "arbalest" : "chime-acolyte");
  const blocker = find(state, "vanguard");
  state.track.fill(null);
  place(state, mover, 3);
  place(state, previous, 4);
  if (right) place(state, next, 6);
  if (lethal) {
    mover.hp = 6;
    place(state, blocker, 5);
  }
  return { state, mover, previous, next };
}

function place(state, unit, beat) {
  state.track[beat] = { team: unit.team, unitIds: [unit.id], homeBeat: null };
}

function echoChecks() {
  const priority = echoFixture();
  assert.equal(shunt(priority.state, priority.mover, 2).echo.beat, 6);
  assert.equal(priority.next.hp, 11);
  assert.equal(priority.previous.hp, 22);
  assert.equal(priority.state.ledger.damage.Echo, 4);
  const fallback = echoFixture({ right: false });
  assert.equal(shunt(fallback.state, fallback.mover, 2).echo.beat, 4);
  assert.equal(fallback.previous.hp, 18);
  const lethal = echoFixture({ right: false, lethal: true });
  const impact = shunt(lethal.state, lethal.mover, 2, { actorTeam: "enemy" });
  assert.equal(impact.kind, "CRASH");
  assert.equal(impact.echo, null);
  assert.equal(lethal.mover.hp, 0);
  assert.equal(lethal.previous.hp, 22);
  assert.equal(lethal.state.ledger.damage.Echo, 0);
  const opposing = echoFixture({ opposingTeam: true });
  assert.equal(shunt(opposing.state, opposing.mover, 2).echo.damage, 0);
  assert.equal(opposing.next.hp, 18);
  assert.equal(opposing.next.statuses.Jammed, 1);
}

function victoryChecks() {
  const { ledger } = battle();
  Object.assign(ledger.damage, { Direct: 67, Crash: 24, Intercept: 15, Echo: 4, Brazier: 6 });
  Object.assign(ledger, { enemyHealed: 7, overkill: 8, squadMaxHP: 85, grossDamageTaken: 15, squadHealed: 6 });
  assert.deepEqual(reconcileLedger(ledger), { dealt: 116, expected: 116, balanced: true, squadHP: 76 });
  const score = scoreBattle({ defeated: 6, railEvents: 6, intentsBroken: 3, par: 5, rounds: 4, surviving: 4, grossDamageTaken: 15 });
  assert.deepEqual(Object.values(score.components), [360, 300, 120, 300, 300, -75]);
  assert.equal(score.total, 1305);
  assert.equal(medalThresholds(1450).Platinum, score.total);
  assert.equal(medalThresholds(1450)["Chrono-S"] - score.total, 145);
}

function landingChecks() {
  const crash = echoFixture({ right: false });
  const collision = shunt(crash.state, crash.mover, 1, { actorTeam: "ally" });
  assert.equal(collision.kind, "CRASH");
  assert.deepEqual(crash.state.damageEvents.filter(event => event.bucket === "Crash")
    .map(event => [event.targetId, event.amount]), [[crash.mover.id, 6], [crash.previous.id, 6]]);
  assert.equal(crash.previous.statuses.Staggered, 1);
  assert.equal(beatOf(crash.state, crash.previous), 5);

  const { state, mover, previous, next } = echoFixture({ right: false });
  const arbalest = find(state, "arbalest");
  place(state, arbalest, 5);
  place(state, next, 7);
  const bounced = shunt(state, mover, 2);
  assert.equal(bounced.kind, "INTERCEPT");
  assert.equal(bounced.landing, 6);
  assert.equal(bounced.echo.beat, 7);
  assert.equal(next.hp, 11);

  state.track.fill(null);
  place(state, mover, 2);
  place(state, previous, 5);
  const stopped = shunt(state, mover, 3, { actorTeam: "enemy" });
  assert.equal(stopped.kind, "FRIENDLY STOP");
  assert.equal(beatOf(state, mover), 4);
  assert.equal(stopped.echo, null);
  assert.equal(previous.hp, 22);
  assert.equal(previous.statuses.Jammed, undefined);

  state.track.fill(null);
  const vanguard = find(state, "vanguard");
  place(state, arbalest, 6);
  place(state, vanguard, 4);
  assert.equal(shunt(state, arbalest, -2, { actorTeam: "ally" }).kind, "FRIENDLY STOP");
  assert.equal(beatOf(state, arbalest), 5);
  assert.equal(arbalest.hp, arbalest.maxHp);
  assert.equal(vanguard.hp, vanguard.maxHp);

  state.track.fill(null);
  place(state, mover, 1);
  place(state, arbalest, 2);
  const blocked = shunt(state, arbalest, -2, { actorTeam: "enemy" });
  assert.equal(blocked.kind, "HOSTILE BLOCK");
  assert.equal(beatOf(state, mover), 1);
  assert.equal(beatOf(state, arbalest), 2);
  assert.equal(arbalest.statuses.Jammed, 1);
  state.track.fill(null);
  place(state, arbalest, 3);
  place(state, find(state, "vanguard"), 2);
  const floor = shunt(state, arbalest, -3, { actorTeam: "enemy" });
  assert.equal(floor.landing, 1);
  assert.equal(floor.echo.beat, 2);
  assert.equal(floor.echo.damage, 4);

  state.track.fill(null);
  place(state, mover, 3);
  place(state, previous, 4);
  assert.equal(placeAnchor(state, 6), true);
  assert.equal(shunt(state, mover, 2).echo.beat, 4);
}

function modifierChecks() {
  const state = createBattleState(3, ["halberdier", "horologist", "wayfinder", "vanguard"], {
    relics: ["watchmans-key", "menders-weight", "hush-pinion", "brazier-screen", "ledge-chain", "gilded-mainspring"],
  });
  const skill = id => ABILITIES.find(ability => ability.id === id);
  const halberdier = find(state, "halberdier");
  const pyre = find(state, "censer-pyre");
  // Keep both units on the eastern H0 band to isolate the skill's base accuracy.
  Object.assign(halberdier, { x: 11, y: 5 });
  assert.equal(attackMath(halberdier, skill("pendulum-cleave"), pyre, state).hit, 90);
  const wayfinder = find(state, "wayfinder");
  assert.equal(executeUtility(state, wayfinder, skill("survey-step"), { x: 2, y: 4 }), true);
  assert.equal(wayfinder.surveyAim, true);
  const vanguard = find(state, "vanguard");
  assert.equal(executeUtility(state, vanguard, skill("aegis-toll")), true);
  assert.equal(vanguard.statuses.Guarded, 1);
  applyStatus(vanguard, "Burn", state);
  assert.equal(vanguard.statuses.Burn, undefined);
  applyStatus(vanguard, "Burn", state);
  assert.equal(vanguard.statuses.Burn, 2);
  assert.equal(applyDamage(state, vanguard, 6, "Brazier"), 4);
  assert.equal(applyDamage(state, vanguard, 8, "Fall"), 5);
  assert.equal(heal(state, vanguard, 3), 5);

  const brazier = state.grid.find(tile => tile.type === "brazier");
  executeAttack(halberdier, skill("pendulum-cleave"), brazier, state);
  assert.equal(brazier.type, "flagstone");
  state.intents = [{ actorId: pyre.id }];
  applyDamage(state, pyre, pyre.hp, "Direct", { actor: halberdier });
  assert.equal(state.ledger.intentsBroken, 1);
  assert.equal(halberdier.statuses.Guarded, 1);
  vanguard.hp = 14;
  executeAttack(find(state, "horologist"), skill("chime-pulse"), vanguard, state);
  assert.equal(vanguard.hp, 20);

  const compass = createBattleState(1, ["bellwright", "vanguard"], { relics: ["canal-compass"],
    terrain: [{ x: 2, y: 3, type: "canal" }, { x: 3, y: 3, type: "canal" }] });
  const walker = find(compass, "vanguard");
  assert.equal(reachable(compass.grid, walker, compass.units).get(tileKey({ x: 3, y: 3 })), 3);
  assert.equal(moveUnit(compass, walker, { x: 3, y: 3 }), true);
  assert.equal(walker.canalCompassReady, false);
  Object.assign(find(compass, "bellwright"), { x: 3, y: 2 });
  assert.equal(applyDamage(compass, walker, 6, "Crash"), 4);
}

function engineChecks() {
  const deployed = ["arbalest", "vanguard", "horologist", "chronoblade"];
  for (const map of MAPS) {
    const state = createBattleState(map.id, deployed);
    assert.equal(state.track.length, 13);
    assert.ok(state.units.filter(unit => !unit.forfeited).every(unit => beatOf(state, unit) > 0));
  }
  const grid = createGrid([{ x: 1, y: 0, type: "canal" }, { x: 3, y: 0, type: "chasm" }]);
  const walker = { id: "walker", x: 0, y: 0, mv: 3 };
  assert.equal(reachable(grid, walker).get(tileKey({ x: 2, y: 0 })), 3);
  assert.deepEqual(knockback(grid, { x: 1, y: 0 }, { x: 2, y: 0 }, 1),
    { x: 2, y: 0, fallDamage: 8 });

  const state = createBattleState(18, deployed);
  const vesper = find(state, "vesper");
  state.track = slotRound(state.units);
  assert.equal(shunt(state, vesper, 6, { beat: 2 }).kind, "SELF-CRASH");
  assert.equal(vesper.hp, 38);
  assert.equal(shunt(state, vesper, 1, { beat: 8 }), null);
  const anchor = state.track[8];
  const lancer = find(state, "rail-lancer");
  state.track = Array(13).fill(null);
  state.track[8] = anchor;
  state.track[7] = { team: "enemy", unitIds: [lancer.id], homeBeat: null };
  const ally = find(state, "vanguard");
  const allyHP = ally.hp;
  state.track[12] = { team: "ally", unitIds: [ally.id], homeBeat: null };
  state.intents = [{ actorId: lancer.id }];
  const breaks = state.ledger.intentsBroken;
  bellQuake(state);
  assert.equal(state.track[8], anchor);
  assert.equal(beatOf(state, lancer), 7);
  assert.equal(lancer.statuses.Staggered, 1);
  assert.equal(state.intents[0].broken, true);
  assert.equal(state.ledger.intentsBroken, breaks);
  assert.equal(ally.hp, allyHP);
  assert.equal(ally.forfeited, true);
  assert.equal(intentLabel(lancer.intent), "RAIL CHARGE: SHUNT -2 | REWIND FLOOR B1");
  assert.equal(intentLabel(find(battle(), "ironward").intent), "TOWER SLAM: SHUNT +1");
}

console.log(sheetOne());
echoChecks();
console.log("Echo checks passed (priority, fallback, lethal shunt, same-team damage, opposing-team Jammed).");
landingChecks();
console.log("Resolved landing, friendly stop, rewind floor, Hostile Block, and Anchor fallback verified.");
modifierChecks();
console.log("Ability accuracy, Survey Step, Aegis Toll, Chime Pulse, brazier attacks, and relic modifiers verified.");
victoryChecks();
console.log("Ledger reconciles at 116 damage and 76/85 squad HP. Score: 1,305 (Platinum).");
engineChecks();
console.log("All 18 maps initialize. Movement, fall damage, Vesper self-Crash, and Bell-Quake checks passed.");
