import { BOARD_X, BOARD_Y, BOARD_WIDTH, BOARD_HEIGHT, TILE_SIZE } from "../config.js";
import { drawProp, drawUnit } from "./sprites.js";
import { terrainRules } from "./annotations.js";

const heights = [
  ["#214453", "#254b5a", "#326173"],
  ["#35444a", "#3b4a4f", "#59656a"],
  ["#5b5950", "#626056", "#89816c"],
];

export const tileCenter = ({ x, y }) => ({
  x: BOARD_X + (x + 0.5) * TILE_SIZE,
  y: BOARD_Y + (y + 0.5) * TILE_SIZE,
});

function origin(tile) {
  const { x, y } = tileCenter(tile);
  return { x: x - TILE_SIZE / 2, y: y - TILE_SIZE / 2 };
}

function drawTile(ctx, tile) {
  const { x, y } = origin(tile);
  const side = TILE_SIZE;
  const [dark, light, edge] = heights[tile.elevation] ?? heights[1];
  ctx.fillStyle = tile.type === "chasm" ? "#131b24" : (tile.x + tile.y) % 2 ? light : dark;
  ctx.fillRect(x, y, side, side);
  const depth = tile.elevation === 2 ? 8 : 5;
  ctx.fillStyle = tile.elevation === 2 ? "#151826a6" : "#10182066";
  ctx.fillRect(x, y + side - depth, side, depth);
  ctx.fillRect(x + side - 2, y, 2, side);
  ctx.fillStyle = tile.type === "chasm" ? "#664942" : tile.elevation === 2 ? "#a99b77" : edge;
  ctx.fillRect(x + 1, y + 1, side - 3, tile.elevation === 2 ? 4 : 2);
  ctx.fillRect(x + 1, y + 3, 1, side - 8);
  const seed = tile.x * 17 + tile.y * 31;
  ctx.fillStyle = tile.type === "canal" ? "#9addf124" : "#f7e4b619";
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
  } else if (tile.elevation !== 1) {
    ctx.font = "600 11px monospace";
    ctx.fillStyle = "#eee0bbab";
    ctx.fillText("H" + tile.elevation, x + 5, y + 15);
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
    ctx.fillStyle = "#ffcf70";
    ctx.fillRect(x - 20, y - 32, 40, 13);
    ctx.font = "800 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#261e20";
    ctx.fillText("BOSS", x, y - 22);
    ctx.textAlign = "left";
  }
  const accent = unit.team === "ally" ? "#91c7e0" : "#eb8582";
  ctx.fillStyle = "#141c27";
  ctx.strokeStyle = selected ? "#ffda83" : targeted ? "#fb8a78" : accent;
  ctx.lineWidth = selected || targeted ? 2.5 : 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawUnit(ctx, unit.archetype ?? unit.kind ?? unit.id, x, y - 5, 44, { flip: unit.team === "enemy" });
  if (unit.mimicPassive) {
    ctx.fillStyle = "#241b32";
    ctx.fillRect(x - 23, y - 33, 46, 13);
    ctx.font = "800 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e5c1ff";
    ctx.fillText("MIMIC", x, y - 22);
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
  ctx.fillStyle = "#ffc14c55";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffda77";
  ctx.stroke();
  arrow(ctx, actor, target, "#332225", [], 8, 20, 18);
  arrow(ctx, actor, target, "#ffda68", [], 5, 20, 18);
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
  const height = 19;
  const gap = 3;
  const clearance = 38; // The longest impact rays extend 33px from the tile center.
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "center";
  for (const { unitId, kind, amount } of badges) {
    const unit = units.find(unit => unit.id === unitId);
    if (!unit) continue;
    const point = tileCenter(unit);
    const index = stacks.get(unitId) ?? 0;
    stacks.set(unitId, index + 1);
    const prefix = kind === "Direct" ? "-" : kind.toUpperCase() + " -";
    const text = prefix + amount;
    const width = Math.ceil(ctx.measureText(text).width) + 14;
    const x = Math.max(BOARD_X + width / 2, Math.min(point.x, BOARD_X + BOARD_WIDTH - width / 2));
    const offset = clearance + index * (height + gap);
    const y = unit.y === 0 ? point.y + offset : point.y - offset - height;
    ctx.fillStyle = "#141922";
    ctx.fillRect(x - width / 2, y, width, height);
    ctx.strokeStyle = badgeColors[kind] ?? "#f5e7c9";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - width / 2, y, width, height);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillText(text, x, y + 14);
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
  for (const tile of state.grid) drawTile(ctx, tile);
  const bordered = new Set([...(overlays.move ?? []), ...(overlays.danger ?? [])].map(tile => tile.x + "," + tile.y));
  const range = overlays.range?.filter(tile => !bordered.has(tile.x + "," + tile.y));
  overlay(ctx, overlays.move, "#58b9df55", "#7bc4df93", 5);
  overlay(ctx, range, "#efc46616", view.focusAttack ? "#eec46560" : "#eec465a0", 8);
  overlay(ctx, overlays.targets ?? (target ? [target] : []), "#ffd89728", "#ffe3a0", 4);
  const danger = new Map((overlays.danger ?? []).map(tile => [tile.x + "," + tile.y, tile]));
  for (const tile of danger.values()) {
    const { x, y } = origin(tile);
    ctx.fillStyle = "#ff8995";
    for (const dx of [3, TILE_SIZE - 3]) for (const dy of [3, TILE_SIZE - 3]) {
      ctx.fillRect(x + dx, y + dy, dx === 3 ? 9 : -9, dy === 3 ? 3 : -3);
      ctx.fillRect(x + dx, y + dy, dx === 3 ? 3 : -3, dy === 3 ? 9 : -9);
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
    const color = intent.support ? "#9ce4db" : "#ff8596";
    if (moved) arrow(ctx, actor, from, color + "83", [3, 4], 1.5, 17, 0);
    arrow(ctx, from, intent.target, color + "d0", [5, 4], 2, moved ? 0 : 18);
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
  const damage = new Map();
  for (const badge of view.boardBadges ?? []) damage.set(badge.unitId, (damage.get(badge.unitId) ?? 0) + badge.amount);
  for (const unit of units) drawToken(ctx, unit, unit.id === view.selectedId, unit.id === view.targetId, damage.get(unit.id) ?? 0);
  ctx.restore();
}
