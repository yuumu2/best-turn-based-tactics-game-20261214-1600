import { CLASSES } from "../data/classes.js";
import { BOSS, ENEMIES } from "../data/enemies.js";
import { MAPS } from "../data/maps.js";
import { BEATS } from "../config.js";
import { createGrid, isPassable, reachable, tileAt, tileKey } from "./grid.js";
import { bellQuake, slotRound } from "./timeline.js";
import { planIntents } from "./ai.js";

const buckets = ["Direct", "Crash", "Intercept", "Echo", "Clockout", "Burn", "Fall", "Brazier"];
const archetypes = new Map([...ENEMIES, BOSS].map(enemy => [enemy.id, enemy]));
export const hasRelic = (state, id) => state.relics?.includes(id) ?? false;

export function createLedger(units = []) {
  return {
    damage: Object.fromEntries(buckets.map(bucket => [bucket, 0])),
    enemyBaseHP: units.filter(unit => unit.team === "enemy").reduce((sum, unit) => sum + unit.maxHp, 0),
    squadMaxHP: units.filter(unit => unit.team === "ally").reduce((sum, unit) => sum + unit.maxHp, 0),
    enemyHealed: 0, squadHealed: 0, overkill: 0, grossDamageTaken: 0,
    defeated: 0, railEvents: 0, intentsBroken: 0,
  };
}

export function breakIntent(state, unit, homeBeat = null, score = true) {
  const broken = state.intents.filter(intent => intent.actorId === unit.id && !intent.broken && !intent.resolved &&
    (homeBeat === null || intent.homeBeat === homeBeat));
  for (const intent of broken) intent.broken = true;
  if (score && unit.team === "enemy") state.ledger.intentsBroken += broken.length;
  return broken;
}

export function applyDamage(state, unit, amount, bucket, { beat } = {}) {
  if (unit.hp <= 0 || amount <= 0) return 0;
  const effective = Math.min(unit.hp, amount);
  unit.hp -= effective;
  state.damageEvents?.push({ targetId: unit.id, bucket, amount, effective });
  if (unit.team === "enemy") {
    state.ledger.damage[bucket] += amount;
    state.ledger.overkill += amount - effective;
    if (!unit.hp) state.ledger.defeated++;
  } else {
    state.ledger.grossDamageTaken += effective;
  }
  if (unit.archetype === "vesper" && beat === 2) unit.anchorReleased = true;
  if (!unit.hp) breakIntent(state, unit, null, false);
  return effective;
}

export function heal(state, unit, amount) {
  if (unit.hp <= 0 || amount <= 0) return 0;
  const restored = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += restored;
  state.ledger[unit.team === "enemy" ? "enemyHealed" : "squadHealed"] += restored;
  return restored;
}

export function applyStatus(unit, name) {
  if (unit.hp <= 0) return;
  unit.statuses ??= {};
  unit.statuses[name] = name === "Burn" ? 2 : 1;
}

function makeUnit(data, id, team, position) {
  return { ...structuredClone(data), ...position, id, archetype: data.id, team,
    maxHp: data.hp, statuses: {}, acted: false, forfeited: false };
}

// Stage 1 maps provide terrain summaries. These layouts supply deterministic playable tiles.
function terrainFor(map) {
  const tiles = new Map();
  function set(x, y, type, elevation) {
    tiles.set(tileKey({ x, y }), { x, y, type, elevation });
  }
  const terrain = map.terrain.toLowerCase();
  for (let x = 3; x <= 8; x++) {
    if (terrain.includes("h0")) {
      set(x, 1, "canal");
      set(x, 6, "canal");
    }
    if (terrain.includes("h2")) set(x, 3, "terrace");
    if (terrain.includes("chasm")) set(x, 4, "chasm");
  }
  const features = {
    pillar: [[3, 2], [8, 2], [3, 5], [8, 5], [4, 2], [7, 2], [4, 5], [7, 5]],
    brazier: [[5, 2], [6, 5], [7, 4], [4, 4]],
    chimePad: [[5, 3], [7, 3]],
  };
  const words = { one: 1, two: 2, three: 3, four: 4, eight: 8 };
  for (const [type, pattern] of Object.entries({ pillar: "pillars?", brazier: "(?:resonance )?braziers?", chimePad: "(?:central )?chime-pads?" })) {
    const count = words[terrain.match(new RegExp("(one|two|three|four|eight) " + pattern))?.[1]]
      ?? Number(new RegExp(pattern).test(terrain));
    for (const [x, y] of features[type].slice(0, count)) set(x, y, type, type === "chimePad" ? 2 : 1);
  }
  return [...tiles.values()];
}

export function createBattleState(mapId, deployed, options = {}) {
  const map = typeof mapId === "object" ? mapId : MAPS.find(candidate => candidate.id === mapId);
  if (!map) throw new RangeError("Unknown map");
  if (!deployed.length || deployed.length > 4 || new Set(deployed).size !== deployed.length) {
    throw new RangeError("Deploy one to four distinct classes");
  }
  const grid = createGrid(options.terrain ?? terrainFor(map));
  const units = deployed.map((id, index) => {
    const data = CLASSES.find(hero => hero.id === id);
    if (!data) throw new RangeError("Unknown class: " + id);
    return makeUnit(data, id, "ally", { x: 1, y: index + 2 });
  });
  let spawn = 0;
  const rows = [2, 3, 4, 5, 1, 6, 0, 7];
  for (const { id, count } of map.roster) {
    for (let index = 0; index < count; index++, spawn++) {
      const position = { x: 10 - Math.floor(spawn / rows.length), y: rows[spawn % rows.length] };
      const unit = makeUnit(archetypes.get(id), id + "-" + (index + 1), "enemy", position);
      if (id === "twin-tick-hound") unit.sharedToken = id + "-" + Math.floor(index / 2);
      if (id === "chime-mimic") {
        const slowest = units.filter(ally => ally.team === "ally").sort((a, b) => a.spd - b.spd)[0];
        unit.mimicPassive = structuredClone(slowest.passive);
      }
      units.push(unit);
    }
  }
  const state = { map, grid, units, relics: [...(options.relics ?? [])], round: 0,
    beat: 0, track: [], intents: [], damageEvents: [], ledger: createLedger(units) };
  for (const unit of units) Object.assign(unit, options.placements?.[unit.id]);
  state.round = (options.round ?? 1) - 1;
  startRound(state, { preview: options.preview });
  return state;
}

export function battleOutcome(state) {
  if (!state.units.some(unit => unit.team === "ally" && unit.hp > 0)) return "DEFEAT";
  if (!state.units.some(unit => unit.team === "enemy" && unit.hp > 0)) return "VICTORY";
  if (state.round >= state.map.cap && state.beat > BEATS) return "DEFEAT";
  return "BATTLE";
}

export function startRound(state, { preview = false } = {}) {
  state.round++;
  state.beat = 0;
  state.intents = [];
  state.twinClapperUsed = false;
  for (const unit of state.units) {
    unit.acted = unit.forfeited = unit.echoUsed = unit.anchorReleased = false;
    unit.roundMovementBonus = Number(state.round === 1 && unit.team === "ally" && hasRelic(state, "pendulum-boots"));
    delete unit.statuses.Exposed;
  }
  state.track = slotRound(state.units);
  state.intents = planIntents(state);
  if (!preview) bellQuake(state);
  for (const intent of state.intents) {
    const beat = state.track.findIndex(token => token && token.homeBeat === intent.homeBeat && token.unitIds.includes(intent.actorId));
    if (beat > 0) intent.beat = beat;
  }
  return state.track;
}

export function nextBeat(state) {
  while (++state.beat <= BEATS) {
    const token = state.track[state.beat];
    const units = (token?.unitIds ?? []).map(id => state.units.find(unit => unit.id === id))
      .filter(unit => unit.hp > 0 && !unit.forfeited && (!unit.acted || token.homeBeat));
    for (const unit of units) {
      if (unit.statuses.Burn && unit.burnRound !== state.round) {
        unit.burnRound = state.round;
        applyDamage(state, unit, 3, "Burn");
        if (--unit.statuses.Burn === 0) delete unit.statuses.Burn;
      }
    }
    const active = units.filter(unit => unit.hp > 0);
    if (active.length) return { beat: state.beat, token, units: active };
  }
  return null;
}

export function finishBeat(units) {
  for (const unit of units) {
    unit.acted = true;
    delete unit.statuses.Pinned;
    delete unit.statuses.Jammed;
    delete unit.statuses.Guarded;
  }
}

export function moveUnit(state, unit, destination) {
  if (!isPassable(tileAt(state.grid, destination)) ||
      !reachable(state.grid, unit, state.units).has(tileKey(destination))) return false;
  unit.x = destination.x;
  unit.y = destination.y;
  return true;
}

export function reconcileLedger(ledger, enemyRemainingHP = 0) {
  const dealt = Object.values(ledger.damage).reduce((sum, damage) => sum + damage, 0);
  const expected = ledger.enemyBaseHP + ledger.enemyHealed + ledger.overkill - enemyRemainingHP;
  return { dealt, expected, balanced: dealt === expected,
    squadHP: ledger.squadMaxHP - ledger.grossDamageTaken + ledger.squadHealed };
}

export function scoreBattle({ defeated, railEvents, intentsBroken, par, rounds, surviving, grossDamageTaken }) {
  const components = { defeated: defeated * 60, railEvents: railEvents * 50,
    intentsBroken: intentsBroken * 40, roundsSpared: (par - rounds + 4) * 60,
    surviving: surviving * 75, grossDamageTaken: -grossDamageTaken * 5 };
  return { components, total: Object.values(components).reduce((sum, points) => sum + points, 0) };
}

export function medalThresholds(parScore) {
  return Object.fromEntries(Object.entries({ Bronze: 0.55, Silver: 0.7, Gold: 0.82, Platinum: 0.9, "Chrono-S": 1 })
    .map(([medal, fraction]) => [medal, Math.ceil(parScore * fraction)]));
}
