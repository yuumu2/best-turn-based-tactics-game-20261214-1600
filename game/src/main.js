import { BEATS, CANVAS_WIDTH, CANVAS_HEIGHT } from "./config.js";
import { MAPS } from "./data/maps.js";
import { RELICS } from "./data/relics.js";
import { createAudio } from "./audio.js";
import { bindInput } from "./input.js";
import { executeEnemyTurn } from "./engine/ai.js";
import { executeAttack, executeUtility, forecast } from "./engine/combat.js";
import { distance, inBounds, isPassable, tileKey } from "./engine/grid.js";
import { battleOutcome, createBattleState, finishBeat, moveUnit, nextBeat, parScoreForMap, rollAttack, startRound } from "./engine/state.js";
import { renderFrame } from "./render/board.js";
import { debriefControls, drawDebrief } from "./render/debrief.js";
import { drawFooter, drawForecast, drawInspector, drawRail, label, palette, panel } from "./render/hud.js";
import { battleOverlays, createBriefing, drawBriefing, sheetBuilders } from "./sheets.js";

const canvas = document.querySelector("#bellstrike");
const ctx = canvas.getContext("2d");
const sheet = Number(new URLSearchParams(location.search).get("sheet"));
const helpLines = [
  "Click a tile or use the arrows and Enter to move.",
  "1–3 Choose skill  ·  Tab Cycle targets  ·  Enter Confirm attack",
  "Space Wait  ·  Z Undo movement  ·  Esc Cancel",
  "T Danger  ·  M Mute  ·  R Replay after battle  ·  H Close help",
];
const contains = (rect, point) => point.x >= rect.x && point.x < rect.x + rect.w &&
  point.y >= rect.y && point.y < rect.y + rect.h;

function draw(view) {
  ctx.fillStyle = "#1b2430";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  renderFrame(ctx, view);
  drawRail(ctx, view);
  if (view.phase === "BRIEFING") drawBriefing(ctx, view);
  else {
    drawInspector(ctx, view);
    drawForecast(ctx, view);
  }
  drawFooter(ctx, view);
  if (view.phase === "VICTORY") drawDebrief(ctx, view);
  if (view.help) {
    panel(ctx, 342, 222, 596, 216, palette.ink, palette.gold);
    label(ctx, "CONTROLS", 367, 260, { size: 22, weight: 800, color: palette.gold });
    helpLines.forEach((line, index) => label(ctx, line, 367, 294 + index * 27, { size: 15 }));
  }
}

function liveGame() {
  const audio = createAudio();
  const briefing = createBriefing();
  let state;
  let actor;
  let ability;
  let target;
  let undo;
  let inspected;
  let cursor;
  let help = false;
  let danger = true;
  let selectedRelicId;
  let relicDraft = [];
  let lastEvent = "";

  const equipped = unit => unit?.skills ?? [];
  const cooldown = skill => Math.max(0, (actor?.readyRound?.[skill.id] ?? 0) - state.round);
  const ready = skill => Boolean(skill && cooldown(skill) === 0);

  function advance() {
    actor = ability = target = inspected = cursor = undo = undefined;
    while (battleOutcome(state) === "BATTLE") {
      const turn = nextBeat(state);
      if (!turn) {
        if (battleOutcome(state) !== "BATTLE") break;
        startRound(state);
      } else if (turn.units[0].team === "ally") {
        actor = turn.units[0];
        return;
      } else {
        for (const enemy of turn.units) if (enemy.hp > 0 && !enemy.forfeited) executeEnemyTurn(state, enemy, turn.beat, turn.token);
        finishBeat(turn.units);
      }
    }
    if (battleOutcome(state) === "VICTORY") {
      const offset = (state.map.id - 1) % RELICS.length;
      relicDraft = [...RELICS.slice(offset), ...RELICS.slice(0, offset)].map(relic => relic.id)
        .filter(id => !state.relics.includes(id)).slice(0, 3);
    }
  }

  function begin(id = briefing.configuration().mapId, relics = []) {
    const { deployed, loadout } = briefing.configuration();
    state = createBattleState(id, deployed, { relics, loadout });
    relicDraft = [];
    selectedRelicId = undefined;
    lastEvent = "";
    advance();
  }

  function targets() {
    if (!actor || !ready(ability) || ability.id === "beat-anchor") return [];
    const range = battleOverlays(state, actor, ability, false).range;
    const tiles = new Set(range.map(tileKey));
    const units = state.units.filter(unit => unit.hp > 0 && tiles.has(tileKey(unit)) &&
      (ability.dmg ? unit.team !== actor.team : unit.team === actor.team));
    if (ability.id === "survey-step") return range.filter(tile => isPassable(tile) &&
      !state.units.some(unit => unit.hp > 0 && distance(unit, tile) === 0));
    if (ability.id === "aegis-toll") return [actor];
    return ability.dmg ? [...units, ...range.filter(tile => tile.type === "brazier" ||
      (ability.id === "chime-pulse" && isPassable(tile) && !units.some(unit => distance(unit, tile) === 0)))] : units;
  }

  function chooseSkill(slot) {
    const skill = equipped(actor).find(skill => skill.slot === slot);
    if (!ready(skill)) {
      if (skill) lastEvent = skill.name + " ready in " + cooldown(skill) + " round(s)";
      return;
    }
    ability = skill;
    cursor = undefined;
    target = targets()[0];
    inspected = undefined;
    lastEvent = "";
  }

  function complete() {
    finishBeat([actor]);
    advance();
  }

  function confirm() {
    if (!actor || !target || !targets().includes(target)) return;
    if (ability.dmg) {
      const results = executeAttack(actor, ability, target, state, { roll: rollAttack(state) });
      lastEvent = results.length && results.every(result => result.missed) ? "ATTACK MISSED" : "";
      audio.play(results.some(result => result.rail?.kind.includes("CRASH")) ? "crash" : lastEvent ? "click" : "strike");
      if (results.some(result => result.rail?.echo)) audio.play("echo");
    } else if (executeUtility(state, actor, ability, target) === false) return;
    complete();
  }

  function click({ tile, point }) {
    if (!state) {
      if (briefing.click(point)) begin();
      return;
    }
    if (!actor) {
      if (contains(debriefControls.replay, point)) {
        begin(state.map.id, state.relics);
        return;
      }
      if (battleOutcome(state) === "VICTORY") {
        const index = debriefControls.relics.findIndex(rect => contains(rect, point));
        if (index >= 0) selectedRelicId = relicDraft[index];
        if (contains(debriefControls.continue, point)) continueCampaign();
      }
      return;
    }
    if (ability?.id === "beat-anchor" && point.y >= 22 && point.y <= 92 && point.x >= 20 && point.x < 1260) {
      const beat = 1 + Math.floor((point.x - 20) / (1240 / BEATS));
      if (executeUtility(state, actor, ability, beat)) {
        complete();
      }
      return;
    }
    if (!tile) {
      if (point.x >= 843 && point.x <= 1246 && point.y >= 205 && point.y < 370) {
        chooseSkill(Math.floor((point.y - 205) / 55) + 1);
      }
      return;
    }
    const occupant = state.units.find(unit => unit.hp > 0 && distance(unit, tile) === 0);
    const candidate = targets().find(option => distance(option, tile) === 0);
    if (candidate) {
      if (target === candidate) confirm();
      else target = candidate;
    } else if (occupant) {
      inspected = occupant;
    } else if (!undo) {
      const previous = { x: actor.x, y: actor.y, canalCompassReady: actor.canalCompassReady };
      if (moveUnit(state, actor, tile)) {
        undo = previous;
        inspected = undefined;
        if (!targets().includes(target)) target = undefined;
      }
    }
  }

  function continueCampaign() {
    const next = MAPS.find(map => map.id === state.map.id + 1);
    if (!next) return;
    begin(next.id, selectedRelicId ? [...state.relics, selectedRelicId] : state.relics);
  }

  function getView() {
    if (!state) return { ...briefing.view(), help };
    const phase = battleOutcome(state);
    const peeking = inspected && inspected !== actor;
    const prediction = target?.hp && actor && ability?.dmg ? forecast(actor, ability, target, state) : undefined;
    const plan = lastEvent || (phase === "DEFEAT" ? "DEFEAT  ·  ENTER TO RETRY" :
      ability?.id === "beat-anchor" ? "SELECT AN EMPTY BEAT" :
        actor ? actor.name.toUpperCase() + "  ·  " + (undo ? "ENTER CONFIRM / SPACE WAIT" : "SELECT TILE OR SKILL") : "");
    const overlays = actor ? battleOverlays(state, actor, ability, danger) : {};
    if (cursor || (target && !target.id)) overlays.targets = [cursor ?? target];
    return { state, phase, help, selectedId: (inspected ?? actor)?.id, targetId: target?.id,
      ability, forecast: prediction, overlays,
      skills: peeking ? undefined : equipped(actor), plan, forecastHint: phase === "DEFEAT" ? plan : undefined,
      relicDraft, selectedRelicId, parScore: parScoreForMap(state.map),
      hotkeys: "H HELP · M " + (audio.muted ? "UNMUTE" : "MUTE") };
  }

  function dispatch(action) {
    if (action.type === "mute") audio.toggleMute();
    else if (action.type === "help") help = !help;
    else if (help && action.type === "cancel") help = false;
    else if (!help) {
      switch (action.type) {
        case "skill":
          if (actor) chooseSkill(action.slot);
          else selectedRelicId = relicDraft[action.slot - 1];
          break;
        case "cycle": {
          const candidates = targets();
          const index = candidates.indexOf(target);
          if (candidates.length) target = candidates[index < 0 ? action.step < 0 ? candidates.length - 1 : 0 :
            (index + action.step + candidates.length) % candidates.length];
          break;
        }
        case "cursor": {
          if (!actor || ability) break;
          const [dx, dy] = action.direction;
          const origin = cursor ?? actor;
          const next = { x: origin.x + dx, y: origin.y + dy };
          if (inBounds(next)) cursor = next;
          break;
        }
        case "click": cursor = undefined; click(action); break;
        case "confirm":
          if (!state) begin();
          else if (actor && cursor) {
            const tile = cursor;
            cursor = undefined;
            click({ tile });
          } else if (actor) confirm();
          else if (battleOutcome(state) === "VICTORY") continueCampaign();
          else begin(state.map.id, state.relics);
          break;
        case "wait": if (actor) complete(); break;
        case "replay":
          if (state && battleOutcome(state) !== "BATTLE") begin(state.map.id, state.relics);
          break;
        case "undo": if (actor && undo) { Object.assign(actor, undo); undo = target = undefined; } break;
        case "danger": danger = !danger; break;
        case "cancel": ability = target = inspected = cursor = undefined; break;
      }
    }
    if (action.type === "click" || action.type === "skill") audio.play("click");
    draw(getView());
  }

  return { dispatch, getView };
}

const builder = Number.isInteger(sheet) ? sheetBuilders[sheet - 1] : undefined;
const controller = builder ? { getView: builder } : liveGame();
if (!builder) bindInput(canvas, controller);
const view = controller.getView();
window.__bellstrike = { sheet: builder ? sheet : null, get view() { return builder ? view : controller.getView(); }, controller };
draw(view);
