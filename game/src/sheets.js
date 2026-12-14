import { ABILITIES, CLASSES, LOADOUT } from "./data/classes.js";
import { MAPS } from "./data/maps.js";
import { createBattleState } from "./engine/state.js";
import { forecast } from "./engine/combat.js";
import { planIntents } from "./engine/ai.js";
import { distance, reachable, tileKey } from "./engine/grid.js";
import { beatOf, shunt } from "./engine/timeline.js";
import { drawInspector, drawForecast } from "./render/hud.js";

export const DEPLOYED = ["vanguard", "halberdier", "arbalest", "horologist"];
const unit = (state, id) => state.units.find(candidate => candidate.id === id);
const skill = id => ABILITIES.find(ability => ability.id === id);
const hotkeys = "1-3 SKILL - TAB TARGET - ENTER CONFIRM - T DANGER - H HELP";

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
  const state = createBattleState(3, ["arbalest", "vanguard", "halberdier", "bellwright"], {
    round: 2, relics: ["pendulum-boots", "iron-counterweight"],
    placements: {
      arbalest: { x: 5, y: 3 },
      "censer-pyre-1": { x: 9, y: 3 },
      "chime-acolyte-1": { x: 8, y: 6 },
    },
  });
  const arbalest = unit(state, "arbalest");
  const pyre = unit(state, "censer-pyre-1");
  // Stage the mid-round rail from canonical initiative using normal shunts into free Beats.
  for (const [id, landing] of [["vanguard", 12], ["crossbow-sexton-1", 11],
    [pyre.id, 5], ["chime-acolyte-1", 8]]) {
    const mover = unit(state, id);
    shunt(state, mover, landing - beatOf(state, mover));
  }
  state.beat = beatOf(state, arbalest);
  state.intents = planIntents(state);
  const ability = skill("pinning-shunt");
  const prediction = forecast(arbalest, ability, pyre, state);
  const { from, to, echo } = prediction.rail;
  return {
    state, hotkeys, selectedId: arbalest.id, targetId: pyre.id, ability, forecast: prediction,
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
      bombardier: { x: 4, y: 3 },
      chronoblade: { x: 2, y: 2 },
      "tick-hound-1": { x: 6, y: 1 },
      "rail-lancer-1": { x: 0, y: 5 },
      "ironward-1": { x: 7, y: 2 },
      "ironward-2": { x: 6, y: 4 },
      "bell-breaker-1": { x: 7, y: 5 },
    },
  });
  state.beat = 1;
  const bombardier = unit(state, "bombardier");
  const hound = unit(state, "tick-hound-1");
  const ability = skill("concussion-bell");
  return {
    state, hotkeys, selectedId: bombardier.id, targetId: hound.id, ability,
    forecast: forecast(bombardier, ability, hound, state),
    overlays: battleOverlays(state, bombardier, ability),
    plan: "DANGER OVERLAY ON  ·  ALLY INTERCEPT",
  };
}

export function buildSheet3() {
  const state = createBattleState(18, DEPLOYED, { preview: true });
  return { state, hotkeys, phase: "BRIEFING", plan: "DEPLOY 4 OF 8 CLASSES" };
}

export function drawBriefing(ctx, view) {
  drawInspector(ctx, { ...view, phase: "BRIEFING" });
  drawForecast(ctx, { ...view, forecastHint: "SHUNT → CRASH / INTERCEPT / ECHO / CLOCKOUT" });
}

export function createBriefing() {
  const deployed = new Set(DEPLOYED);
  const loadout = {};
  let mapId = 1;
  function click({ x, y }) {
    if (x >= 844 && x < 1243 && y >= 177 && y < 356) {
      const col = Math.floor((x - 844) / 101);
      const row = Math.floor((y - 177) / 92);
      const left = (x - 844) % 101;
      const top = (y - 177) % 92;
      if (left >= 96 || top >= 87) return false;
      const { id } = CLASSES[row * 4 + col];
      if (top >= 57) {
        const slot = top < 72 ? 2 : 3;
        const option = LOADOUT[id].variants.find(variant => variant.replacesSlot === slot);
        loadout[id] ??= {};
        loadout[id][slot] = loadout[id][slot] === option.id ? undefined : option.id;
      } else if (deployed.has(id)) {
        if (deployed.size > 1) deployed.delete(id);
      } else if (deployed.size < 4) deployed.add(id);
    } else if (x >= 844 && x < 1252 && y >= 460 && y < 551 &&
      (x - 844) % 68 < 62 && (y - 460) % 32 < 27) {
      mapId = MAPS[Math.floor((y - 460) / 32) * 6 + Math.floor((x - 844) / 68)].id;
    } else if (x >= 844 && x < 1245 && y >= 573 && y < 607) return true;
    return false;
  }
  return {
    click,
    configuration: () => ({ mapId, deployed: [...deployed], loadout }),
    view: () => ({ state: createBattleState(mapId, [...deployed], { preview: true, loadout }),
      phase: "BRIEFING", hotkeys, loadoutVariants: loadout, interactiveBriefing: true }),
  };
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
  Object.assign(state.ledger.damage, { Direct: 67, Crash: 24, Intercept: 15, Echo: 4, Brazier: 6 });
  Object.assign(state.ledger, {
    enemyHealed: 7, overkill: 8, grossDamageTaken: 15, squadHealed: 6,
    defeated: 6, railEvents: 6, intentsBroken: 3,
  });
  return { state, hotkeys, phase: "VICTORY", parScore: 1450,
    relicDraft: ["echo-chamber", "brass-escapement", "chime-resonator"] };
}

export const sheetBuilders = [buildSheet1, buildSheet2, buildSheet3, buildSheet4];
