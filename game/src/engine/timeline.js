import { BEATS } from "../config.js";
import { applyDamage, applyStatus, breakIntent, hasRelic } from "./state.js";

const bySpeed = (a, b) => b.spd - a.spd || a.x - b.x || a.id.localeCompare(b.id);
const makeToken = (unit, homeBeat = null) => ({ team: unit.team, unitIds: [unit.id], homeBeat });
const members = (state, token) => (token?.unitIds ?? []).map(id => state.units.find(unit => unit.id === id))
  .filter(unit => unit?.hp > 0);
const alive = (state, token) => token?.anchor || members(state, token).length > 0;
const at = (state, beat) => alive(state, state.track[beat]) ? state.track[beat] : null;
export const beatOf = (state, unit) => state.track.findIndex(token => token?.unitIds.includes(unit.id));

export function slotRound(units) {
  const track = Array(BEATS + 1).fill(null);
  const teams = [[], []];
  const twins = new Map();
  for (const unit of units.filter(unit => unit.hp > 0).sort(bySpeed)) {
    if (unit.beats) {
      for (const beat of unit.beats) track[beat] = makeToken(unit, beat);
      continue;
    }
    const team = teams[Number(unit.team === "enemy")];
    const key = unit.sharedToken;
    if (key && twins.has(key)) {
      twins.get(key).unitIds.push(unit.id);
      continue;
    }
    const token = makeToken(unit);
    team.push({ unit, token });
    if (key) twins.set(key, token);
  }
  let team = Number(teams[1].length > 0 && (!teams[0].length || teams[1][0].unit.spd > teams[0][0].unit.spd));
  for (let beat = 1; beat <= BEATS; beat++) {
    if (track[beat]) {
      team = track[beat].team === "ally" ? 1 : 0;
      continue;
    }
    const entry = teams[team].shift() ?? teams[1 - team].shift();
    if (!entry) break;
    track[beat] = entry.token;
    team = entry.token.team === "ally" ? 1 : 0;
  }
  if (teams.some(queue => queue.length)) throw new RangeError("More tokens than Beats");
  return track;
}

export function placeAnchor(state, beat, team = "ally") {
  if (!Number.isInteger(beat) || beat < 1 || beat > BEATS || at(state, beat)) return false;
  state.track[beat] = { anchor: true, team, unitIds: [] };
  return true;
}

function clockout(state, token, score = true, actor) {
  for (const unit of members(state, token)) {
    if (token.team === "enemy") applyDamage(state, unit, 6, "Clockout", { score, actor });
    unit.forfeited = true;
    breakIntent(state, unit, token.homeBeat, score, actor);
  }
}

const anchored = (state, token) => token?.anchor || (token?.homeBeat === 8 &&
  members(state, token).some(unit => unit.archetype === "vesper" && !unit.anchorReleased));

function stagger(state, token, score = true, actor) {
  for (const unit of members(state, token)) {
    applyStatus(unit, "Staggered");
    if (unit.archetype === "vesper" && token.homeBeat === 2) unit.anchorReleased = true;
    breakIntent(state, unit, token.homeBeat, score, actor);
  }
}

function placeAfterChain(state, token, beat) {
  if (!alive(state, token)) return;
  while (beat <= BEATS && at(state, beat)) beat++;
  if (beat > BEATS) clockout(state, token);
  else state.track[beat] = token;
}

function land(state, token, beat, context, depth = 0, origin = context.from) {
  if (beat > BEATS) {
    clockout(state, token, true, context.actor);
    return "CLOCKOUT";
  }
  const occupant = at(state, beat);
  if (!occupant) {
    state.track[beat] = token;
    return "SLIDE";
  }
  const mover = token.homeBeat === 2 && members(state, token)[0];
  if (occupant.homeBeat === 8 && mover?.archetype === "vesper" && occupant.unitIds.includes(mover.id)) {
    state.ledger.railEvents++;
    applyDamage(state, mover, mover.selfCrashDamage ?? 10, "Crash", { actor: context.actor });
    state.track[context.from] = alive(state, token) ? token : null;
    return "SELF-CRASH";
  }
  const mimic = token.team === "enemy" && members(state, occupant).find(unit => unit.mimicPassive);
  if (context.actorTeam === token.team && occupant.team === token.team && !mimic) {
    // Only a friendly reposition stops before a teammate. A hostile push into that teammate Crashes.
    const step = Math.sign(origin - beat);
    for (let previous = beat + step; step && previous !== origin + step; previous += step) {
      if (!at(state, previous)) {
        state.track[previous] = token;
        return "FRIENDLY STOP";
      }
    }
    placeAfterChain(state, token, beat + 1);
    return "FRIENDLY STOP";
  }
  if (occupant.team === context.actorTeam || mimic) {
    state.ledger.railEvents++;
    const resonator = !mimic && context.actorTeam === "ally" && hasRelic(state, "chime-resonator");
    for (const unit of mimic ? [mimic] : members(state, token)) {
      applyDamage(state, unit, resonator ? 7 : 5, "Intercept", {
        beat: mimic ? occupant.homeBeat : token.homeBeat, actor: context.actor,
      });
    }
    if (resonator) for (const unit of members(state, occupant)) applyStatus(unit, "Guarded", state);
    if (mimic) {
      mimic.mimicPassive = null;
      context.mimicBroken = true;
    }
    if (alive(state, token)) land(state, token, beat + 1, context, depth, origin);
    return "INTERCEPT";
  }
  state.ledger.railEvents++;
  const held = context.actorTeam === "ally";
  const extra = held && !state.twinClapperUsed && hasRelic(state, "twin-clapper") ? 3 : 0;
  const crashDamage = held && hasRelic(state, "brass-escapement") ? 8 : 6;
  if (extra) state.twinClapperUsed = true;
  stagger(state, occupant, true, context.actor);
  for (const unit of members(state, token)) applyDamage(state, unit, crashDamage, "Crash", { beat: token.homeBeat, actor: context.actor });
  for (const unit of members(state, occupant)) {
    applyDamage(state, unit, crashDamage + extra, "Crash", { beat: occupant.homeBeat, actor: context.actor });
    if (unit.archetype === "rustward") unit.arm = 0;
  }
  if (!anchored(state, occupant) || !alive(state, occupant)) {
    state.track[beat] = alive(state, token) ? token : null;
    if (alive(state, occupant)) {
      if (depth < 2) land(state, occupant, beat + 1, context, depth + 1, beat);
      else placeAfterChain(state, occupant, beat + 1);
    }
  } else {
    placeAfterChain(state, token, beat + 1);
  }
  return "CRASH";
}

function resonanceEcho(state, token, landing, actorTeam, actor) {
  const beat = [landing + 1, landing - 1].find(index => {
    const candidate = at(state, index);
    return candidate && !candidate.anchor && candidate !== token && !candidate.unitIds.some(id => token.unitIds.includes(id));
  });
  const target = at(state, beat);
  if (!target) return null;
  const damage = target.team !== token.team ? 0 : actorTeam === "ally" && hasRelic(state, "echo-chamber") ? 6 : 4;
  const hits = members(state, target).map(unit => {
    const before = unit.hp;
    if (damage) applyDamage(state, unit, damage, "Echo", { beat: target.homeBeat, actor });
    else applyStatus(unit, "Jammed");
    return { id: unit.id, name: unit.name, before, after: unit.hp };
  });
  if (hits.length) state.ledger.railEvents++;
  return hits.length ? { beat, damage, hits } : null;
}

export function shunt(state, unit, amount, options = {}) {
  const from = options.beat ?? beatOf(state, unit);
  const token = at(state, from);
  if (!token?.unitIds.includes(unit.id) || unit.hp <= 0 || !amount || anchored(state, token)) return null;
  const actorTeam = options.actorTeam ?? "ally";
  let shift = Math.abs(amount);
  if (actorTeam === "ally" && hasRelic(state, "rail-grease") && !options.passive) shift++;
  if (unit.archetype === "bell-breaker" && !unit.statuses.Exposed && !options.flanked) shift--;
  if (shift <= 0) return null;
  const raw = from + Math.sign(amount) * shift;
  const to = Math.max(1, raw);
  const context = { from, to, actorTeam, actor: options.actor, mimicBroken: false };
  const occupant = at(state, to);
  if (occupant && occupant !== token && actorTeam === "enemy" && token.team === "ally") {
    for (const member of members(state, token)) applyStatus(member, "Jammed");
    return { ...context, kind: occupant.team === "enemy" ? "HOSTILE BLOCK" : "JAMMED", echo: null };
  }
  if (raw < 1 && occupant === token) {
    for (const member of members(state, token)) applyStatus(member, "Jammed");
    return { ...context, kind: "JAMMED", echo: resonanceEcho(state, token, 1, actorTeam, options.actor) };
  }
  state.track[from] = null;
  const kind = land(state, token, to, context);
  const landing = state.track.indexOf(token);
  if (unit.hp <= 0 || landing < 1 || kind === "FRIENDLY STOP") return { ...context, kind, landing, echo: null };
  if (raw < 1 && landing === 1) for (const member of members(state, token)) applyStatus(member, "Jammed");
  const echo = resonanceEcho(state, token, landing, actorTeam, options.actor);
  triggerSexton(state, token);
  return { ...context, kind, landing, echo };
}

function triggerSexton(state, token) {
  const sexton = members(state, token).find(unit => unit.archetype === "echo-sexton" && !unit.echoUsed);
  if (!sexton) return;
  sexton.echoUsed = true;
  const from = state.track.indexOf(token);
  const nearest = state.track.map((candidate, beat) => ({ candidate, beat }))
    .filter(({ candidate }) => candidate !== token && candidate?.team === token.team && members(state, candidate).length)
    .sort((a, b) => Math.abs(a.beat - from) - Math.abs(b.beat - from) || a.beat - b.beat)[0];
  if (nearest) shunt(state, members(state, nearest.candidate)[0], 1,
    { beat: nearest.beat, actorTeam: token.team, passive: true });
}

export function bellQuake(state) {
  const vesper = state.units.find(unit => unit.archetype === "vesper" && unit.hp > 0);
  if (state.map.id !== 18 || !vesper) return;
  const fixed = state.track.find(token => token?.homeBeat === vesper.anchoredBeat && token.unitIds.includes(vesper.id));
  for (let beat = BEATS; beat >= 1; beat--) {
    const token = at(state, beat);
    if (!token || token === fixed || token.anchor) continue;
    if (beat === BEATS) {
      state.track[beat] = null;
      clockout(state, token, false);
    } else if (fixed && at(state, beat + 1) === fixed) {
      if (token.team === "enemy") stagger(state, token, false);
      else for (const unit of members(state, token)) applyStatus(unit, "Jammed");
    } else if (!at(state, beat + 1)) {
      state.track[beat + 1] = token;
      state.track[beat] = null;
    }
  }
}
