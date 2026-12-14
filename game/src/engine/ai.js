import { distance, reachable, tileKey } from "./grid.js";

export function intentLabel(intent) {
  const shift = intent.shunt ? " SHUNT " + (intent.shunt > 0 ? "+" : "") + intent.shunt : "";
  const floor = intent.rewindFloor ? " | REWIND FLOOR B" + intent.rewindFloor : "";
  return intent.name.toUpperCase() + (shift ? ":" + shift : "") + floor;
}

export function chooseIntent(state, enemy, beat, homeBeat = null) {
  const intent = enemy.intentsByBeat?.[homeBeat ?? beat] ?? enemy.intent;
  if (!intent || intent.kind === "passive") return null;
  const support = ["Mend Bell", "Starward", "Hasten"].includes(intent.name);
  const teamsMatch = unit => (unit.team === enemy.team) === support;
  const costs = reachable(state.grid, enemy, state.units);
  const origins = state.grid.filter(cell => costs.has(tileKey(cell)));
  const candidates = state.units.filter(unit => unit.id !== enemy.id && unit.hp > 0 && teamsMatch(unit))
    .sort((a, b) => distance(enemy, a) - distance(enemy, b) || a.hp - b.hp || a.id.localeCompare(b.id));
  for (const target of candidates) {
    const origin = origins.filter(cell => {
      const range = distance(cell, target);
      return range >= intent.range.min && range <= intent.range.max;
    }).sort((a, b) => costs.get(tileKey(a)) - costs.get(tileKey(b)) || tileKey(a) - tileKey(b))[0];
    if (origin) return { ...intent, label: intentLabel(intent), beat, homeBeat, actorId: enemy.id, targetId: target.id,
      origin: { x: origin.x, y: origin.y }, target: { x: target.x, y: target.y } };
  }
  return null;
}

export function planIntents(state) {
  return state.track.flatMap((token, beat) => (token?.unitIds ?? []).flatMap(id => {
    const unit = state.units.find(candidate => candidate.id === id);
    if (unit?.team !== "enemy" || unit.hp <= 0 || unit.statuses.Staggered) return [];
    const intent = chooseIntent(state, unit, beat, token.homeBeat);
    return intent ? [intent] : [];
  }));
}
