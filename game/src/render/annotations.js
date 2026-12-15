const colors = { SHUNT: "#ffd585", CRASH: "#ff9294", INTERCEPT: "#8ce5fc", ECHO: "#ddaaff" };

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
  for (const [width, stroke] of [[5, "#141923"], [2.5, color]]) {
    ctx.beginPath();
    ctx.moveTo(start, 37);
    ctx.bezierCurveTo(start + sign * 19, 7, end - sign * 19, 7, end, 37);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(end + sign * 2, 40);
  ctx.lineTo(end - sign * 10, 33);
  ctx.lineTo(end, 27);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function clauseColor(text) {
  return colors[Object.keys(colors).find(keyword => text.includes(keyword))] ?? "#f5e7c9";
}

export function forecastFormula(ctx, forecast) {
  ctx.font = "650 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const echo = forecast.rail?.echo?.damage ?? 0;
  const right = echo ? 990 : 1070;
  const lines = [[]];
  let x = 32;
  for (const clause of forecast.text.split(" | ")) {
    const color = clauseColor(clause);
    const width = ctx.measureText(clause).width;
    const separator = " | ";
    const gap = ctx.measureText(separator).width;
    if (x > 32 && x + gap + width > right) {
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
    ctx.fillText("+" + echo + " ECHO", 1087, 665);
  }
}
