import { CANVAS_WIDTH, CANVAS_HEIGHT } from "../config.js";
import { MAPS } from "../data/maps.js";
import { RELICS } from "../data/relics.js";
import { medalThresholds, reconcileLedger, scoreBattle } from "../engine/state.js";
import { label, palette, panel, wrap } from "./hud.js";

const frame = { x: 150, y: 42, w: 980, h: 626 };
const backdrop = "#101622d8";
const format = new Intl.NumberFormat("en-US");
const relicById = new Map(RELICS.map(relic => [relic.id, relic]));
export const debriefControls = {
  relics: [0, 1, 2].map(index => ({ x: 172 + index * 315, y: 515, w: 306, h: 88 })),
  replay: { x: 173, y: 617, w: 196, h: 34 },
  continue: { x: 760, y: 617, w: 347, h: 34 },
};

const points = number => format.format(number);

function drawScore(ctx, score, inputs) {
  const rows = [
    ["Enemies defeated", inputs.defeated + " × 60", score.components.defeated],
    ["Crashes, Intercepts & Echoes", inputs.railEvents + " × 50", score.components.railEvents],
    ["Intents broken", inputs.intentsBroken + " × 40", score.components.intentsBroken],
    ["Tempo bonus", "(" + inputs.par + " − " + inputs.rounds + " + 4) × 60", score.components.roundsSpared],
    ["Surviving squad", inputs.surviving + " × 75", score.components.surviving],
    ["Gross damage taken", inputs.grossDamageTaken + " × −5", score.components.grossDamageTaken],
  ];
  label(ctx, "SCORE BREAKDOWN", 660, 230, { size: 15, weight: 800, color: palette.gold });
  rows.forEach(([name, math, amount], index) => {
    const y = 241 + index * 31;
    panel(ctx, 660, y, 447, 28, index % 2 ? palette.panel : palette.card, null);
    label(ctx, name, 670, y + 18, { size: 13, weight: 650 });
    label(ctx, math, 1008, y + 18, { size: 12, align: "right", color: palette.muted });
    label(ctx, (amount > 0 ? "+" : "") + points(amount), 1096, y + 18, { size: 14, weight: 800, align: "right",
      color: amount < 0 ? palette.danger : palette.gold });
  });
  panel(ctx, 660, 433, 447, 40, palette.ink);
  label(ctx, "TOTAL SCORE", 670, 458, { size: 14, weight: 800 });
  label(ctx, points(score.total), 1096, 460, { size: 22, align: "right", color: palette.gold, weight: 850 });
}

function drawLedger(ctx, ledger, totals) {
  label(ctx, "COMBAT LEDGER", 173, 230, { size: 15, weight: 800, color: palette.gold });
  Object.entries(ledger.damage).forEach(([bucket, value], i) => {
    const x = 173 + Math.floor(i / 4) * 224;
    const y = 241 + (i % 4) * 26;
    panel(ctx, x, y, 217, 23, i % 2 ? palette.panel : palette.card, null);
    const color = bucket === "Echo" ? palette.echo : palette.text;
    label(ctx, bucket, x + 9, y + 16, { size: 13, color });
    label(ctx, points(value), x + 207, y + 16, { size: 13, align: "right", weight: 800, color });
  });
  panel(ctx, 173, 351, 441, 60, palette.ink);
  label(ctx, "TOTAL DEALT", 183, 373, { size: 12, weight: 800 });
  label(ctx, points(totals.dealt) + " DMG", 602, 373,
    { size: 16, align: "right", weight: 800, color: totals.balanced ? palette.gold : palette.danger });
  label(ctx, points(ledger.enemyBaseHP) + " base HP + " + points(ledger.enemyHealed) + " healed + " +
    points(ledger.overkill) + " overkill = " + points(totals.expected), 183, 396, { size: 13, color: palette.muted });
  panel(ctx, 173, 419, 441, 54, palette.ink);
  label(ctx, "SQUAD INTEGRITY", 183, 440, { size: 12, weight: 800 });
  label(ctx, totals.squadHP + "/" + ledger.squadMaxHP + " HP", 602, 440,
    { size: 16, weight: 800, color: palette.ally, align: "right" });
  label(ctx, ledger.squadMaxHP + " max − " + ledger.grossDamageTaken + " gross + " +
    ledger.squadHealed + " healed = " + totals.squadHP, 183, 459, { size: 13, color: palette.muted });
}

function button(ctx, rect, title, primary) {
  panel(ctx, rect.x, rect.y, rect.w, rect.h, primary ? "#725633" : palette.ink, primary ? palette.gold : palette.border);
  label(ctx, title, rect.x + rect.w / 2, rect.y + 22, { size: 13, weight: 800, align: "center" });
}

/** Victory fields: parScore, roundsUsed?, relicDraft (three ids or records),
 * selectedRelicId?, and nextMapName?. Score and ledger use state.ledger. */
export function drawDebrief(ctx, view) {
  const { state } = view;
  const { map, ledger } = state;
  const rounds = view.roundsUsed ?? state.round;
  const surviving = state.units.filter(unit => unit.team === "ally" && unit.hp > 0).length;
  const inputs = { ...ledger, par: map.par, rounds, surviving };
  const score = scoreBattle(inputs);
  const totals = reconcileLedger(ledger);
  const tiers = view.parScore ? Object.entries(medalThresholds(view.parScore)) : [];
  const medal = tiers.filter(([, at]) => score.total >= at).at(-1)?.[0];
  const next = tiers.find(([, at]) => score.total < at);

  ctx.save();
  panel(ctx, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT - 31, backdrop, null);
  panel(ctx, frame.x, frame.y, frame.w, frame.h, palette.panel, palette.gold);
  panel(ctx, frame.x + 5, frame.y + 5, frame.w - 10, frame.h - 10, palette.panel);
  label(ctx, "VICTORY — MAP " + map.id + "/" + MAPS.length + ": " + map.name.toUpperCase() + " CLEARED",
    173, 82, { size: 24, weight: 850, color: palette.gold });
  label(ctx, "ROUND " + rounds + " / PAR " + map.par, 174, 107, { size: 13, weight: 700, color: palette.muted });
  label(ctx, surviving + " SQUAD SURVIVORS", 1107, 107, { size: 12, weight: 700, align: "right", color: palette.muted });
  panel(ctx, 173, 120, 934, 84, palette.ink);
  label(ctx, (medal ? medal.toUpperCase() + "  •  " : "") + points(score.total) + " PTS",
    189, 152, { size: 24, weight: 850, color: palette.gold });
  if (tiers.length) {
    label(ctx, next ? "NEXT TIER: " + next[0].toUpperCase() + " at " + points(next[1]) + " pts — +" +
      points(next[1] - score.total) + " to go" : "CHRONO-S TARGET CLEARED",
    1091, 151, { size: 15, weight: 750, align: "right" });
    const width = 902;
    const cap = next?.[1] ?? view.parScore;
    panel(ctx, 189, 173, width, 8, "#39404a", null);
    panel(ctx, 189, 173, width * Math.max(0, Math.min(1, score.total / cap)), 8, palette.gold, null);
    for (const [, at] of tiers) {
      if (at >= cap) break;
      panel(ctx, 189 + width * at / cap, 171, 1.5, 12, "#6b542f", null);
    }
  }
  drawLedger(ctx, ledger, totals);
  drawScore(ctx, score, inputs);

  if (view.relicDraft?.length) label(ctx, "RELIC DRAFT  ·  CHOOSE ONE", 173, 505, { size: 14, weight: 800, color: palette.gold });
  for (const [index, entry] of (view.relicDraft ?? []).slice(0, 3).entries()) {
    const relic = typeof entry === "string" ? relicById.get(entry) : entry;
    if (!relic) continue;
    const rect = debriefControls.relics[index];
    panel(ctx, rect.x, rect.y, rect.w, rect.h, palette.card,
      relic.id === view.selectedRelicId ? palette.gold : palette.border);
    label(ctx, relic.glyph, rect.x + 22, rect.y + 36, { size: 25, align: "center", color: palette.gold });
    label(ctx, relic.name, rect.x + 46, rect.y + 25, { size: 15, weight: 800 });
    ctx.font = "500 12px system-ui, sans-serif";
    const lines = wrap(ctx, relic.effect, rect.w - 24);
    if (lines.length > 1 && lines.at(-1).split(" ").length === 1) {
      const words = lines.at(-2).split(" ");
      lines[lines.length - 1] = words.splice(-2).join(" ") + " " + lines.at(-1);
      lines[lines.length - 2] = words.join(" ");
    }
    lines.forEach((line, i) => label(ctx, line, rect.x + 12, rect.y + 48 + i * 15, { size: 12, color: palette.muted }));
  }
  const nextMap = view.nextMapName ?? MAPS.find(candidate => candidate.id === map.id + 1)?.name;
  button(ctx, debriefControls.replay, "REPLAY MAP " + map.id, false);
  button(ctx, debriefControls.continue, nextMap ? "CONTINUE TO " + nextMap.toUpperCase() : "CONTINUE", true);
  ctx.restore();
}
