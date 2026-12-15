import { CLASSES, LOADOUT } from "../data/classes.js";
import { BOSS, ENEMIES } from "../data/enemies.js";
import { MAPS } from "../data/maps.js";
import { BEATS, GRID_COLS, GRID_ROWS } from "../config.js";
import { createGrid, distance, isPassable, reachable, tileAt, tileKey } from "./grid.js";
import { bellQuake, slotRound } from "./timeline.js";
import { planIntents } from "./ai.js";

const buckets = ["Direct", "Crash", "Intercept", "Echo", "Clockout", "Burn", "Fall", "Brazier"];
const archetypes = new Map([...ENEMIES, BOSS].map(enemy => [enemy.id, enemy]));
export const hasRelic = (state, id) => state.relics?.includes(id) ?? false;

export function rollAttack(state) {
  state.attackSeed = (Math.imul(state.attackSeed ?? state.map.id, 1664525) + 1013904223) >>> 0;
  return Math.floor(state.attackSeed / 4294967296 * 100);
}

export function createLedger(units = []) {
  return {
    damage: Object.fromEntries(buckets.map(bucket => [bucket, 0])),
    enemyBaseHP: units.filter(unit => unit.team === "enemy").reduce((sum, unit) => sum + unit.maxHp, 0),
    squadMaxHP: units.filter(unit => unit.team === "ally").reduce((sum, unit) => sum + unit.maxHp, 0),
    enemyHealed: 0, squadHealed: 0, overkill: 0, grossDamageTaken: 0,
    defeated: 0, railEvents: 0, intentsBroken: 0,
  };
}

export function breakIntent(state, unit, homeBeat = null, score = true, actor) {
  const broken = state.intents.filter(intent => intent.actorId === unit.id && !intent.broken && !intent.resolved &&
    (homeBeat === null || intent.homeBeat === homeBeat));
  for (const intent of broken) intent.broken = true;
  if (score && unit.team === "enemy") state.ledger.intentsBroken += broken.length;
  if (score && broken.length && unit.team === "enemy" && actor?.team === "ally" &&
      !state.watchmansKeyUsed && hasRelic(state, "watchmans-key")) {
    state.watchmansKeyUsed = true;
    applyStatus(actor, "Guarded", state);
  }
  return broken;
}

export function applyDamage(state, unit, amount, bucket, { beat, score = true, actor } = {}) {
  if (unit.hp <= 0 || amount <= 0) return 0;
  if (bucket === "Crash" && state.units.some(ally => ally.hp > 0 && ally.team === unit.team &&
    (ally.mimicPassive ?? ally.passive)?.id === "damping-rim" && distance(ally, unit) === 1)) amount -= 2;
  if (unit.team === "ally") {
    if (bucket === "Brazier" && hasRelic(state, "brazier-screen")) amount -= 2;
    if (bucket === "Fall" && hasRelic(state, "ledge-chain")) amount -= 3;
  }
  if (amount <= 0) return 0;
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
  if (!unit.hp) breakIntent(state, unit, null, score, actor);
  return effective;
}

export function heal(state, unit, amount) {
  if (unit.hp <= 0 || unit.hp >= unit.maxHp || amount <= 0) return 0;
  if (unit.team === "ally" && !state.mendersWeightUsed && hasRelic(state, "menders-weight")) {
    state.mendersWeightUsed = true;
    amount += 2;
  }
  const restored = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += restored;
  state.ledger[unit.team === "enemy" ? "enemyHealed" : "squadHealed"] += restored;
  return restored;
}

export function applyStatus(unit, name, state) {
  if (unit.hp <= 0) return;
  unit.statuses ??= {};
  if (name === "Burn" && unit.team === "ally" && state && !state.hushPinionUsed && hasRelic(state, "hush-pinion")) {
    state.hushPinionUsed = true;
    delete unit.statuses.Burn;
    return;
  }
  unit.statuses[name] = name === "Burn" ? 2 : 1;
  if (name === "Guarded" && state?.track[state.beat]?.unitIds.includes(unit.id)) unit.guardFresh = true;
}

function makeUnit(data, id, team, position) {
  return { ...structuredClone(data), ...position, id, archetype: data.id, team,
    maxHp: data.hp, statuses: {}, acted: false, forfeited: false };
}

function elevationFor(id, x, y) {
  if (id === 3) {
    const step = y >= 2 && y <= 4 ? 4 : y === 1 || y === 5 ? 3 : 2;
    if (x <= step) return 2;
    return x >= step + 6 ? 0 : 1;
  }
  if (id === 5) {
    const edge = Math.min(x, 11 - x, y, 7 - y);
    if (edge === 1) return 0;
    return edge >= 2 && x >= 4 && x <= 7 ? 2 : 1;
  }
  const dx = Math.abs(x - 5.5);
  const dy = Math.abs(y - 3.5);
  const radius = Math.hypot(dx / 5.5, dy / 3.5);
  if (radius > 1.12) return 0;
  const spoke = dx === 0.5 || dy === 0.5 || Math.abs(dx - dy * 1.5) < 0.5;
  return spoke || (radius > 0.7 && (x + y) % 2 === 0) ? 2 : 1;
}

function terrainFor(map) {
  const tiles = new Map();
  function set(x, y, type, elevation) {
    tiles.set(tileKey({ x, y }), { x, y, type, elevation });
  }
  const terrain = map.terrain.toLowerCase();
  if ([3, 5, 18].includes(map.id)) {
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) set(x, y, ["canal", "flagstone", "terrace"][elevationFor(map.id, x, y)]);
    }
  } else for (let x = 3; x <= 8; x++) {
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
    const unit = makeUnit(data, id, "ally", { x: 1, y: index + 2 });
    const enabled = options.loadout?.[id] ?? {};
    unit.skills = unit.abilities.filter(ability => ability.slot).map(ability => {
      const variant = LOADOUT[id].variants.find(option => option.replacesSlot === ability.slot && enabled[ability.slot] === option.id);
      return variant ? { ...unit.abilities.find(option => option.id === variant.id), slot: ability.slot } : ability;
    });
    return unit;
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
  for (const unit of units) {
    const placement = options.placements?.[unit.id];
    if (placement) ({ x: unit.x, y: unit.y } = placement);
  }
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
  state.watchmansKeyUsed = state.mendersWeightUsed = state.flankSpurUsed = state.gildedMainspringUsed = false;
  for (const unit of state.units) {
    unit.acted = unit.forfeited = unit.echoUsed = unit.anchorReleased = false;
    unit.roundMovementBonus = Number(state.round === 1 && unit.team === "ally" && hasRelic(state, "pendulum-boots"));
    unit.canalCompassReady = unit.team === "ally" && hasRelic(state, "canal-compass");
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
        applyDamage(state, unit, 3, "Burn", { actor: state.units.find(actor => actor.id === unit.burnOwnerId) });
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
    if (!unit.guardFresh) delete unit.statuses.Guarded;
    delete unit.guardFresh;
  }
}

export function moveUnit(state, unit, destination) {
  const key = tileKey(destination);
  const routes = reachable(state.grid, unit, state.units);
  if (!isPassable(tileAt(state.grid, destination)) ||
      !routes.has(key)) return false;
  if (routes.canalEntries?.has(key)) unit.canalCompassReady = false;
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

export function parScoreForMap(map, roster = map.roster) {
  const defeated = roster.reduce((sum, entry) => sum + entry.count, 0);
  // Normalize at par rounds, a full squad, no damage, one extra rail event and one fewer break than enemies.
  return scoreBattle({ defeated, railEvents: defeated + 1, intentsBroken: Math.max(0, defeated - 1),
    par: map.par, rounds: map.par, surviving: 4, grossDamageTaken: 0 }).total;
}
