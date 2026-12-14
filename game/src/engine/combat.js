import { crossTiles, distance, hasCover, heightAt, knockback, tileAt } from "./grid.js";
import { beatOf, placeAnchor, shunt } from "./timeline.js";
import { applyDamage, applyStatus, breakIntent, hasRelic, heal } from "./state.js";

const accuracy = { melee: 95, ranged: 85, arcane: 100 };
const passiveOf = unit => (unit.mimicPassive ?? unit.passive)?.id;

export function attackMath(attacker, ability, target, state) {
  const elevation = heightAt(state.grid, attacker) - heightAt(state.grid, target);
  const high = elevation > 0;
  const low = elevation < 0;
  const cover = passiveOf(attacker) !== "arc-shell" && hasCover(state.grid, target);
  const opposite = { x: target.x + Math.sign(target.x - attacker.x), y: target.y + Math.sign(target.y - attacker.y) };
  const flanked = state.units.some(unit => unit.hp > 0 && unit.id !== attacker.id &&
    unit.team === attacker.team && distance(unit, opposite) === 0);
  const exposed = Boolean(target.statuses.Exposed);
  const staggered = Boolean(target.statuses.Staggered);
  const bulwark = state.units.some(unit => unit.hp > 0 && unit.team === target.team &&
    passiveOf(unit) === "bulwark" && distance(unit, target) === 1);
  const pierced = passiveOf(attacker) === "sweep-edge" && ability.hitType === "melee" && distance(attacker, target) === 2;
  const arm = exposed ? 0 : Math.max(0, target.arm + Number(bulwark) - Number(pierced));
  const base = ability.dmg ?? 0;
  const terms = {
    high: high ? 3 : 0, flank: flanked ? passiveOf(attacker) === "slipstream" ? 6 : 3 : 0,
    bonus: ability.id === "midnight-sever" && (staggered || exposed) ? 4 : 0,
    arm, cover: cover ? 2 : 0, guarded: target.statuses.Guarded ? 3 : 0,
    staggered: attacker.statuses.Staggered ? 3 : 0,
    counterweight: target.team === "ally" && ability.hitType === "ranged" && hasRelic(state, "iron-counterweight") ? 1 : 0,
  };
  const hit = (accuracy[ability.hitType] ?? 100) +
    10 * (Number(high) - Number(low) - Number(cover) + Number(flanked) + Number(staggered) + Number(exposed));
  const damage = base ? Math.max(1, base + terms.high + terms.flank + terms.bonus - arm -
    terms.cover - terms.guarded - terms.staggered - terms.counterweight) : 0;
  return { base, terms, hit: Math.min(100, Math.max(35, hit)), damage, flanked };
}

const onHitStatus = {
  "pinning-shunt": "Pinned", "watch-pike": "Pinned", "sundering-hook": "Exposed",
  "sightline-mark": "Exposed", "twin-escapement": "Exposed", "concussion-bell": "Burn",
  "cinder-pot": "Burn", "ringing-rivet": "Exposed", "forked-peal": "Jammed",
  "Pyre Lob": "Burn", "Spring Lunge": "Exposed", "Cog Volley": "Pinned",
  "Slag Burst": "Burn", "Discordant Verse": "Jammed",
};

function hitTarget(state, attacker, ability, target, options = {}) {
  const math = attackMath(attacker, ability, target, state);
  const before = target.hp;
  const initialBeat = options.targetBeat ?? beatOf(state, target);
  const targetToken = state.track[initialBeat];
  const intentBeat = targetToken?.homeBeat ?? null;
  if (options.roll !== undefined && options.roll >= math.hit) {
    return { ...math, before, directHP: before, after: before, rail: null, threat: [], missed: true };
  }
  const threatened = state.intents.filter(intent => intent.actorId === target.id && !intent.broken && !intent.resolved);
  applyDamage(state, target, math.damage, "Direct", { beat: targetToken?.homeBeat });
  const directHP = target.hp;
  let rail = null;
  if (target.hp > 0) {
    const pad = ability.shunt && tileAt(state.grid, attacker)?.type === "chimePad" ? Math.sign(ability.shunt) : 0;
    rail = shunt(state, target, (ability.shunt ?? 0) + pad, {
      beat: initialBeat, actorTeam: attacker.team, flanked: math.flanked,
    });
    if (rail && !["HOSTILE BLOCK", "JAMMED"].includes(rail.kind)) breakIntent(state, target, intentBeat);
  }
  if (target.hp > 0 && ability.kb && !(target.team === "ally" && hasRelic(state, "iron-counterweight"))) {
    const { x, y, fallDamage } = knockback(state.grid, attacker, target, ability.kb, state.units);
    Object.assign(target, { x, y });
    applyDamage(state, target, fallDamage, "Fall");
  }
  const status = onHitStatus[ability.id ?? ability.name];
  if (status) applyStatus(target, status);
  const threat = threatened.filter(intent => intent.broken);
  return { ...math, before, directHP, after: target.hp, rail, threat };
}

export function executeAttack(attacker, ability, targets, state, options = {}) {
  const ordered = (Array.isArray(targets) ? [...targets] : [targets])
    .filter(target => target.hp > 0).sort((a, b) => beatOf(state, a) - beatOf(state, b));
  const results = ordered.filter((target, index) => ordered.findIndex(other => other.id === target.id) === index)
    .map(target => target.hp > 0 ? hitTarget(state, attacker, ability, target, options) : null).filter(Boolean);
  delete attacker.statuses.Staggered;
  return results;
}

const labels = { high: "HIGH", flank: "FLANK", bonus: "BONUS", arm: "ARM", cover: "COVER",
  guarded: "GUARDED", staggered: "STAGGERED", counterweight: "COUNTERWEIGHT" };
const positive = new Set(["high", "flank", "bonus"]);

function forecastText(result, target) {
  const { rail, threat } = result;
  const trueDamage = result.damageComponents.filter(event => event.bucket !== "Direct");
  const arithmetic = Object.entries(result.terms).filter(([key, value]) => value || (key === "arm" && trueDamage.length))
    .map(([key, value]) => " " + (positive.has(key) ? "+" : "-") + " " + value + " " + labels[key]).join("");
  const railClause = rail ? " | SHUNT B" + rail.from + " -> B" + rail.to + " " + rail.kind : "";
  const echo = rail?.echo;
  const echoClause = echo ? "ECHO " + echo.hits.map(hit => "B" + echo.beat + " " + hit.name.toUpperCase() +
    (echo.damage ? " -" + echo.damage + " TRUE (" + hit.before + " -> " + hit.after + " HP)" : " JAMMED")).join(", ") : "ECHO: NONE";
  const mimic = rail?.mimicBroken ? " | MIMIC BROKEN" : "";
  const name = target.name.split("-").at(-1).toUpperCase();
  const threatClause = threat.length ? " | THREAT: NONE - " + name + " BROKEN" : "";
  const impact = trueDamage.length
    ? " | " + trueDamage.map(event => "+" + event.amount + " " + event.bucket.toUpperCase()).join(" ") +
      " = " + result.totalDamage + " TOTAL DMG (" + result.before + " -> " +
      Math.max(0, result.before - result.totalDamage) + " HP)"
    : "";
  return result.base + " BASE" + arithmetic + " = " + result.damage + (trueDamage.length ? " DIRECT (" : " DMG (") + result.before + " -> " +
    result.directHP + " HP)" + railClause + impact + " | " + echoClause + mimic + threatClause;
}

export function forecast(attacker, ability, target, state, options = {}) {
  const copy = structuredClone(state);
  copy.damageEvents = [];
  const source = copy.units.find(unit => unit.id === attacker.id) ?? structuredClone(attacker);
  const destination = copy.units.find(unit => unit.id === target.id) ?? structuredClone(target);
  const result = hitTarget(copy, source, ability, destination, options);
  const damageComponents = copy.damageEvents.filter(event => event.targetId === target.id && event.bucket !== "Echo");
  const totalDamage = damageComponents.reduce((sum, event) => sum + event.amount, 0);
  const breakdown = { ...result, damageComponents, totalDamage };
  return { ...breakdown, text: forecastText(breakdown, target) };
}

export function detonateBrazier(state, tile, actorTeam) {
  const prop = tileAt(state.grid, tile);
  if (prop?.type !== "brazier") return [];
  prop.type = "flagstone";
  const cross = crossTiles(state.grid, prop);
  const targets = state.units.filter(unit => unit.hp > 0 && cross.some(point => distance(point, unit) === 0))
    .sort((a, b) => beatOf(state, a) - beatOf(state, b));
  for (const target of targets) applyDamage(state, target, 6, "Brazier");
  return targets.map(target => shunt(state, target, 1, { actorTeam })).filter(Boolean);
}

export function executeUtility(state, actor, ability, target) {
  if (ability.id === "beat-anchor") return placeAnchor(state, target, actor.team);
  if (ability.name === "Mend Bell") return heal(state, target, 6);
  if (ability.id === "reset-spring") {
    delete target.statuses.Jammed;
    return heal(state, target, 8);
  }
  if (ability.name === "Starward" || ability.id === "brace-the-bell") {
    applyStatus(target, "Guarded");
    if (ability.id === "brace-the-bell") delete target.statuses.Jammed;
    return true;
  }
  if (ability.shunt) return shunt(state, target, ability.shunt, { actorTeam: actor.team });
  return false;
}
