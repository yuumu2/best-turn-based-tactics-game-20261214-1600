import { ABILITIES } from "./data/classes.js";
import { MAPS } from "./data/maps.js";
import { applyDamage, createBattleState } from "./engine/state.js";
import { forecast } from "./engine/combat.js";
import { chooseIntent } from "./engine/ai.js";
import { distance, reachable, tileKey } from "./engine/grid.js";
import { drawInspector, drawForecast } from "./render/hud.js";

export const DEPLOYED = ["vanguard", "halberdier", "arbalest", "horologist"];
const unit = (state, id) => state.units.find(candidate => candidate.id === id);
const skill = id => ABILITIES.find(ability => ability.id === id);

export function battleOverlays(state, actor, ability, danger = true) {
  const moves = reachable(state.grid, actor, state.units);
  const maxRange = ability ? ability.maxRange + Number(actor.passive?.id === "perch-sight" &&
    state.grid[tileKey(actor)].elevation === 2) : 0;
  const activeIntents = state.intents.filter(intent => !intent.broken && !intent.resolved);
  return {
    move: state.grid.filter(tile => moves.has(tileKey(tile))),
    range: ability ? state.grid.filter(tile => {
      const range = distance(actor, tile);
      return range >= ability.minRange && range <= maxRange;
    }) : [],
    danger: danger ? state.grid.filter(tile => activeIntents.some(intent => {
      const range = distance(intent.origin, tile);
      return range >= intent.range.min && range <= intent.range.max;
    })) : [],
  };
}

export function buildSheet1() {
  const state = createBattleState(3, ["arbalest", "vanguard", "horologist"], {
    round: 2, relics: ["pendulum-boots", "iron-counterweight"],
    placements: {
      arbalest: { x: 5, y: 3 },
      "censer-pyre-1": { x: 9, y: 3 },
      "chime-acolyte-1": { x: 8, y: 6, spd: 4 },
      "ironward-1": { spd: 5 },
    },
  });
  const arbalest = unit(state, "arbalest");
  const pyre = unit(state, "censer-pyre-1");
  for (const id of state.track[7].unitIds) {
    const blocker = unit(state, id);
    applyDamage(state, blocker, blocker.hp, "Direct");
  }
  state.beat = state.track.findIndex(token => token?.unitIds.includes(arbalest.id));
  state.intents = [chooseIntent(state, pyre, 5)].filter(Boolean);
  const ability = skill("pinning-shunt");
  const prediction = forecast(arbalest, ability, pyre, state);
  const { from, to, echo } = prediction.rail;
  return {
    state, selectedId: arbalest.id, targetId: pyre.id, ability, forecast: prediction,
    plan: "PINNING SHUNT  ·  TARGET LOCKED",
    railEvents: [
      { beat: from, kind: "SHUNT", unitId: pyre.id, ghost: true },
      { beat: to, kind: "SHUNT", fromBeat: from, unitId: pyre.id },
      { beat: echo.beat, kind: "ECHO", fromBeat: to, unitId: echo.hits[0].id },
    ],
    gridEffects: [{ kind: "afterimage", from: pyre }],
  };
}

export function buildSheet2() {
  const state = createBattleState(5, ["bombardier", "chronoblade", "vanguard", "arbalest"], {
    placements: {
      bombardier: { x: 4, y: 3, spd: 14 },
      chronoblade: { x: 7, y: 2, spd: 13 },
      "tick-hound-1": { x: 7, y: 4 },
      "rail-lancer-1": { x: 0, y: 5 },
    },
  });
  state.beat = 1;
  const bombardier = unit(state, "bombardier");
  const hound = unit(state, "tick-hound-1");
  const ability = skill("concussion-bell");
  return {
    state, selectedId: bombardier.id, targetId: hound.id, ability,
    forecast: forecast(bombardier, ability, hound, state),
    overlays: battleOverlays(state, bombardier, ability),
    plan: "DANGER OVERLAY ON  ·  ALLY INTERCEPT",
  };
}

export function buildSheet3() {
  const map = MAPS.find(candidate => candidate.id === 18);
  const briefingMap = { ...map, objective: "Slay Vesper and both Bell-Breakers",
    roster: map.roster.map(entry => entry.id === "bell-breaker" ? { ...entry, count: 2 } : entry) };
  const state = createBattleState(briefingMap, DEPLOYED, { preview: true });
  return { state, phase: "BRIEFING", plan: "DEPLOY 4 OF 8 CLASSES" };
}

export function drawBriefing(ctx, view) {
  drawInspector(ctx, { ...view, phase: "BRIEFING" });
  drawForecast(ctx, { ...view, forecastHint: "SHUNT -> CRASH / INTERCEPT / ECHO / CLOCKOUT" });
}

export function buildSheet4() {
  const state = createBattleState(3, DEPLOYED, {
    round: 4, relics: ["pendulum-boots", "iron-counterweight"],
  });
  const squadHP = [25, 20, 16, 15];
  let allyIndex = 0;
  for (const fighter of state.units) fighter.hp = fighter.team === "ally" ? squadHP[allyIndex++] : 0;
  state.track.fill(null);
  state.intents = [];
  Object.assign(state.ledger.damage, { Direct: 51, Crash: 36, Intercept: 15, Echo: 8, Brazier: 6 });
  Object.assign(state.ledger, {
    enemyHealed: 7, overkill: 8, grossDamageTaken: 15, squadHealed: 6,
    defeated: 6, railEvents: 6, intentsBroken: 3,
  });
  return { state, phase: "VICTORY", parScore: 1450,
    relicDraft: ["echo-chamber", "brass-escapement", "chime-resonator"] };
}

export const sheetBuilders = [buildSheet1, buildSheet2, buildSheet3, buildSheet4];
