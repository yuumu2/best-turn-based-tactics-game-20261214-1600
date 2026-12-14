import assert from "node:assert/strict";
import { ABILITIES } from "../data/classes.js";
import { MAPS } from "../data/maps.js";
import { forecast } from "./combat.js";
import { chooseIntent, intentLabel } from "./ai.js";
import { createGrid, knockback, reachable, tileKey } from "./grid.js";
import { applyDamage, createBattleState, medalThresholds, reconcileLedger, scoreBattle } from "./state.js";
import { bellQuake, beatOf, shunt, slotRound } from "./timeline.js";

const pinningShunt = ABILITIES.find(ability => ability.id === "pinning-shunt");
const find = (state, id) => state.units.find(unit => unit.archetype === id);
const battle = () => createBattleState(3, ["arbalest", "vanguard", "horologist"]);

function sheetOne() {
  const state = battle();
  state.round = 2;
  assert.equal(state.ledger.enemyBaseHP, 101);
  const arbalest = find(state, "arbalest");
  const pyre = find(state, "censer-pyre");
  const acolyte = find(state, "chime-acolyte");
  Object.assign(arbalest, { x: 5, y: 3 });
  Object.assign(pyre, { x: 9, y: 3 });
  Object.assign(acolyte, { x: 8, y: 6, spd: 4 });
  find(state, "ironward").spd = 5;
  assert.equal(arbalest.team, "ally");
  assert.equal(pyre.team, "enemy");
  assert.equal(acolyte.team, "enemy");
  // If the target token is on the SAME team as the shunted unit, it takes +4 TRUE damage (Echo bucket in the ledger).
  state.track = slotRound(state.units);
  assert.equal(state.track[5].unitIds[0], pyre.id);
  assert.equal(state.track[8].unitIds[0], acolyte.id);
  for (const id of state.track[7].unitIds) {
    const blocker = state.units.find(unit => unit.id === id);
    applyDamage(state, blocker, blocker.hp, "Direct");
  }
  state.intents = [chooseIntent(state, pyre, 5)].filter(Boolean);
  const result = forecast(arbalest, pinningShunt, pyre, state);
  assert.equal(result.damage, 12);
  assert.equal(pyre.hp, 16);
  assert.equal(acolyte.hp, 15);
  assert.equal(result.text, "10 BASE + 3 HIGH - 1 ARM = 12 DMG (16 -> 4 HP) | SHUNT B5 -> B7 SLIDE | ECHO B8 CHIME-ACOLYTE -4 TRUE (15 -> 11 HP) | THREAT: NONE - PYRE BROKEN");
  return result.text;
}

function echoFixture({ right = true, opposingTeam = false, lethal = false } = {}) {
  const state = battle();
  const mover = find(state, "censer-pyre");
  const previous = find(state, "ironward");
  const next = find(state, opposingTeam ? "arbalest" : "chime-acolyte");
  const blocker = find(state, "crossbow-sexton");
  state.track.fill(null);
  function place(unit, beat) {
    state.track[beat] = { team: unit.team, unitIds: [unit.id], homeBeat: null };
  }
  place(mover, 3);
  place(previous, 4);
  if (right) place(next, 6);
  if (lethal) {
    mover.hp = 6;
    place(blocker, 5);
  }
  return { state, mover, previous, next };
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
  const impact = shunt(lethal.state, lethal.mover, 2);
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
  Object.assign(ledger.damage, { Direct: 51, Crash: 36, Intercept: 15, Echo: 8, Brazier: 6 });
  Object.assign(ledger, { enemyHealed: 7, overkill: 8, squadMaxHP: 85, grossDamageTaken: 15, squadHealed: 6 });
  assert.deepEqual(reconcileLedger(ledger), { dealt: 116, expected: 116, balanced: true, squadHP: 76 });
  const score = scoreBattle({ defeated: 6, railEvents: 6, intentsBroken: 3, par: 5, rounds: 4, surviving: 4, grossDamageTaken: 15 });
  assert.deepEqual(Object.values(score.components), [360, 300, 120, 300, 300, -75]);
  assert.equal(score.total, 1305);
  assert.equal(medalThresholds(1450).Platinum, score.total);
  assert.equal(medalThresholds(1450)["Chrono-S"] - score.total, 145);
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
  bellQuake(state);
  assert.equal(state.track[8], anchor);
  assert.equal(beatOf(state, lancer), 7);
  assert.equal(lancer.statuses.Staggered, 1);
  assert.equal(ally.hp, allyHP);
  assert.equal(ally.forfeited, true);
  assert.equal(intentLabel(lancer.intent), "RAIL CHARGE: SHUNT -2 | REWIND FLOOR B1");
  assert.equal(intentLabel(find(battle(), "ironward").intent), "TOWER SLAM: SHUNT +1");
}

console.log(sheetOne());
echoChecks();
console.log("Echo checks passed (priority, fallback, lethal shunt, same-team damage, opposing-team Jammed).");
victoryChecks();
console.log("Ledger reconciles at 116 damage and 76/85 squad HP. Score: 1,305 (Platinum).");
engineChecks();
console.log("All 18 maps initialize. Movement, fall damage, Vesper self-Crash, and Bell-Quake checks passed.");
