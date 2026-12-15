import { BOARD_X, BOARD_Y, BOARD_WIDTH, BOARD_HEIGHT } from "../config.js";

const colors = { SHUNT: "#ffd585", CRASH: "#ff9294", INTERCEPT: "#8ce5fc", ECHO: "#ddaaff" };

export function previewDamageByUnit(view) {
  const damage = new Map();
  for (const badge of view.boardBadges ?? []) {
    damage.set(badge.unitId, (damage.get(badge.unitId) ?? 0) + badge.amount);
  }
  // Preview both participants in the cover's first impact. Later bump-chain hits
  // belong to subsequent collisions and are outside this frame.
  const rail = view.forecast?.rail;
  if (view.focusAttack && rail?.kind === "CRASH") {
    const occupant = view.state.track[rail.to];
    for (const id of occupant?.unitIds ?? []) {
      const impact = view.forecast.events.find(event => event.targetId === id && event.bucket === "Crash");
      if (impact && !damage.has(id)) damage.set(id, impact.amount);
    }
  }
  return damage;
}

export function drawLethal(ctx, point) {
  const x = point.x + (point.x + 102 < BOARD_X + BOARD_WIDTH ? 66 : -66);
  const y = point.y - 8;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 33, y - 11, 66, 22, 10);
  ctx.fillStyle = "#b20e33";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffead2";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LETHAL", x, y + 5);
  ctx.restore();
}

const rules = [
  ["brazier", "6 DMG · +1 SHUNT", "#ffc18a"],
  ["chimePad", "PAD +1 SHUNT", "#f7d98c"],
  ["pillar", "COVER -2", "#eee3ce"],
  ["terrace", "H2 +3 DMG", "#ffdf93"],
  ["canal", "H0 2 MV", "#a4dfed"],
];

function overlaps(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 3 &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2 + 3;
}

// Keep the rule on its representative tile. Wide prop labels can extend into clear neighboring space.
export function terrainRules(ctx, view, units, center) {
  const exclusions = units.map(unit => ({ ...center(unit), width: 58, height: 63 }));
  for (const unit of units) {
    const stack = view.boardBadges?.filter(badge => badge.unitId === unit.id) ?? [];
    stack.forEach((badge, index) => {
      const { x, y } = center(unit);
      exclusions.push({ x, y: y + (unit.y ? -1 : 1) * (50 + index * 27), width: 148, height: 26 });
    });
    if (stack.length && view.forecast?.after <= 0 && unit.id === view.targetId) {
      const { x, y } = center(unit);
      exclusions.push({ x: x + (x + 102 < BOARD_X + BOARD_WIDTH ? 66 : -66), y: y - 8, width: 66, height: 22 });
    }
  }
  const attacker = units.find(unit => unit.id === view.selectedId);
  const target = units.find(unit => unit.id === view.targetId);
  if (attacker && target && view.boardBadges) {
    const a = center(attacker);
    const b = center(target);
    for (let step = 0; step <= 20; step++) {
      exclusions.push({ x: a.x + (b.x - a.x) * step / 20, y: a.y + (b.y - a.y) * step / 20, width: 14, height: 14 });
    }
  }
  ctx.save();
  ctx.font = "750 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [type, text, accent] of rules) {
    const width = Math.ceil(ctx.measureText(text).width) + 12;
    const prop = type !== "terrace" && type !== "canal";
    const candidates = view.state.grid.filter(tile => tile.type === type)
      .filter(tile => !units.some(unit => unit.x === tile.x && unit.y === tile.y));
    const offsets = prop ? [21, -19, 0] : [4, 19, -13];
    const slide = Math.max(0, Math.ceil(width / 2) - 25);
    const positions = [0, -slide, slide].flatMap(dx => offsets.flatMap(dy => candidates.map(tile => {
      const { x, y } = center(tile);
      return { x: x + dx, y: y + dy, width, height: 18 };
    })));
    const position = positions.find(box => box.x - width / 2 >= BOARD_X && box.x + width / 2 <= BOARD_X + BOARD_WIDTH &&
      box.y - 9 >= BOARD_Y + 8 && box.y + 9 <= BOARD_Y + BOARD_HEIGHT &&
      !exclusions.some(other => overlaps(box, other)));
    if (!position) continue;
    exclusions.push(position);
    const { x, y } = position;
    ctx.fillStyle = "#151c26";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 9, width, 18, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillText(text, x, y + 0.5);
  }
  ctx.restore();
}

export function railArc(ctx, from, to, kind) {
  const sign = Math.sign(to - from);
  const start = from + sign * 12;
  const end = to - sign * 13;
  ctx.save();
  ctx.lineCap = "round";
  const color = colors[kind] ?? colors.SHUNT;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(start + sign * 6, 38 + 4 * i);
    ctx.lineTo(start + sign * (22 - i * 5), 30 + 4 * i);
    ctx.stroke();
  }
  // Lift the arc above the intermediate medallions and point down toward the destination.
  for (const [width, stroke] of [[6, "#141923"], [3.5, color]]) {
    ctx.beginPath();
    ctx.moveTo(start, 37);
    ctx.bezierCurveTo(start + sign * 19, 7, end - sign * 19, 7, end, 37);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(end + sign * 3, 42);
  ctx.lineTo(end - sign * 14, 33);
  ctx.lineTo(end + sign * 1, 24);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function clauseColor(text) {
  return colors[Object.keys(colors).find(keyword => text.includes(keyword))] ?? "#f5e7c9";
}

export function forecastFormula(ctx, forecast, singleLine = false) {
  ctx.save();
  ctx.font = "650 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const echo = forecast.rail?.echo?.damage ?? 0;
  const right = echo ? 990 : 1070;
  if (singleLine) {
    const width = ctx.measureText(forecast.text).width;
    ctx.translate(32, 0);
    ctx.scale(Math.min(1, (right - 32) / width), 1);
    ctx.translate(-32, 0);
  }
  const lines = [[]];
  let x = 32;
  for (const clause of forecast.text.split(" | ")) {
    const color = clauseColor(clause);
    const width = ctx.measureText(clause).width;
    const separator = " | ";
    const gap = ctx.measureText(separator).width;
    if (!singleLine && x > 32 && x + gap + width > right) {
      lines.push([]);
      x = 32;
    }
    const line = lines.at(-1);
    if (line.length) {
      line.push({ x, text: separator, color: "#b5a58b" });
      x += gap;
    }
    line.push({ x, text: clause, color });
    x += width;
  }
  lines.forEach((line, i) => {
    const y = 664 + (i - (lines.length - 1) / 2) * 16;
    for (const part of line) {
      ctx.fillStyle = part.color;
      ctx.fillText(part.text, part.x, y);
    }
  });
  if (echo) {
    ctx.textAlign = "right";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillStyle = colors.ECHO;
    ctx.fillText("ECHO -" + echo, 1087, 665);
  }
  ctx.restore();
}
