// Sprite coordinates use a 48 × 48 box centered at (x, y).
const units = {
  vanguard: ["#2169b0", "#ffe6a0", "plate", "helm", "shield"],
  halberdier: ["#07868e", "#ffce68", "coat", "crest", "pike"],
  arbalest: ["#1459bd", "#ffe5a4", "coat", "hood", "crossbow"],
  horologist: ["#2755a2", "#9bf3f2", "robe", "hood", "dial"],
  bombardier: ["#5740ad", "#ffe496", "plate", "goggles", "mortar"],
  chronoblade: ["#304899", "#8de7ff", "scarf", "visor", "blades"],
  bellwright: ["#167593", "#ffdb7c", "apron", "helm", "hammer"],
  wayfinder: ["#098072", "#bdecc6", "scarf", "hood", "compass"],
  "bell-militia": ["#c43d45", "#ffc0a0", "plate", "helm", "pike"],
  ironward: ["#8f3045", "#ffc39a", "bulwark", "visor", "shield"],
  "crossbow-sexton": ["#c32751", "#ffd292", "coat", "hood", "crossbow"],
  "longbow-sexton": ["#9b2451", "#ffb5ad", "scarf", "crest", "bow"],
  "censer-pyre": ["#ca3c21", "#ffce62", "scarf", "goggles", "censer"],
  "tick-hound": ["#d22e41", "#ffe08b", "hound", "visor", "none"],
  "twin-tick-hound": ["#ac2c65", "#ffb6ca", "twin", "visor", "none"],
  "chime-acolyte": ["#a13c83", "#ffeac6", "robe", "mitre", "bell"],
  "bell-breaker": ["#ac1b38", "#ffd28b", "bulwark", "horns", "hammer"],
  rustward: ["#b94b2f", "#f0b46d", "bulwark", "helm", "mace"],
  "gear-sexton": ["#993867", "#ffc980", "apron", "goggles", "gear"],
  "drowned-ringer": ["#287088", "#c8f3d4", "robe", "hood", "bell"],
  "chasm-lurker": ["#94295d", "#f3accb", "crawler", "horns", "none"],
  "foundry-golem": ["#bd5127", "#ffd083", "bulwark", "crest", "mortar"],
  "astral-warden": ["#703c9f", "#d5c2ff", "plate", "mitre", "star"],
  "pendulum-knight": ["#ab294a", "#ffd3a0", "plate", "horns", "pendulum"],
  "canal-stalker": ["#218775", "#d4ecc0", "crawler", "hood", "none"],
  "belfry-chorister": ["#ac3266", "#f1c5dc", "robe", "crest", "lyre"],
  "echo-sexton": ["#8735b0", "#e6beff", "coat", "visor", "echo"],
  "rail-lancer": ["#c4382d", "#ffcf8a", "scarf", "crest", "lance"],
  "chime-mimic": ["#aa347f", "#f3c5fd", "bell", "horns", "none"],
  vesper: ["#6f268f", "#ffe099", "sovereign", "crown", "star"],
};

const bodies = {
  plate: [[-10,-7],[10,-7],[16,2],[12,13],[8,13],[8,20],[2,20],[0,13],[-2,20],[-8,20],[-8,13],[-13,13],[-16,3]],
  coat: [[-8,-8],[8,-8],[13,-1],[11,9],[15,16],[4,16],[2,21],[-3,21],[-5,16],[-14,16],[-10,8],[-14,-1]],
  robe: [[-7,-9],[7,-9],[12,-1],[10,7],[17,19],[-17,19],[-10,7],[-12,-1]],
  scarf: [[-8,-8],[8,-8],[12,0],[9,7],[13,19],[5,19],[0,11],[-5,20],[-12,20],[-7,8],[-20,2],[-15,-5],[-9,-2]],
  apron: [[-12,-7],[11,-7],[16,1],[13,10],[9,10],[11,19],[-10,19],[-9,10],[-14,10],[-16,0]],
  bulwark: [[-12,-10],[12,-10],[19,-6],[20,8],[13,14],[12,20],[3,20],[0,14],[-3,20],[-12,20],[-13,14],[-20,8],[-19,-6]],
  sovereign: [[-11,-9],[11,-9],[17,-4],[16,7],[21,20],[9,17],[0,21],[-9,17],[-21,20],[-16,7],[-17,-4]],
  bell: [[-8,-9],[8,-9],[11,4],[15,13],[19,16],[18,20],[-18,20],[-19,16],[-15,13],[-11,4]],
};

function polygon(ctx, points, fill, stroke = "#171d26") {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, points, color, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function head(ctx, style, color, accent) {
  const crowns = {
    helm: [[-7,-17],[-4,-20],[5,-20],[8,-16],[7,-8],[-6,-8]],
    hood: [[0,-22],[7,-17],[9,-9],[4,-6],[-6,-7],[-9,-11],[-6,-17]],
    crest: [[-7,-10],[-7,-17],[-1,-20],[1,-24],[5,-21],[5,-17],[9,-15],[7,-8]],
    goggles: [[-8,-15],[-5,-19],[5,-19],[9,-15],[7,-8],[-7,-8]],
    visor: [[-9,-15],[-5,-20],[6,-20],[9,-15],[6,-8],[-7,-8]],
    mitre: [[0,-24],[7,-16],[7,-8],[-7,-8],[-7,-16]],
    horns: [[-7,-16],[-11,-22],[-4,-19],[4,-19],[11,-22],[7,-16],[7,-8],[-7,-8]],
    crown: [[-8,-16],[-10,-23],[-4,-19],[0,-25],[4,-19],[10,-23],[8,-16],[7,-8],[-7,-8]],
  };
  polygon(ctx, crowns[style], color);
  if (style === "goggles") {
    oval(ctx, -3.5, -13, 2.5, 2.2, accent);
    oval(ctx, 3.5, -13, 2.5, 2.2, accent);
  } else line(ctx, [[-4,-12],[4,-12]], accent, 1.7);
}

function equipment(ctx, style, accent) {
  switch (style) {
    case "shield":
      polygon(ctx, [[-19,-3],[-8,-6],[0,-2],[-1,10],[-9,18],[-18,11]], accent);
      line(ctx, [[-9,-2],[-9,13]], "#705840", 1.5);
      break;
    case "pike":
    case "lance":
      line(ctx, [[12,20],[17,-16]], accent);
      polygon(ctx, [[17,-22],[21,-12],[16,-7],[14,-13]], accent);
      if (style === "lance") polygon(ctx, [[16,-10],[7,-7],[12,-3]], "#ef7868");
      break;
    case "crossbow":
      line(ctx, [[-15,4],[-8,9],[8,9],[15,4]], accent, 3);
      line(ctx, [[-13,4],[13,4],[1,5],[3,16],[1,-3]], "#f4dfb6", 1.4);
      break;
    case "bow":
      line(ctx, [[12,-12],[19,-6],[21,1],[18,9],[12,15],[12,-12]], accent, 1.8);
      break;
    case "mortar":
      polygon(ctx, [[6,12],[5,-1],[12,-11],[22,-6],[18,6]], "#222a37");
      oval(ctx, 17, -8, 5, 3, accent);
      break;
    case "blades":
      polygon(ctx, [[-11,12],[-22,3],[-17,14],[-12,16]], accent);
      polygon(ctx, [[11,12],[22,3],[17,14],[12,16]], accent);
      break;
    case "hammer":
    case "mace":
      line(ctx, [[6,16],[16,-10]], accent, 2.6);
      polygon(ctx, style === "mace" ? [[13,-14],[20,-14],[23,-9],[19,-3],[12,-5],[10,-10]] :
        [[9,-15],[22,-15],[23,-8],[10,-8]], accent);
      break;
    case "censer":
    case "pendulum":
      line(ctx, [[8,-4],[18,-5],[18,7]], accent);
      oval(ctx, 18, 10, 5, 4, accent);
      if (style === "censer") polygon(ctx, [[14,6],[14,1],[17,3],[19,-3],[21,5]], "#ff7048");
      break;
    case "bell":
      polygon(ctx, [[10,2],[14,-2],[18,-2],[21,2],[23,11],[9,11]], accent);
      oval(ctx, 16, 13, 2, 2, accent);
      break;
    case "star":
    case "compass":
    case "dial":
    case "gear":
    case "lyre":
    case "echo":
      oval(ctx, 14, 7, 8, 8, "#242633");
      oval(ctx, 14, 7, style === "echo" ? 6 : 5, style === "lyre" ? 7 : 5, accent);
      line(ctx, [[14,2],[14,7],[18,9]], "#292d3a", 1.5);
      if (style === "star") polygon(ctx, [[14,-3],[16,5],[23,7],[16,9],[14,17],[12,9],[5,7],[12,5]], accent);
      if (style === "gear") for (const [x, y] of [[14,0],[21,7],[14,14],[7,7]]) oval(ctx, x, y, 1.8, 1.8, accent);
      if (style === "lyre") line(ctx, [[10,2],[10,11],[14,14],[18,11],[18,2]], accent, 2);
      if (style === "echo") line(ctx, [[8,1],[5,7],[8,13]], accent, 1.4);
      break;
  }
}

function creature(ctx, style, color, accent) {
  const draw = () => {
    const low = style === "crawler";
    polygon(ctx, [[-20,2],[-12,1],[-7,-5],[8,-6],[12,-10],[19,-9],[23,-2],[20,5],
      [15,6],[15,13],[9,13],[8,6],[-4,6],[-7,13],[-13,13],[-10,5]], color);
    oval(ctx, 17, -4, 2.3, 1.6, accent);
    if (low) line(ctx, [[-15,10],[-8,1],[-2,10],[5,1],[13,10]], accent, 1.4);
  };
  if (style !== "twin") return draw();
  ctx.save();
  ctx.translate(-7, -5);
  ctx.scale(0.7, 0.7);
  draw();
  ctx.translate(8, 12);
  draw();
  ctx.restore();
}

export function drawUnit(ctx, kind, x, y, size, opts = {}) {
  const [color, accent, body, helmet, gear] = units[kind] ?? units["bell-militia"];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  ctx.globalAlpha *= opts.alpha ?? 1;
  ctx.lineWidth = size >= 60 ? 2.2 : 1.5;
  ctx.lineJoin = "round";
  if (opts.shadow !== false) oval(ctx, 0, 18, 21, 5, "#111622aa");
  if (opts.flip) ctx.scale(-1, 1);
  if (!bodies[body]) creature(ctx, body, color, accent);
  else {
    polygon(ctx, bodies[body], color);
    line(ctx, [[-8,-3],[0,2],[8,-3]], accent, 2);
    line(ctx, [[-6,7],[6,7]], "#222837", 2);
    ctx.lineWidth = size >= 60 ? 2.2 : 1.5;
    head(ctx, helmet, color, accent);
    equipment(ctx, gear, accent);
  }
  ctx.restore();
}

export function drawProp(ctx, kind, x, y, size = 48) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  ctx.lineWidth = 1.3;
  ctx.lineJoin = "round";
  if (kind === "pillar") {
    oval(ctx, 5, 18, 21, 6, "#14192396");
    polygon(ctx, [[-14,11],[-1,7],[14,11],[14,17],[1,22],[-14,18]], "#514b45");
    polygon(ctx, [[-10,-13],[0,-17],[11,-13],[11,13],[1,17],[-10,13]], "#858176");
    polygon(ctx, [[0,-11],[11,-15],[11,13],[1,17]], "#5d5b53");
    polygon(ctx, [[-14,-15],[-2,-21],[13,-16],[13,-11],[1,-6],[-14,-11]], "#a39980");
    polygon(ctx, [[-14,-15],[-2,-21],[13,-16],[1,-11]], "#c1b499");
    line(ctx, [[-9,3],[0,6],[10,2]], "#605b53", 1);
  } else if (kind === "brazier") {
    const glow = ctx.createRadialGradient(0, -4, 2, 0, -4, 27);
    glow.addColorStop(0, "#ffc26691");
    glow.addColorStop(1, "#f0913800");
    oval(ctx, 0, -4, 27, 27, glow);
    oval(ctx, 0, 18, 14, 4, "#18182199");
    polygon(ctx, [[-8,19],[-5,9],[5,9],[8,19]], "#89633c");
    polygon(ctx, [[-14,4],[14,4],[8,13],[-8,13]], "#a87645");
    oval(ctx, 0, 4, 14, 4, "#492e34");
    polygon(ctx, [[-8,4],[-10,-3],[-6,-10],[-3,-6],[3,-20],[8,-10],[6,-4],[11,-7],[9,4]], "#ff9651", null);
    polygon(ctx, [[-5,4],[-4,-3],[0,-1],[4,-9],[6,0],[4,4]], "#ffe59a", null);
  } else if (kind === "chimePad") {
    polygon(ctx, [[0,-19],[22,-1],[0,19],[-22,-1]], "#806740");
    polygon(ctx, [[0,-14],[16,-1],[0,13],[-16,-1]], "#3f4949", "#e9bd70");
    line(ctx, [[-8,-1],[-4,-1],[-1,-6],[2,4],[5,-1],[8,-1]], "#f5cd80", 1.7);
  }
  ctx.restore();
}
