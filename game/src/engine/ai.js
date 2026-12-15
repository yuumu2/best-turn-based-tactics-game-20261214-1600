import { distance, reachable, tileKey } from "./grid.js";
import { attackMath, executeAttack, executeUtility } from "./combat.js";
import { moveUnit, rollAttack } from "./state.js";

export function intentLabel(intent) {
  const shift = intent.shunt ? " SHUNT " + (intent.shunt > 0 ? "+" : "") + intent.shunt : "";
  const floor = intent.rewindFloor ? " | REWIND FLOOR B" + intent.rewindFloor : "";
  return intent.name.toUpperCase() + (shift ? ":" + shift : "") + floor;
}

export function chooseIntent(state, enemy, beat, homeBeat = null, reserved = new Set()) {
  const intent = enemy.intentsByBeat?.[homeBeat ?? beat] ?? enemy.intent;
  if (!intent || intent.kind === "passive") return null;
  const costs = reachable(state.grid, enemy, state.units);
  const origins = state.grid.filter(cell => costs.has(tileKey(cell)) && !reserved.has(tileKey(cell)));
  const options = intent.alternate ? [intent, intent.alternate] : [intent];
  for (const option of options) {
    const plan = planAction(state, enemy, beat, homeBeat, option, costs, origins);
    if (plan) return plan;
  }
  return null;
}

function planAction(state, enemy, beat, homeBeat, intent, costs, origins) {
  const support = ["Mend Bell", "Starward", "Hasten"].includes(intent.name);
  const teamsMatch = unit => (unit.team === enemy.team) === support;
  const candidates = state.units.filter(unit => unit.id !== enemy.id && unit.hp > 0 && teamsMatch(unit))
    .filter(unit => intent.name !== "Mend Bell" || unit.hp < unit.maxHp)
    .sort((a, b) => distance(enemy, a) - distance(enemy, b) || a.hp - b.hp || a.id.localeCompare(b.id));
  for (const target of candidates) {
    const origin = origins.filter(cell => {
      const range = distance(cell, target);
      return range >= intent.range.min && range <= intent.range.max;
    }).sort((a, b) => costs.get(tileKey(a)) - costs.get(tileKey(b)) || tileKey(a) - tileKey(b))[0];
    if (origin) {
      const hitType = intent.range.max === 1 ? "melee" : "ranged";
      const net = intent.dmg ? attackMath({ ...enemy, ...origin }, { ...intent, hitType }, target, state).damage : 0;
      const effect = intent.name === "Mend Bell" ? "HEAL " + intent.effect.match(/\d+ HP/)?.[0] : intent.effect;
      const detail = intent.dmg ? " · DMG " + net + " NET" : intent.shunt ? "" : " · " + effect;
      return { ...intent, hitType, net, support, label: intentLabel(intent) + detail, beat, homeBeat,
        actorId: enemy.id, targetId: target.id, origin: { x: origin.x, y: origin.y }, target: { x: target.x, y: target.y } };
    }
  }
  return null;
}

export function executeEnemyTurn(state, enemy, beat, token) {
  const original = state.intents.find(intent => intent.actorId === enemy.id && intent.homeBeat === token.homeBeat);
  if (original?.broken) return;
  const intent = chooseIntent(state, enemy, beat, token.homeBeat);
  const victim = intent && state.units.find(unit => unit.id === intent.targetId);
  if (victim) {
    moveUnit(state, enemy, intent.origin);
    if (["Mend Bell", "Starward", "Hasten"].includes(intent.name)) executeUtility(state, enemy, intent, victim);
    else executeAttack(enemy, intent, victim, state, intent.dmg ? { roll: rollAttack(state) } : {});
  } else if (enemy.intent.kind !== "passive") {
    const nearest = state.units.filter(unit => unit.hp > 0 && unit.team !== enemy.team)
      .sort((a, b) => distance(enemy, a) - distance(enemy, b) || a.id.localeCompare(b.id))[0];
    if (nearest) {
      const moves = reachable(state.grid, enemy, state.units);
      const destination = state.grid.filter(tile => moves.has(tileKey(tile)))
        .sort((a, b) => distance(a, nearest) - distance(b, nearest) || moves.get(tileKey(a)) - moves.get(tileKey(b)))[0];
      if (destination) moveUnit(state, enemy, destination);
    }
  }
  if (original) original.resolved = true;
}

export function planIntents(state) {
  // Allocate attack origins in Beat order so later plans route around earlier reservations.
  const reserved = new Set();
  return state.track.flatMap((token, beat) => (token?.unitIds ?? []).flatMap(id => {
    const unit = state.units.find(candidate => candidate.id === id);
    if (unit?.team !== "enemy" || unit.hp <= 0 || unit.statuses.Staggered) return [];
    const intent = chooseIntent(state, unit, beat, token.homeBeat, reserved);
    if (intent) reserved.add(tileKey(intent.origin));
    return intent ? [intent] : [];
  }));
}
