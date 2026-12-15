import { BEATS, CANVAS_WIDTH, RAIL_HEIGHT, censusFromData } from "../config.js";
import { MAPS } from "../data/maps.js";
import { ABILITIES, CLASSES, LOADOUT } from "../data/classes.js";
import { RELICS } from "../data/relics.js";
import { drawBoardBadges, tileCenter } from "./board.js";
import { drawUnit } from "./sprites.js";
import { forecastFormula, railArc } from "./annotations.js";

export const palette = {
  ink: "#161d27", panel: "#232c37", card: "#303a46", border: "#77674c",
  text: "#f5e7c9", muted: "#c8c0ae", gold: "#ffd585", echo: "#ddaaff",
  danger: "#f49392", ally: "#9cd4ec",
};
const railWidth = (CANVAS_WIDTH - 40) / BEATS;
const inspector = { x: 829, y: 100, w: 431, h: 528 };
const byAbility = new Map(ABILITIES.map(ability => [ability.id, ability]));
const eventColor = kind => ({ ECHO: palette.echo, CRASH: palette.danger, INTERCEPT: palette.ally })[kind] ?? palette.gold;
const beatX = beat => 20 + (beat - 0.5) * railWidth;

export function label(ctx, value, x, y, { size = 14, color = palette.text, weight = 500, align = "left", maxWidth } = {}) {
  ctx.font = weight + " " + size + "px system-ui, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  if (maxWidth) ctx.fillText(String(value), x, y, maxWidth);
  else ctx.fillText(String(value), x, y);
}

export function panel(ctx, x, y, w, h, fill = palette.panel, edge = palette.border) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (edge) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = edge;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
}

export function wrap(ctx, value, width) {
  const rows = [];
  let row = "";
  for (const word of value.split(/\s+/)) {
    const next = row ? row + " " + word : word;
    if (row && ctx.measureText(next).width > width) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}

function drawPath(ctx, points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

function ring(ctx, x, y, radius, color, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.stroke();
}

function pill(ctx, x, y, w, color, fill = color, height = 15) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, height, height / 2);
  ctx.fillStyle = fill;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
}

function forecastEvents(forecast) {
  const rail = forecast?.rail;
  if (!rail) return [];
  return [
    { beat: rail.from, kind: "SHUNT", unitId: forecast.targetId },
    { beat: rail.to, kind: rail.kind === "SLIDE" ? "SHUNT" : rail.kind, fromBeat: rail.from,
      unitId: ["CRASH", "INTERCEPT"].includes(rail.kind) ? undefined : forecast.targetId },
    ...(rail.echo ? [{ beat: rail.echo.beat, kind: "ECHO", fromBeat: rail.to, unitId: rail.echo.hits[0]?.id }] : []),
  ];
}

/** railEvents overrides forecast-derived markers with {beat,kind,fromBeat?,unitId?}. */
export function drawRail(ctx, view) {
  const { state } = view;
  const events = (view.railEvents ?? forecastEvents({ ...view.forecast, targetId: view.targetId }))
    .filter(event => event.beat >= 1 && event.beat <= BEATS);
  ctx.save();
  for (const [index, event] of events.entries()) {
    const unit = state.units.find(unit => unit.id === (event.unitId ?? state.track[event.beat]?.unitIds[0]) && unit.hp > 0);
    if (!unit) continue;
    const point = tileCenter(unit);
    const color = eventColor(event.kind);
    const busY = 98 + index * 4;
    const route = [[beatX(event.beat), 88], [beatX(event.beat), busY], [point.x, busY], [point.x, point.y - 22]];
    drawPath(ctx, route, "#10161e", 3);
    drawPath(ctx, route, color, 1.5);
    ring(ctx, point.x, point.y - 8, event.kind === "ECHO" ? 23 : 18, color);
  }
  panel(ctx, 0, 0, CANVAS_WIDTH, RAIL_HEIGHT, palette.ink);
  label(ctx, "BELLSTRIKE R2 · COLLISION RAIL", 22, 17, { size: 14, weight: 800, color: palette.gold });
  label(ctx, "ROUND " + state.round + "  /  MAP " + state.map.id + "  /  " + BEATS + "-BEAT RAIL", 1258, 17,
    { size: 11, weight: 700, color: palette.muted, align: "right" });
  for (let beat = 1; beat <= BEATS; beat++) {
    const x = beatX(beat);
    const token = state.track[beat];
    const bodies = token?.unitIds.map(id => state.units.find(unit => unit.id === id)).filter(unit => unit?.hp > 0) ?? [];
    const unit = bodies[0];
    const highlight = state.beat === beat || Boolean(unit && unit.id === view.selectedId);
    const color = highlight ? palette.gold : unit?.team === "enemy" ? palette.danger : unit ? palette.ally : palette.border;
    panel(ctx, x - railWidth / 2 + 2, 22, railWidth - 4, 70, highlight ? "#3b3641" : palette.panel,
      highlight ? palette.gold : palette.border);
    label(ctx, "B" + beat, x - railWidth / 2 + 7, 36, { size: 11, color, weight: 750 });
    ring(ctx, x, 47, 14, color, "#17222e");
    if (unit) drawUnit(ctx, unit.archetype, x, 47, 25,
      { shadow: false, alpha: events.some(event => event.beat === beat && event.ghost) ? 0.45 : 1 });
    else if (token?.anchor) label(ctx, "A", x, 51, { size: 12, color, align: "center" });
    const name = unit?.name === "Arch-Horologer Vesper" ? "Vesper" : unit?.name;
    label(ctx, name ?? (token?.anchor ? "Anchor" : "Open"), x, 72, { size: 11, weight: 700, color, align: "center" });
    if (unit && !events.some(event => event.beat === beat)) {
      const fixed = token.homeBeat === unit.anchoredBeat && !unit.anchorReleased;
      label(ctx, fixed ? "ANCHORED" : "SPD " + unit.spd + (bodies.length > 1 ? "  ×" + bodies.length : ""),
        x, 86, { size: 11, color: fixed ? palette.gold : palette.muted, align: "center" });
    }
  }
  for (const event of events) {
    const x = beatX(event.beat);
    const color = eventColor(event.kind);
    if (event.fromBeat && event.fromBeat !== event.beat) {
      railArc(ctx, beatX(event.fromBeat), x, event.kind);
    }
    if (event.kind === "ECHO") ring(ctx, x, 47, 17, color);
    if (event.kind.includes("CRASH") && !view.focusAttack) {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        drawPath(ctx, [[x + 13 * Math.cos(angle), 47 + 13 * Math.sin(angle)],
          [x + 20 * Math.cos(angle), 47 + 20 * Math.sin(angle)]], color, 2);
      }
    }
    ctx.font = "800 12px system-ui, sans-serif";
    const width = ctx.measureText(event.kind).width + 12;
    pill(ctx, x - width / 2, 75, width, color);
    label(ctx, event.kind, x, 87, { size: 12, weight: 800, color: "#141922", align: "center" });
  }
  ctx.restore();
  drawBoardBadges(ctx, view);
}

function drawBriefing(ctx, view, x, y, w) {
  const { state } = view;
  const deployed = new Set(state.units.filter(unit => unit.team === "ally").map(unit => unit.archetype));
  const alt = view.loadoutVariants ?? {};
  label(ctx, "SQUAD · " + deployed.size + " DEPLOYED · ALT SLOTS 2 / 3", x + 16, y + 66,
    { size: 13, weight: 750, color: palette.gold });
  CLASSES.forEach((hero, i) => {
    const left = x + 15 + (i % 4) * 101;
    const top = y + 77 + Math.floor(i / 4) * 92;
    const active = deployed.has(hero.id);
    panel(ctx, left, top, 98, 87, palette.card, active ? palette.gold : palette.border);
    drawUnit(ctx, hero.id, left + 48, top + 24, 35);
    if (active) label(ctx, "✓", left + 88, top + 16, { size: 13, align: "right", color: palette.gold });
    label(ctx, hero.name, left + 48, top + 52, { size: 12, weight: 750, align: "center" });
    LOADOUT[hero.id].variants.forEach(({ id, replacesSlot }, index) =>
      label(ctx, byAbility.get(id).name, left + 49, top + 68 + 14 * index, { size: 11, align: "center",
        maxWidth: 92, color: alt[hero.id]?.[replacesSlot] === id ? palette.gold : "#dfd8c8" }));
  });
  label(ctx, "MAP " + state.map.id + " CONTRACT", x + 16, y + 277,
    { size: 12, weight: 800, color: palette.gold });
  label(ctx, state.map.objective, x + 16, y + 296, { size: 13 });
  if (state.map.mechanics?.includes("bell-quake")) {
    pill(ctx, x + 14, y + 303, w - 28, "#dc5069", "#341e2b", 23);
    label(ctx, "BELL-QUAKE: ALL TOKENS +1 AT ROUND START", x + 24, y + 319,
      { size: 12, weight: 750, color: palette.danger });
  }
  label(ctx, "CAMPAIGN", x + 16, y + 349, { size: 12, weight: 800, color: palette.gold });
  MAPS.forEach((map, i) => {
    const left = x + 15 + (i % 6) * 68;
    const top = y + 360 + Math.floor(i / 6) * 32;
    const active = map.id === state.map.id;
    panel(ctx, left, top, 62, 27, active ? "#594832" : palette.ink, active ? palette.gold : palette.border);
    const boss = map.roster.some(entry => entry.id === "vesper");
    const mark = view.clearedMaps?.includes(map.id) ? "✓ " : "";
    label(ctx, mark + map.id, left + (boss ? 4 : 31), top + 18, { size: 11, weight: 750, align: boss ? "left" : "center" });
    if (boss) label(ctx, "BOSS", left + 59, top + 18, { size: 11, align: "right", color: palette.gold, weight: 750 });
  });
  panel(ctx, x + 15, y + 473, w - 30, 34, palette.ink);
  label(ctx, view.plan ?? "ENTER  ·  DEPLOY SQUAD", x + w / 2, y + 495,
    { size: 13, weight: 800, align: "center", color: palette.gold });
}

/** BRIEFING accepts loadoutVariants keyed by class id and then slot. */
export function drawInspector(ctx, view) {
  const { state } = view;
  const { x, y, w, h } = inspector;
  const unit = state.units.find(unit => unit.id === view.selectedId);
  ctx.save();
  panel(ctx, x, y, w, h);
  label(ctx, state.map.name, x + 16, y + 25, { size: 20, weight: 750, color: palette.gold });
  label(ctx, "PAR " + state.map.par + "   /   CAP " + state.map.cap, x + w - 16, y + 46,
    { size: 11, weight: 700, align: "right", color: palette.muted });
  if (view.phase?.toUpperCase() === "BRIEFING") {
    drawBriefing(ctx, view, x, y, w);
    ctx.restore();
    return;
  }
  if (!view.phase || view.phase === "BATTLE") {
    panel(ctx, x + 13, y + 30, w - 150, 24, "#121923", palette.gold);
    label(ctx, "OBJ: " + state.map.objective, x + 21, y + 47,
      { size: 14, weight: 800, maxWidth: w - 166, color: "#fff5d5" });
  }
  if (unit) {
    drawUnit(ctx, unit.archetype, x + 47, y + 77, 54);
    label(ctx, unit.pilot ?? unit.name, x + 86, y + 71, { size: 19, weight: 750 });
    label(ctx, unit.name.toUpperCase() + "   •   HP " + unit.hp + "/" + unit.maxHp +
      "   •   MV " + unit.mv + "   •   SPD " + unit.spd + "   •   ARM " + unit.arm,
    x + 86, y + 91, { size: 11, color: palette.muted });
    const defaults = unit.skills ?? Object.values(LOADOUT[unit.archetype]?.slots ?? {}).map(id => byAbility.get(id));
    for (const [i, ability] of (view.skills ?? defaults).slice(0, 3).entries()) {
      const row = y + 105 + i * 55;
      const active = view.ability?.id === ability.id;
      panel(ctx, x + 14, row, w - 28, 51, palette.card, active ? palette.gold : palette.border);
      label(ctx, "[" + (ability.replacesSlot ?? ability.slot ?? i + 1) + "]  " + ability.name,
        x + 24, row + 17, { size: 14, weight: 700, color: active ? palette.gold : palette.text });
      const stats = [ability.dmg && ability.dmg + " DMG", ability.maxRange && "RNG " + ability.minRange + "–" + ability.maxRange,
        ability.shunt && "SHUNT " + (ability.shunt > 0 ? "+" : "") + ability.shunt, ability.cooldown && "CD " + ability.cooldown].filter(Boolean);
      label(ctx, stats.join("  ·  "), x + w - 24, row + 17, { size: 11, align: "right", color: palette.muted });
      ctx.font = "500 11px system-ui, sans-serif";
      wrap(ctx, ability.effect ?? "", w - 51).slice(0, 2).forEach((line, index) =>
        label(ctx, line, x + 24, row + 33 + index * 12, { size: 11, color: palette.muted }));
    }
    const passive = unit.mimicPassive ?? unit.passive;
    if (passive) {
      label(ctx, (unit.mimicPassive ? "MIMIC: " : "PASSIVE  ·  ") + passive.name, x + 16, y + 286,
        { size: 12, weight: 750, color: palette.gold });
      ctx.font = "500 11px system-ui, sans-serif";
      wrap(ctx, passive.effect, w - 32).slice(0, 2).forEach((line, i) =>
        label(ctx, line, x + 16, y + 301 + 12 * i, { size: 11, color: palette.muted }));
    }
  }
  label(ctx, "TELEGRAPHED INTENTS", x + 16, y + 330, { size: 12, weight: 750, color: palette.danger });
  const intents = [...(state.intents ?? [])].sort((a, b) => a.beat - b.beat);
  if (!intents.length) label(ctx, "No active telegraphs", x + 16, y + 350, { size: 12, color: palette.muted });
  intents.slice(0, 8).forEach((intent, index) => {
    const summary = intent.label ?? intent.name;
    label(ctx, "B" + intent.beat + "  " + summary + (intent.broken ? "  ·  BROKEN" : ""), x + 16, y + 349 + index * 17,
      { size: 11, color: intent.broken ? palette.muted : palette.text, weight: 650 });
  });
  if (state.relics?.length && intents.length < 7) {
    const held = RELICS.filter(relic => state.relics.includes(relic.id));
    const width = (w - 32) / Math.min(held.length, 3);
    held.slice(0, 3).forEach((relic, i) => {
      panel(ctx, x + 16 + i * width, y + h - 72, width - 4, 23, palette.ink);
      label(ctx, relic.glyph + " " + relic.name, x + 23 + i * width, y + h - 56,
        { size: 12, weight: 700, color: palette.gold, maxWidth: width - 17 });
    });
  }
  panel(ctx, x + 14, y + h - 42, w - 28, 28, palette.ink);
  label(ctx, view.chaseLine ?? (view.plan ? "PLAN  ·  " + view.plan : state.map.objective), x + 24, y + h - 24,
    { size: 12, weight: 650, color: palette.gold });
  ctx.restore();
}

/** forecast is the return value from engine/combat.forecast(). */
export function drawForecast(ctx, view) {
  ctx.save();
  panel(ctx, 20, 635, CANVAS_WIDTH - 40, 49, palette.ink);
  const forecast = view.forecast;
  if (forecast) {
    forecastFormula(ctx, forecast, view.focusAttack);
    label(ctx, (forecast.totalDamage ?? forecast.damage) + " DMG", 1244, 662,
      { size: 27, weight: 850, align: "right", color: palette.gold });
    label(ctx, (forecast.after <= 0 ? "LETHAL · " : "") + forecast.hit + "% HIT", 1244, 678,
      { size: 12, weight: 800, align: "right", color: forecast.after <= 0 ? palette.danger : palette.text });
  } else {
    label(ctx, view.forecastHint ?? "SHUNT → CRASH / INTERCEPT / ECHO / CLOCKOUT", 32, 664,
      { size: 14, weight: 700, color: palette.gold });
  }
  ctx.restore();
}

export function drawFooter(ctx, view) {
  const { state } = view;
  const counts = censusFromData();
  const living = team => state.units.filter(unit => unit.team === team && unit.hp > 0).length;
  const census = "BELLSTRIKE R2 | " + counts.classes + " CLASSES - " + counts.abilities + " ABILITIES - " +
    counts.enemies + " ENEMIES + TWIN-BEAT BOSS - " + counts.maps + " MAPS - " + counts.relics + " RELICS";
  const status = "MAP " + state.map.id + "/" + MAPS.length + " " + state.map.name.toUpperCase() + " · " +
    (view.phase ?? "BATTLE").toUpperCase() + " | " + living("ally") + " ALLIES · " + living("enemy") + " ENEMIES";
  ctx.save();
  panel(ctx, 0, 689, CANVAS_WIDTH, 31, "#151c25");
  const summary = census + " | " + status;
  const keys = view.hotkeys ? " | " + view.hotkeys : "";
  const style = { size: 11, weight: 750, color: palette.text };
  label(ctx, summary + keys, 20, 708, { ...style, maxWidth: CANVAS_WIDTH - 40 });
  ctx.restore();
}
