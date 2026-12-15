import { BOARD_X, BOARD_Y, BOARD_WIDTH, BOARD_HEIGHT, TILE_SIZE, GRID_COLS } from "../config.js";
import { drawProp, drawUnit } from "./sprites.js";
import { terrainRules, previewDamageByUnit, drawLethal } from "./annotations.js";

// Each elevation has two paving tones and a sun-facing bevel.
const palettes = {
  3: [
    ["#23b6ce", "#36c4d8", "#91f1ef"],
    ["#9cabb1", "#adbbbd", "#dee6df"],
    ["#e7ba7e", "#f1cd96", "#fff1cb"],
  ],
  5: [
    ["#2476c4", "#308bd7", "#87d6ff"],
    ["#91a9c0", "#a5bbcd", "#d7e7ef"],
    ["#eee2c1", "#f8ecd0", "#fffbea"],
  ],
  18: [
    ["#147ca5", "#228eb3", "#78d7ec"],
    ["#b6bfc8", "#c6cfd4", "#edf4f5"],
    ["#efcf80", "#f3db99", "#fff5cc"],
  ],
};

export const tileCenter = ({ x, y }) => ({
  x: BOARD_X + (x + 0.5) * TILE_SIZE,
  y: BOARD_Y + (y + 0.5) * TILE_SIZE,
});

function origin(tile) {
  const { x, y } = tileCenter(tile);
  return { x: x - TILE_SIZE / 2, y: y - TILE_SIZE / 2 };
}

function drawTile(ctx, tile, heights, grid) {
  const { x, y } = origin(tile);
  const side = TILE_SIZE;
  const [dark, light, edge] = heights[tile.elevation] ?? heights[1];
  ctx.fillStyle = "#52616a";
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = tile.type === "chasm" ? "#131b24" : (tile.x + tile.y) % 2 ? light : dark;
  ctx.fillRect(x + 1, y + 1, side - 2, side - 2);
  ctx.fillStyle = "#3f3d493d";
  ctx.fillRect(x + 1, y + side - 4, side - 2, 3);
  ctx.fillRect(x + side - 3, y + 1, 2, side - 5);
  ctx.fillStyle = tile.type === "chasm" ? "#664942" : edge;
  ctx.fillRect(x + 1, y + 1, side - 3, 2);
  ctx.fillRect(x + 1, y + 3, 2, side - 7);
  const seed = tile.x * 17 + tile.y * 31;
  ctx.fillStyle = tile.type === "canal" ? "#cfffff68" : "#52453225";
  for (let i = 0; i < 5; i++) {
    const dx = 6 + ((seed + i * 23) % 46);
    const dy = 10 + ((seed + i * 17) % 43);
    ctx.fillRect(x + dx, y + dy, tile.type === "canal" ? 11 : 3 + (i % 3), 1);
  }
  if (tile.type === "chasm") {
    ctx.fillStyle = "#0b111b";
    ctx.fillRect(x + 5, y + 9, side - 11, side - 16);
    ctx.fillStyle = "#b3826450";
    for (let i = 8; i < side - 8; i += 8) ctx.fillRect(x + i, y + 6, 2, 9 + i % 5);
  } else if (tile.type === "canal") {
    ctx.strokeStyle = "#d9ffff8c";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const left = x + 6 + (seed + 13 * i) % 30;
      const top = y + 14 + i * 16;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.bezierCurveTo(left + 6, top - 5, left + 13, top + 4, left + 22, top - 1);
      ctx.stroke();
    }
  }
  // Northwest light casts a stepped shadow onto lower paving to the east and south.
  const index = tile.y * GRID_COLS + tile.x;
  const west = tile.x > 0 ? grid[index - 1].elevation - tile.elevation : 0;
  const north = tile.y > 0 ? grid[index - GRID_COLS].elevation - tile.elevation : 0;
  for (const [depth, shade] of [[7, "#192b452b"], [4, "#192b453b"], [2, "#17233757"]]) {
    ctx.fillStyle = shade;
    if (west > 0) ctx.fillRect(x, y, depth * west, side);
    if (north > 0) ctx.fillRect(x, y, side, depth * north);
  }
}

function overlay(ctx, tiles, fill, stroke, inset) {
  for (const tile of tiles ?? []) {
    const { x, y } = origin(tile);
    const edge = TILE_SIZE - inset * 2;
    ctx.fillStyle = fill;
    ctx.fillRect(x + inset, y + inset, edge, edge);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + inset + 0.5, y + inset + 0.5, edge - 1, edge - 1);
  }
}

function arrow(ctx, from, to, color, dash = [], width = 2, startGap = 18, endGap = 18) {
  if (!from || !to || (from.x === to.x && from.y === to.y)) return;
  const a = tileCenter(from);
  const b = tileCenter(to);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const end = { x: b.x - dx * endGap, y: b.y - dy * endGap };
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x + dx * startGap, a.y + dy * startGap);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  const length = width * 2 + 5;
  const wing = width + 3;
  ctx.lineTo(end.x - dx * length - dy * wing, end.y - dy * length + dx * wing);
  ctx.lineTo(end.x - dx * length + dy * wing, end.y - dy * length - dx * wing);
  ctx.closePath();
  ctx.fill();
}

function drawToken(ctx, unit, selected, targeted, previewDamage) {
  const { x, y } = tileCenter(unit);
  if (unit.archetype === "vesper") {
    ctx.beginPath();
    ctx.arc(x, y - 2, 27, 0, 2 * Math.PI);
    ctx.strokeStyle = "#ffcf70";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const accent = unit.team === "ally" ? "#1584ff" : "#f02a49";
  ctx.fillStyle = "#0f1c32a8";
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 16, 29, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#132137";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 28, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (selected || targeted) {
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 31, 16, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = selected ? "#ffe668" : "#fff0a6";
    ctx.stroke();
  }
  drawUnit(ctx, unit.archetype ?? unit.kind ?? unit.id, x, y - 6, 60, { flip: unit.team === "enemy", shadow: false });
  if (unit.mimicPassive || unit.archetype === "vesper") {
    ctx.fillStyle = unit.mimicPassive ? "#241b32" : "#ffcf70";
    ctx.fillRect(x - 23, y - 37, 46, 13);
    ctx.font = "800 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = unit.mimicPassive ? "#e5c1ff" : "#261e20";
    ctx.fillText(unit.mimicPassive ? "MIMIC" : "BOSS", x, y - 27);
  }
  const width = previewDamage ? 54 : 46;
  const maxHp = unit.maxHp ?? unit.hp;
  // Cap the visual drain at current HP, even when the forecast includes overkill.
  const remaining = Math.max(0, unit.hp - previewDamage);
  ctx.fillStyle = "#171c25";
  ctx.fillRect(x - width / 2, y + 17, width, 15);
  const left = x - width / 2;
  const kept = width * remaining / maxHp;
  ctx.fillStyle = accent;
  ctx.fillRect(left, y + 28, kept, 4);
  if (previewDamage) {
    ctx.fillStyle = remaining ? "#ffb450" : "#ff524e";
    ctx.fillRect(left + kept, y + 28, width * (unit.hp - remaining) / maxHp, 4);
  }
  ctx.font = "700 11px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff0d2";
  ctx.fillText(previewDamage ? unit.hp + "->" + remaining : unit.hp + "/" + maxHp, x, y + 27);
  ctx.textAlign = "left";
}

function drawImpact(ctx, view, units, target) {
  const actor = units.find(unit => unit.id === view.selectedId);
  if (!actor || !target) return;
  const { x, y } = tileCenter(target);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const angle = Math.PI * i / 12;
    const radius = i % 2 ? 21 : 33;
    ctx.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fillStyle = "#ffb600a8";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fff48a";
  ctx.stroke();
  arrow(ctx, actor, target, "#332225", [], 8, 20, 18);
  arrow(ctx, actor, target, "#ffda68", [], 5, 20, 18);
  arrow(ctx, actor, target, "#ffffff", [], 2, 20, 20);
}

const badgeColors = { Direct: "#ffdb74", Crash: "#ff8890", Intercept: "#8ce5fc", Echo: "#ddaaff" };

export function drawBoardBadges(ctx, view) {
  const badges = view.boardBadges;
  if (!badges?.length) return;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.textBaseline = "alphabetic";
  const units = view.state.units.filter(unit => unit.hp > 0);
  const stacks = new Map();
  const height = 24;
  const gap = 3;
  const clearance = 38; // The longest impact rays extend 33px from the tile center.
  ctx.font = "800 15px system-ui";
  ctx.textAlign = "center";
  for (const [id, damage] of previewDamageByUnit(view)) {
    const unit = units.find(candidate => candidate.id === id);
    if (unit && damage >= unit.hp) drawLethal(ctx, tileCenter(unit));
  }
  for (const { unitId, kind, amount } of badges) {
    const unit = units.find(unit => unit.id === unitId);
    if (!unit) continue;
    const point = tileCenter(unit);
    const index = stacks.get(unitId) ?? 0;
    stacks.set(unitId, index + 1);
    const prefix = kind === "Direct" ? "-" : kind.toUpperCase() + " -";
    const text = prefix + amount;
    const width = Math.ceil(ctx.measureText(text).width) + 18;
    const x = Math.max(BOARD_X + width / 2, Math.min(point.x, BOARD_X + BOARD_WIDTH - width / 2));
    const offset = clearance + index * (height + gap);
    const y = unit.y === 0 ? point.y + offset : point.y - offset - height;
    ctx.fillStyle = "#10152683";
    ctx.fillRect(x - width / 2 + 3, y + 4, width, height);
    ctx.fillStyle = "#141922";
    ctx.fillRect(x - width / 2, y, width, height);
    ctx.strokeStyle = badgeColors[kind] ?? "#f5e7c9";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - width / 2, y, width, height);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillText(text, x, y + 17);
  }
  ctx.restore();
}

/**
 * Shared view: { state, selectedId?, targetId?, ability?, forecast?,
 * overlays?: { move?, range?, danger?, targets? }, gridEffects?, railEvents?,
 * phase?, plan?, relicDraft?, parScore?, roundsUsed? }.
 * state is the engine battle state. Overlays contain {x,y} tiles, and
 * gridEffects contain {kind,from,to} in tile coordinates. Draw the board
 * first, then the HUD. drawRail finishes the board with opaque damage badges.
 */
export function renderFrame(ctx, view) {
  const { state, overlays = {}, gridEffects = [] } = view;
  const units = state.units.filter(unit => unit.hp > 0);
  const target = units.find(unit => unit.id === view.targetId);
  ctx.save();
  ctx.fillStyle = "#1d242e";
  ctx.fillRect(BOARD_X - 5, BOARD_Y - 4, BOARD_WIDTH + 10, BOARD_HEIGHT + 8);
  ctx.strokeStyle = "#84704c";
  ctx.strokeRect(BOARD_X - 3.5, BOARD_Y - 2.5, BOARD_WIDTH + 7, BOARD_HEIGHT + 5);
  const heights = palettes[state.map.id] ?? palettes[3];
  for (const tile of state.grid) drawTile(ctx, tile, heights, state.grid);
  const bordered = new Set([...(overlays.move ?? []), ...(overlays.danger ?? [])].map(tile => tile.x + "," + tile.y));
  const range = overlays.range?.filter(tile => !bordered.has(tile.x + "," + tile.y));
  overlay(ctx, overlays.move, "#087ce566", "#195eaccc", 5);
  overlay(ctx, range, "#ffdc6324", view.focusAttack ? "#97601777" : "#a76c16bf", 8);
  overlay(ctx, overlays.targets ?? (target ? [target] : []), "#ffd89728", "#ffe3a0", 4);
  const danger = new Map((overlays.danger ?? []).map(tile => [tile.x + "," + tile.y, tile]));
  for (const tile of danger.values()) {
    const { x, y } = origin(tile);
    const softened = Boolean(view.boardBadges?.length);
    const length = softened ? 6 : 9;
    const thickness = softened ? 2 : 3;
    ctx.fillStyle = softened ? "#ff6e7a8c" : "#ff526f";
    for (const dx of [3, TILE_SIZE - 3]) for (const dy of [3, TILE_SIZE - 3]) {
      ctx.fillRect(x + dx, y + dy, dx === 3 ? length : -length, dy === 3 ? thickness : -thickness);
      ctx.fillRect(x + dx, y + dy, dx === 3 ? thickness : -thickness, dy === 3 ? length : -length);
    }
  }
  for (const tile of state.grid) {
    if (!["pillar", "brazier", "chimePad"].includes(tile.type)) continue;
    const { x, y } = tileCenter(tile);
    drawProp(ctx, tile.type, x, y);
  }
  for (const intent of view.focusAttack ? [] : state.intents ?? []) {
    if (intent.broken || intent.resolved) continue;
    const actor = units.find(unit => unit.id === intent.actorId);
    if (!actor) continue;
    const from = intent.origin ?? actor;
    const moved = from.x !== actor.x || from.y !== actor.y;
    const soft = view.boardBadges?.length && !intent.support;
    const color = intent.support ? "#9ce4db" : soft ? "#ff7082" : "#ff8596";
    if (moved) arrow(ctx, actor, from, color + "83", [3, 4], 1.5, 17, 0);
    arrow(ctx, from, intent.target, color + (soft ? "99" : "d0"), [5, 4], soft ? 1.5 : 2, moved ? 0 : 18);
  }
  for (const effect of gridEffects) {
    if (effect.kind === "afterimage") {
      const { x, y } = tileCenter(effect.from);
      drawUnit(ctx, effect.from.archetype, x - 10, y - 9, 44, { alpha: 0.35, flip: true, shadow: false });
      continue;
    }
    arrow(ctx, effect.from, effect.to, effect.kind === "echo" ? "#d5a2ff" : "#ffdc87", effect.kind === "shunt" ? [7, 4] : []);
  }
  if (view.boardBadges?.length) drawImpact(ctx, view, units, target);
  terrainRules(ctx, view, units, tileCenter);
  const damage = previewDamageByUnit(view);
  for (const unit of units) drawToken(ctx, unit, unit.id === view.selectedId, unit.id === view.targetId, damage.get(unit.id) ?? 0);
  ctx.restore();
}
