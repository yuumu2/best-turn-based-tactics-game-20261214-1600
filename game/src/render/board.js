import { BOARD_X, BOARD_Y, BOARD_WIDTH, BOARD_HEIGHT, TILE_SIZE } from "../config.js";
import { drawProp, drawUnit } from "./sprites.js";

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
  ctx.fillStyle = "#10182066";
  ctx.fillRect(x, y + side - 5, side, 5);
  ctx.fillRect(x + side - 2, y, 2, side);
  ctx.fillStyle = tile.type === "chasm" ? "#664942" : edge;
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
  } else {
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

function arrow(ctx, from, to, color, dash = []) {
  if (!from || !to || (from.x === to.x && from.y === to.y)) return;
  const a = tileCenter(from);
  const b = tileCenter(to);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const end = { x: b.x - dx * 18, y: b.y - dy * 18 };
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x + dx * 18, a.y + dy * 18);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(end.x - dx * 9 - dy * 5, end.y - dy * 9 + dx * 5);
  ctx.lineTo(end.x - dx * 9 + dy * 5, end.y - dy * 9 - dx * 5);
  ctx.closePath();
  ctx.fill();
}

function drawToken(ctx, unit, selected, targeted) {
  const { x, y } = tileCenter(unit);
  const accent = unit.team === "ally" ? "#91c7e0" : "#eb8582";
  ctx.fillStyle = "#141c27";
  ctx.strokeStyle = selected ? "#ffda83" : targeted ? "#fb8a78" : accent;
  ctx.lineWidth = selected || targeted ? 2.5 : 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawUnit(ctx, unit.archetype ?? unit.kind ?? unit.id, x, y - 5, 44, { flip: unit.team === "enemy" });
  const width = 46;
  const maxHp = unit.maxHp ?? unit.hp;
  ctx.fillStyle = "#171c25";
  ctx.fillRect(x - width / 2, y + 19, width, 13);
  ctx.fillStyle = accent;
  ctx.fillRect(x - width / 2, y + 29, width * Math.min(1, unit.hp / maxHp), 2);
  ctx.font = "700 11px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff0d2";
  ctx.fillText(unit.hp + "/" + maxHp, x, y + 28);
  ctx.textAlign = "left";
}

/**
 * Shared view: { state, selectedId?, targetId?, ability?, forecast?,
 * overlays?: { move?, range?, danger?, targets? }, gridEffects?, railEvents?,
 * phase?, plan?, relicDraft?, parScore?, roundsUsed? }.
 * state is the engine battle state. Overlays contain {x,y} tiles, and
 * gridEffects contain {kind,from,to} in tile coordinates. Draw the board
 * first, then the HUD, then the debrief when active.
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
  overlay(ctx, overlays.move, "#58b9df35", "#7bc4df93", 5);
  overlay(ctx, overlays.range, "#efc46620", "#eec465a0", 8);
  overlay(ctx, overlays.targets ?? (target ? [target] : []), "#ffd89728", "#ffe3a0", 4);
  const danger = new Map((overlays.danger ?? []).map(tile => [tile.x + "," + tile.y, tile]));
  overlay(ctx, danger.values(), "#df455332", "#e66979a8", 2);
  for (const tile of state.grid) {
    if (!["pillar", "brazier", "chimePad"].includes(tile.type)) continue;
    const { x, y } = tileCenter(tile);
    drawProp(ctx, tile.type, x, y);
  }
  for (const intent of state.intents ?? []) {
    if (intent.broken || intent.resolved) continue;
    arrow(ctx, intent.origin ?? units.find(unit => unit.id === intent.actorId), intent.target, "#f18586c7", [4, 5]);
  }
  for (const effect of gridEffects) {
    if (effect.kind === "afterimage") {
      const { x, y } = tileCenter(effect.from);
      drawUnit(ctx, effect.from.archetype, x - 10, y - 9, 44, { alpha: 0.35, flip: true, shadow: false });
      continue;
    }
    arrow(ctx, effect.from, effect.to, effect.kind === "echo" ? "#d5a2ff" : "#ffdc87", effect.kind === "shunt" ? [7, 4] : []);
  }
  for (const unit of units) drawToken(ctx, unit, unit.id === view.selectedId, unit.id === view.targetId);
  ctx.restore();
}
